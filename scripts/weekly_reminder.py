#!/usr/bin/env python3
"""
Weekly Social Radar Reminder (100% Read-Only)
Reads "Social List" via a Google Service Account and sends a compact summary
of upcoming birthdays (next 7 days) and due/overdue contacts via Telegram and/or Email.
"""

from __future__ import annotations

import calendar
import datetime as dt
import html
import json
import os
import re
import smtplib
import sys
from email.message import EmailMessage
from urllib.parse import quote
from zoneinfo import ZoneInfo

import requests
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2 import service_account

DEFAULT_SPREADSHEET_ID = "1GhCo6gKaTe8-lNZX6vC1qYw_M5DE9K7AyP_0vGoinrc"
DEFAULT_SHEET_NAME = "Tabellenblatt1"
READONLY_SCOPES = ["https://www.googleapis.com/auth/spreadsheets.readonly"]
SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets"


def parse_contact_date(raw: str) -> dt.date | None:
    text = raw.strip()
    if not text:
        return None

    m_de = re.match(r"^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$", text)
    if m_de:
        day, month, year = int(m_de.group(1)), int(m_de.group(2)), int(m_de.group(3))
        if year < 100:
            year += 2000
        try:
            return dt.date(year, month, day)
        except ValueError:
            return None

    m_iso = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})$", text)
    if m_iso:
        try:
            return dt.date(int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3)))
        except ValueError:
            return None

    return None


def parse_rhythm_days(raw: str) -> int:
    normalized = raw.strip().replace(",", ".")
    try:
        weeks = float(normalized)
        if weeks <= 0:
            weeks = 4.0
    except ValueError:
        weeks = 4.0
    return max(1, round(weeks * 7))


def parse_birthday(raw: str, today: dt.date) -> dict | None:
    text = raw.strip()
    if not text or re.match(r"^\?+$", text):
        return None

    m = re.match(r"^(.*?)(?<!\d)(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4})|\.)?(?!\d)(.*)$", text)
    if not m:
        return None

    prefix = m.group(1).strip()
    day = int(m.group(2))
    month = int(m.group(3))
    year_str = m.group(4)
    suffix = m.group(5).strip()

    if month < 1 or month > 12:
        return None
    max_day = 29 if month == 2 else calendar.monthrange(2024, month)[1]
    if day < 1 or day > max_day:
        return None

    birth_year: int | None = None
    if year_str:
        y = int(year_str)
        if len(year_str) == 2:
            y += 1900 if y > (today.year % 100) else 2000
        if 1900 <= y < min(today.year, 2026):
            birth_year = y

    cleaned_prefix = re.sub(r"\s*\b(am|geb\.?|geburtstag)\s*$", "", prefix, flags=re.IGNORECASE).strip()
    hint = " ".join(p for p in [cleaned_prefix, suffix] if p).strip() or None

    def candidate_for_year(target_year: int) -> dt.date:
        actual_day = 28 if (month == 2 and day == 29 and not calendar.isleap(target_year)) else day
        return dt.date(target_year, month, actual_day)

    next_date = candidate_for_year(today.year)
    days_until = (next_date - today).days
    if days_until < 0:
        next_date = candidate_for_year(today.year + 1)
        days_until = (next_date - today).days

    turning_age = (next_date.year - birth_year) if birth_year is not None else None

    return {
        "day": day,
        "month": month,
        "formatted": f"{day:02d}.{month:02d}.",
        "days_until": days_until,
        "turning_age": turning_age,
        "hint": hint,
    }


