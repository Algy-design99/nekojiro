"""Refresh both portfolio totals from the creator's public note profile."""
import datetime as dt
import json
from pathlib import Path
import re
import sys
import time
import urllib.request

PAGE = Path(__file__).resolve().parents[1] / "portfolio/index.html"
URL = "https://note.com/api/v2/creators/anim3r0n"
JST = dt.timezone(dt.timedelta(hours=9))
COUNT = re.compile(r'(<span data-note-total>)([0-9]+)(</span>)')
DATE = re.compile(r'<time data-note-asof datetime="([0-9]{4}-[0-9]{2}-[0-9]{2})">[^<]*</time>')


def profile_count(data):
    if data.get("urlname") != "anim3r0n" or data.get("id") != 4462214:
        raise ValueError("Unexpected note profile")
    count = data.get("noteCount")
    if type(count) is not int or count <= 0:
        raise ValueError("Invalid noteCount")
    return count


def render(page, count, date):
    totals, dates = COUNT.findall(page), DATE.findall(page)
    if len(totals) != 2 or len(dates) != 1:
        raise ValueError("Expected two portfolio totals and one date")
    if date < dt.date.fromisoformat(dates[0]):
        raise ValueError("Older snapshot")
    if not (int(totals[0][1]) * 0.9 <= count <= int(totals[0][1]) * 1.25):
        raise ValueError("Large change in noteCount; verify public profile")
    updated = COUNT.sub(lambda m: f"{m[1]}{count}{m[3]}", page)
    stamp = f'<time data-note-asof datetime="{date.isoformat()}">{date.year}年{date.month}月{date.day}日</time>'
    return DATE.sub(stamp, updated)


def fetch_count():
    for attempt in range(3):
        try:
            request = urllib.request.Request(URL, headers={"Accept": "application/json", "Cache-Control": "no-cache"})
            with urllib.request.urlopen(request, timeout=12) as response:
                data = json.load(response)["data"]
            return profile_count(data)
        except (OSError, KeyError, TypeError, ValueError, AttributeError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def main():
    count = fetch_count()
    today = dt.datetime.now(JST).date()
    page = PAGE.read_text(encoding="utf-8")
    updated = render(page, count, today)
    if updated != page:
        tmp = PAGE.with_suffix(".html.tmp")
        tmp.write_text(updated, encoding="utf-8")
        tmp.replace(PAGE)
    print(f"note: {count} ({today} JST), changed={updated != page}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"::warning::note count not updated ({type(exc).__name__}). Retaining previous count and date.", file=sys.stderr)
        sys.exit(1)
