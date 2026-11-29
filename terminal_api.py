"""Read-only journal analytics and terminal connection diagnostics."""

from __future__ import annotations

import math
import sqlite3
import threading
import time
from contextlib import closing
from datetime import datetime, timezone
from ipaddress import IPv4Address
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException, Query, Response

from bot_ops import mode_db
from config import mask_secret, settings
from exchange_client import DeltaAPIError, DeltaRestClientAdapter, ExchangeError
from notifier import TelegramNotifier

router = APIRouter(prefix="/api", tags=["terminal"])

TRADE_COLUMNS = {
    "entry_time": ("opened_at_us", "entry_time_us", "opened_at_ms", "entry_time", "opened_at", "entry_at", "open_time"),
    "exit_time": ("closed_at_us", "exit_time_us", "closed_at_ms", "exit_time", "closed_at", "exit_at", "close_time"),
    "symbol": ("symbol", "pair"),
    "side": ("side", "direction"),
    "source": ("source",),
    "strategy": ("strategy", "strategy_name"),
    "contracts": ("contracts", "quantity", "size"),
    "entry_price": ("entry_price", "open_price"),
    "exit_price": ("exit_price", "close_price"),
    "reason": ("exit_reason", "reason"),
    "fees_inr": ("fees_gst_inr", "fees_inr", "fee_inr"),
    "fees_usd": ("fees_gst_usd", "fees_usd", "fee_usd"),
    "net_pnl_inr": ("net_pnl_inr", "realized_pnl_inr", "pnl_inr"),
    "net_pnl_usd": ("net_pnl_usd", "realized_pnl_usd", "pnl_usd"),
    "fx": ("usd_inr_rate", "fx_rate_inr"),
    "equity_after_inr": ("equity_after_inr",),
}


def _number(value) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if math.isfinite(result) else None


def _utc_time(value) -> datetime | None:
    if value is None:
        return None
    numeric = _number(value)
    try:
        if numeric is not None:
            # Legacy journals can use Unix seconds or milliseconds. The current journal uses microseconds.
            if abs(numeric) >= 1e14:
                numeric /= 1e6
            elif abs(numeric) >= 1e11:
                numeric /= 1e3
            return datetime.fromtimestamp(numeric, timezone.utc)
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed.astimezone(timezone.utc) if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except (ValueError, OverflowError, OSError):
        return None


def _trade_rows(con: sqlite3.Connection, mode: str) -> list[tuple[datetime, dict, float | None]]:
    for table in ("trade_history", "closed_trades", "trades"):
        columns = {row["name"].lower() for row in con.execute(f"PRAGMA table_info({table})")}
        chosen = {label: next((col for col in aliases if col in columns), None)
                  for label, aliases in TRADE_COLUMNS.items()}
        if not chosen["exit_time"] or not (chosen["net_pnl_inr"] or chosen["net_pnl_usd"]):
            continue
        # All identifiers come from TRADE_COLUMNS and the fixed table list above.
        projection = ", ".join(f'"{col}" AS "{label}"' if col else f'NULL AS "{label}"'
                               for label, col in chosen.items())
        params = (mode,) if "mode" in columns else ()
        mode_where = " AND (lower(mode) = ? OR mode IS NULL)" if params else ""
        query = f'SELECT {projection} FROM {table} WHERE "{chosen["exit_time"]}" IS NOT NULL{mode_where}'
        trades = []
        for row in con.execute(query, params):
            entry, exit_time = _utc_time(row["entry_time"]), _utc_time(row["exit_time"])
            rate = _number(row["fx"]) or settings.FIXED_USD_INR_RATE
            pnl, pnl_usd = _number(row["net_pnl_inr"]), _number(row["net_pnl_usd"])
            if pnl is None and pnl_usd is not None:
                pnl = pnl_usd * rate
            if exit_time is None or pnl is None:
                continue
            fee, fee_usd = _number(row["fees_inr"]), _number(row["fees_usd"])
            if fee is None and fee_usd is not None:
                fee = fee_usd * rate
            side = str(row["side"] or "").upper()
            trades.append((exit_time, {
                "entry_time": entry.isoformat() if entry else None,
                "exit_time": exit_time.isoformat(),
                "symbol": str(row["symbol"] or "").upper(),
                "side": {"BUY": "LONG", "SELL": "SHORT"}.get(side, side),
                "source": row["source"], "strategy": row["strategy"],
                "contracts": _number(row["contracts"]), "entry_price": _number(row["entry_price"]),
                "exit_price": _number(row["exit_price"]), "reason": row["reason"],
                "fees_inr": fee, "net_pnl_inr": pnl,
            }, _number(row["equity_after_inr"])))
        if trades:
            # Use the current table first. Older tables can mirror trades already migrated into it.
            return sorted(trades, key=lambda trade: trade[0])
    return []


def _journal_trades(mode: str) -> tuple[list, float | None]:
    path = mode_db(mode)
    if not path.exists():
        return [], None
    try:
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True, timeout=3)) as con:
            con.row_factory = sqlite3.Row
            con.execute("BEGIN")
            trades = _trade_rows(con, mode)
            capital_columns = {row["name"] for row in con.execute("PRAGMA table_info(bot_config_state)")}
            if mode == "paper" and "capital_inr" in capital_columns:
                capital = con.execute("SELECT capital_inr FROM bot_config_state LIMIT 1").fetchone()
                return trades, _number(capital[0]) if capital else None
            return trades, None
    except sqlite3.Error as exc:
        raise HTTPException(503, "The selected trade journal could not be read.") from exc