def get_readonly_access_token(sa_json_raw: str) -> str:
    try:
        info = json.loads(sa_json_raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError(
            "GOOGLE_SERVICE_ACCOUNT_JSON ist kein gültiges JSON. "
            "Bitte kompletten Inhalt der Service-Account-JSON-Datei in GitHub Secrets einfügen."
        ) from exc

    creds = service_account.Credentials.from_service_account_info(info, scopes=READONLY_SCOPES)
    creds.refresh(GoogleAuthRequest())
    if not creds.token:
        raise RuntimeError("Konnte kein Access-Token für den Google Service Account abrufen.")
    return creds.token


def fetch_sheet_values(token: str, spreadsheet_id: str) -> list[list[str]]:
    headers = {"Authorization": f"Bearer {token}"}

    def get_range(sheet_title: str) -> requests.Response:
        escaped = sheet_title.replace("'", "''")
        rng = quote(f"'{escaped}'!A1:F1000", safe="")
        url = f"{SHEETS_API_BASE}/{spreadsheet_id}/values/{rng}?valueRenderOption=FORMATTED_VALUE"
        return requests.get(url, headers=headers, timeout=20)

    res = get_range(DEFAULT_SHEET_NAME)
    if res.status_code == 400:
        meta = requests.get(
            f"{SHEETS_API_BASE}/{spreadsheet_id}?fields=sheets.properties.title",
            headers=headers,
            timeout=20,
        )
        meta.raise_for_status()
        first_title = meta.json()["sheets"][0]["properties"]["title"]
        res = get_range(first_title)

    if res.status_code == 403:
        raise RuntimeError(
            "403 Zugriff verweigert: Bitte teile deine Google-Sheets-Datei 'Social List' "
            "mit Lesezugriff ('Betrachter') für die client_email deines Service Accounts."
        )

    res.raise_for_status()
    return res.json().get("values", [])


def send_telegram(bot_token: str, chat_id: str, html_message: str) -> None:
    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": html_message,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    res = requests.post(url, json=payload, timeout=20)
    if not res.ok:
        err_code = None
        try:
            err_code = res.json().get("error_code")
        except Exception:
            err_code = None
        code_info = f", error_code={err_code}" if err_code is not None else ""
        print(f"Telegram API Fehler (HTTP {res.status_code}{code_info}).", file=sys.stderr)
        raise RuntimeError(f"Telegram API Fehler (HTTP {res.status_code}{code_info})")
    print("Telegram-Benachrichtigung erfolgreich gesendet.")


def send_email_smtp(
    host: str,
    port: int,
    user: str,
    password: str,
    recipient: str,
    subject: str,
    plain_body: str,
) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = user
    msg["To"] = recipient
    msg.set_content(plain_body)

    with smtplib.SMTP(host, port, timeout=20) as server:
        server.starttls()
        server.login(user, password)
        server.send_message(msg)
    print("E-Mail erfolgreich gesendet.")


def write_step_summary(markdown_text: str) -> None:
    summary_path = os.getenv("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as fh:
            fh.write(markdown_text + "\n")


def main() -> int:
    sa_json = (os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON") or "").strip()
    if not sa_json:
        print(
            "FEHLER: GitHub Secret GOOGLE_SERVICE_ACCOUNT_JSON ist noch nicht gesetzt.\n"
            "Siehe README.md für die 3-Minuten-Einrichtung.",
            file=sys.stderr,
        )
        return 1

    spreadsheet_id = (os.getenv("SPREADSHEET_ID") or "").strip() or DEFAULT_SPREADSHEET_ID
    app_url = (os.getenv("APP_URL") or "https://yabilu.github.io/social-radar/").strip()

    today = dt.datetime.now(ZoneInfo("Europe/Berlin")).date()
    token = get_readonly_access_token(sa_json)
    rows = fetch_sheet_values(token, spreadsheet_id)

    overdue_or_due: list[dict] = []
    due_soon: list[dict] = []
    never_logged_count = 0
    upcoming_birthdays: list[dict] = []

    for row in rows[1:]:
        name = (row[0] if len(row) > 0 else "").strip()
        if not name:
            continue

        last_raw = (row[1] if len(row) > 1 else "").strip()
        weeks_raw = (row[2] if len(row) > 2 else "").strip()
        bday_raw = (row[3] if len(row) > 3 else "").strip()
        notes = (row[4] if len(row) > 4 else "").strip()

        rhythm_days = parse_rhythm_days(weeks_raw)
        last_date = parse_contact_date(last_raw)
        bday = parse_birthday(bday_raw, today)

        if bday and bday["days_until"] <= 7:
            upcoming_birthdays.append({"name": name, **bday})

        if last_date is None:
            never_logged_count += 1
        else:
            days_since = max(0, (today - last_date).days)
            days_overdue = days_since - rhythm_days
            ratio = days_since / rhythm_days
            entry = {
                "name": name,
                "days_since": days_since,
                "days_overdue": days_overdue,
                "rhythm_days": rhythm_days,
                "ratio": ratio,
                "notes": notes,
            }
            if ratio >= 1.0:
                overdue_or_due.append(entry)
            elif ratio >= 0.8:
                due_soon.append(entry)

    upcoming_birthdays.sort(key=lambda x: (x["days_until"], x["name"].lower()))
    overdue_or_due.sort(key=lambda x: (-x["ratio"], -x["days_overdue"], x["name"].lower()))
    due_soon.sort(key=lambda x: (-x["ratio"], x["name"].lower()))

    date_str = today.strftime("%d.%m.%Y")

    tg_lines = [f"📡 <b>Social Radar – Wochen-Check ({date_str})</b>\n"]
    plain_lines = [f"Social Radar – Wochen-Check ({date_str})", "=" * 42, ""]

    if upcoming_birthdays:
        tg_lines.append("🎂 <b>Geburtstage (nächste 7 Tage):</b>")
        plain_lines.append("🎂 Geburtstage (nächste 7 Tage):")
        for b in upcoming_birthdays:
            when = (
                "HEUTE 🎉"
                if b["days_until"] == 0
                else ("Morgen" if b["days_until"] == 1 else f"in {b['days_until']} T.")
            )
            age_part = f", wird {b['turning_age']}" if b["turning_age"] is not None else ""
            hint_part = f" ({html.escape(b['hint'])})" if b["hint"] else ""
            hint_plain = f" ({b['hint']})" if b["hint"] else ""
            tg_lines.append(
                f"• <b>{html.escape(b['name'])}</b>{hint_part} – {b['formatted']} ({when}{age_part})"
            )
            plain_lines.append(
                f"- {b['name']}{hint_plain} – {b['formatted']} ({when}{age_part})"
            )
        tg_lines.append("")
        plain_lines.append("")
    else:
        tg_lines.append("🎂 <i>Keine Geburtstage in den nächsten 7 Tagen.</i>\n")
        plain_lines.append("🎂 Keine Geburtstage in den nächsten 7 Tagen.\n")

    if overdue_or_due:
        tg_lines.append(f"🔴 <b>Überfällig / Heute fällig ({len(overdue_or_due)}):</b>")
        plain_lines.append(f"🔴 Überfällig / Heute fällig ({len(overdue_or_due)}):")
        for c in overdue_or_due[:15]:
            over_txt = "heute fällig" if c["days_overdue"] == 0 else f"+{c['days_overdue']} T. drüber"
            note_txt = f" — <i>{html.escape(c['notes'][:60])}</i>" if c["notes"] else ""
            note_plain = f" — {c['notes'][:60]}" if c["notes"] else ""
            tg_lines.append(f"• <b>{html.escape(c['name'])}</b> ({over_txt}){note_txt}")
            plain_lines.append(f"- {c['name']} ({over_txt}){note_plain}")
        if len(overdue_or_due) > 15:
            tg_lines.append(f"<i>…und {len(overdue_or_due) - 15} weitere</i>")
        tg_lines.append("")
        plain_lines.append("")

    if due_soon:
        tg_lines.append(f"🟡 <b>Bald fällig ({len(due_soon)}):</b>")
        plain_lines.append(f"🟡 Bald fällig ({len(due_soon)}):")
        for c in due_soon[:10]:
            rem = max(1, c["rhythm_days"] - c["days_since"])
            tg_lines.append(f"• {html.escape(c['name'])} (in {rem} T.)")
            plain_lines.append(f"- {c['name']} (in {rem} T.)")
        tg_lines.append("")
        plain_lines.append("")

    if not overdue_or_due and not due_soon:
        tg_lines.append("🟢 <b>Alle erfassten Kontakte sind voll im Plan!</b>\n")
        plain_lines.append("🟢 Alle erfassten Kontakte sind voll im Plan!\n")

    if never_logged_count > 0:
        tg_lines.append(f"ℹ️ <i>{never_logged_count} Kontakt(e) noch ohne Erst-Datum.</i>\n")
        plain_lines.append(f"ℹ️ {never_logged_count} Kontakt(e) noch ohne Erst-Datum.\n")

    tg_lines.append(f"👉 <a href='{html.escape(app_url)}'>Social Radar öffnen</a>")
    plain_lines.append(f"Social Radar öffnen: {app_url}")

    tg_message = "\n".join(tg_lines)
    plain_message = "\n".join(plain_lines)

    tg_sent = False
    email_sent = False

    tg_token = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
    tg_chat = (os.getenv("TELEGRAM_CHAT_ID") or "").strip()
    if tg_token and tg_chat:
        send_telegram(tg_token, tg_chat, tg_message[:4000])
        tg_sent = True

    smtp_user = (os.getenv("SMTP_USER") or "").strip()
    smtp_pass = (os.getenv("SMTP_PASSWORD") or "").strip()
    if smtp_user and smtp_pass:
        smtp_host = (os.getenv("SMTP_HOST") or "smtp.gmail.com").strip()
        smtp_port = int((os.getenv("SMTP_PORT") or "587").strip())
        email_to = (os.getenv("REMINDER_EMAIL_TO") or smtp_user).strip()
        send_email_smtp(
            host=smtp_host,
            port=smtp_port,
            user=smtp_user,
            password=smtp_pass,
            recipient=email_to,
            subject=f"📡 Social Radar Wochen-Check ({date_str})",
            plain_body=plain_message,
        )
        email_sent = True

    tg_status = "ja" if tg_sent else "nein"
    email_status = "ja" if email_sent else "nein"
    stats_line = (
        f"Check ({date_str}): {len(upcoming_birthdays)} Geburtstag(e) (7 Tage), "
        f"{len(overdue_or_due)} überfällig/heute fällig, "
        f"{len(due_soon)} bald fällig, "
        f"{never_logged_count} ohne Erst-Datum. "
        f"Telegram gesendet: {tg_status}, E-Mail gesendet: {email_status}."
    )
    print(stats_line)
    write_step_summary(
        "## 📡 Social Radar – Wochen-Check\n\n"
        f"- Datum: `{date_str}`\n"
        f"- Geburtstage (nächste 7 Tage): **{len(upcoming_birthdays)}**\n"
        f"- Überfällig / heute fällig: **{len(overdue_or_due)}**\n"
        f"- Bald fällig: **{len(due_soon)}**\n"
        f"- Ohne Erst-Datum: **{never_logged_count}**\n"
        f"- Telegram gesendet: **{tg_status}**\n"
        f"- E-Mail gesendet: **{email_status}**\n"
    )

    if not (tg_sent or email_sent):
        print(
            "Hinweis: Weder Telegram-Secrets (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID) "
            "noch SMTP-Secrets (SMTP_USER / SMTP_PASSWORD) gesetzt – kein Versand erfolgt."
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
