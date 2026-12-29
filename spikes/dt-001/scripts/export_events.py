"""Export a four-week Eastern Time event snapshot from an authorized local database."""

import argparse
import json
import sqlite3
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from zoneinfo import ZoneInfo

OUTPUT = Path(__file__).resolve().parents[1] / "data/local/event-pilot.json"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path, help="Owner-authorized local SQLite file")
    args = parser.parse_args()

    captured_at = datetime.now(UTC)
    start = captured_at.astimezone(ZoneInfo("America/New_York")).date()
    end = start + timedelta(days=27)
    database_uri = args.database.resolve().as_uri() + "?mode=ro"
    with closing(sqlite3.connect(database_uri, uri=True)) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(
            """
            SELECT e.event_id AS id, e.title, c.instagram_handle AS organizationHandle,
                   e.start_date AS startDate, e.start_time AS startTime,
                   e.end_date AS endDate, e.end_time AS endTime, e.location
            FROM events AS e
            JOIN clubs AS c ON c.id = e.club_id
            WHERE coalesce(e.end_date, e.start_date) >= ? AND e.start_date <= ?
            ORDER BY e.start_date, e.start_time, e.event_id
            """,
            (start.isoformat(), end.isoformat()),
        )
        events = [dict(row) for row in rows]

    snapshot = {
        "capturedAt": captured_at.isoformat(timespec="seconds"),
        "windowStart": start.isoformat(),
        "windowEnd": end.isoformat(),
        "events": events,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT.parent) as temporary:
        file = Path(temporary) / OUTPUT.name
        file.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        file.replace(OUTPUT)

    print(f"Exported {len(events)} events for {start}–{end} Eastern Time to {OUTPUT.name}.")


if __name__ == "__main__":
    main()