def _max_drawdown(trades: list, opening_equity: float | None) -> float | None:
    if not trades:
        return 0.0
    if not opening_equity or opening_equity <= 0:
        realized = 0.0
        for _, trade, equity in trades:
            realized += trade["net_pnl_inr"]
            if equity is not None and equity - realized > 0:
                opening_equity = equity - realized
                break
        else:
            return None
    equity = peak = opening_equity
    drawdown = 0.0
    for _, trade, _ in trades:
        equity += trade["net_pnl_inr"]
        peak = max(peak, equity)
        drawdown = max(drawdown, (peak - equity) / peak * 100)
    return drawdown


@router.get("/analytics/summary")
def analytics_summary(response: Response, mode: Literal["paper", "live"] = "paper",
                      month: str | None = Query(default=None, pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")) -> dict:
    response.headers["Cache-Control"] = "no-store"
    month = month or datetime.now(timezone.utc).strftime("%Y-%m")
    if month.startswith("0000"):
        raise HTTPException(422, "Month must use a year between 0001 and 9999.")
    trades, opening_equity = _journal_trades(mode)
    wins, losses, fees = [], [], []
    calendar = {}
    for exit_time, trade, _ in trades:
        pnl = trade["net_pnl_inr"]
        if pnl > 0:
            wins.append(pnl)
        elif pnl < 0:
            losses.append(pnl)
        if trade["fees_inr"] is not None:
            fees.append(trade["fees_inr"])
        date = exit_time.date().isoformat()
        if date[:7] == month:
            day = calendar.setdefault(date, {"net_pnl_inr": 0.0, "trades": 0, "wins": 0, "losses": 0})
            day["net_pnl_inr"] += pnl
            day["trades"] += 1
            day["wins"] += pnl > 0
            day["losses"] += pnl < 0
    profit, loss = math.fsum(wins), math.fsum(losses)
    count = len(trades)
    return {
        "mode": mode, "month": month,
        "net_pnl_inr": profit + loss,
        "total_trades": count,
        "win_rate_pct": len(wins) / count * 100 if count else 0.0,
        "profit_factor": profit / -loss if losses else "inf" if wins else None,
        "avg_win_inr": profit / len(wins) if wins else None,
        "avg_loss_inr": loss / len(losses) if losses else None,
        "total_fees_inr": math.fsum(fees) if len(fees) == count else None,
        "max_drawdown_pct": _max_drawdown(trades, opening_equity),
        "calendar": calendar,
        "trades": [trade for _, trade, _ in reversed(trades)],
    }


_ip_lock = threading.Lock()
_public_ip_cache: tuple[float, str | None] | None = None


def _public_ipv4() -> str | None:
    global _public_ip_cache
    with _ip_lock:
        if _public_ip_cache and time.monotonic() - _public_ip_cache[0] < 60:
            return _public_ip_cache[1]
        address = None
        try:
            with httpx.Client(transport=httpx.HTTPTransport(local_address="0.0.0.0"),
                              timeout=3.0, trust_env=False) as client:
                response = client.get("https://api.ipify.org")
                response.raise_for_status()
                address = str(IPv4Address(response.text.strip()))
        except (httpx.HTTPError, ValueError):
            pass
        _public_ip_cache = (time.monotonic(), address)
        return address


@router.get("/settings/diagnostics")
def diagnostics(response: Response) -> dict:
    response.headers["Cache-Control"] = "no-store"
    return {
        "mode": settings.MODE,
        "live_trading_enabled": settings.LIVE_TRADING_ENABLED,
        "auto_bot_live_enabled": settings.AUTO_BOT_LIVE_ENABLED,
        "dashboard_auth_enabled": bool((settings.DASHBOARD_AUTH_TOKEN or "").strip()),
        "fx_rate_inr": settings.FIXED_USD_INR_RATE,
        "api_key_masked": mask_secret(settings.LIVE_API_KEY),
        "telegram_configured": bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_CHAT_ID),
        "server_public_ipv4": _public_ipv4(),
    }


@router.post("/settings/test_telegram")
def test_telegram() -> dict:
    notifier = TelegramNotifier.from_settings(background=False)
    if not notifier.configured:
        raise HTTPException(409, "Telegram bot token and chat ID must be configured.")
    record = notifier._submit("test", "terminal-alert-check",
                              "[TEST] Delta Futures Lab alert check — Telegram connection OK")
    if record["status"] != "sent":
        raise HTTPException(502, "Telegram did not confirm delivery. Check the bot token, chat ID, and server connection.")
    return {"ok": True}


@router.post("/settings/test_api")
def test_api() -> dict:
    if not (settings.LIVE_API_KEY and settings.LIVE_API_SECRET):
        return {"ok": False, "latency_ms": None, "error": "Delta Exchange India API key and secret must be configured."}
    client = DeltaRestClientAdapter.from_settings("live", read_only=True, timeout=httpx.Timeout(4.0))
    start = time.perf_counter()
    error = None
    try:
        if not isinstance(client.get_wallet_balances(), list):
            raise ValueError("Expected a list of balances")
    except DeltaAPIError as exc:
        status = f" (HTTP {exc.status})" if exc.status >= 400 else ""
        error = f"Delta rejected the wallet check{status}. Check the key, permissions, and IP whitelist."
    except (ExchangeError, httpx.HTTPError, AttributeError, TypeError, ValueError, KeyError):
        error = "Delta did not return a valid wallet response. Check the server connection and retry."
    finally:
        latency = round((time.perf_counter() - start) * 1000, 1)
        client.close()
    return {"ok": error is None, "latency_ms": latency, "error": error}
