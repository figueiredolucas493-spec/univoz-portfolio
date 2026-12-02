import sqlite3
from datetime import datetime, timedelta
from fractions import Fraction

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE demand (id INTEGER PRIMARY KEY, university TEXT, campus TEXT, created INTEGER, deadline INTEGER);
CREATE TABLE history (id INTEGER PRIMARY KEY, demand_id INTEGER, state TEXT, at INTEGER);
CREATE TABLE message (demand_id INTEGER, at INTEGER, human_staff INTEGER);
CREATE TABLE rating (demand_id INTEGER, at INTEGER, score INTEGER);
""")

def instant(day, hour=12):
    return int(datetime.fromisoformat(f"2025-02-{day:02d}T{hour:02d}:00:00+00:00").timestamp())

hour = int(timedelta(hours=1).total_seconds())
day = 24 * hour
start = instant(1, 3)
end = instant(28, 3) + day
rows = [
    (1, "U1", "A", start, start + 3*day, [(0, "received"), (2*day, "done")]),
    (2, "U1", "A", instant(5), instant(5) + 3*day, [(0, "received"), (4*day, "done")]),
    (3, "U1", "A", instant(6), instant(6) + 2*day, [(0, "received"), (day, "handling")]),
    (4, "U1", "A", instant(7), None, [(0, "received")]),
    (5, "U1", "B", instant(8), instant(8) + 2*day, [
        (0, "received"), (2*day, "done"), (3*day, "reopened"),
        (5*day, "done"), (6*day, "reopened"),
    ]),
    (6, "U1", "B", instant(10), instant(10) + 5*day, [(0, "received"), (day, "cancelled")]),
    (7, "U1", "B", instant(12), None, [(0, "received"), (6*day, "done")]),
    (8, "U1", "B", instant(20), end, [(0, "received"), (day, "handling"), (end-instant(20), "done")]),
    (9, "U1", "B", end, None, [(0, "received")]),
    (10, "U1", "B", start-1, None, [(0, "received"), (day, "done")]),
    (11, "U2", "A", instant(12), None, [(0, "received"), (day, "done")]),
    (12, "U1", "A", instant(13), None, [(0, "draft")]),
]
for key, university, campus, created, deadline, events in rows:
    db.execute("INSERT INTO demand VALUES (?,?,?,?,?)", (key, university, campus, created, deadline))
    db.executemany("INSERT INTO history(demand_id, state, at) VALUES (?,?,?)",
                   [(key, state, created + offset) for offset, state in events])

db.executemany("INSERT INTO message VALUES (?,?,?)", [
    (1, start+60, 0), (1, start+6*hour, 1), (1, start+6*hour, 1), (1, start+7*hour, 1),
    (2, instant(6), 1), (3, instant(6)+60, 0), (4, instant(7)-1, 1),
    (7, instant(14), 1), (8, end, 1)])
db.executemany("INSERT INTO rating VALUES (?,?,?)", [
    (1, instant(4), 5), (2, instant(10), 4), (7, instant(19), 3), (8, end, 5)])

query = """
WITH snapshot AS (
  SELECT d.*,
    (SELECT state FROM history WHERE demand_id=d.id AND at < :end ORDER BY at DESC, id DESC LIMIT 1) state,
    (SELECT max(at) FROM history WHERE demand_id=d.id AND at < :end AND state='done') closed,
    (SELECT min(at) FROM message WHERE demand_id=d.id AND human_staff=1 AND at >= created AND at < :end) response,
    EXISTS(SELECT 1 FROM history WHERE demand_id=d.id AND at < :end AND state='reopened') reopened
  FROM demand d
  WHERE university=:university AND (:campus IS NULL OR campus=:campus)
    AND created >= :start AND created < :end
), eligible AS (
  SELECT * FROM snapshot WHERE state <> 'draft'
), durations AS (
  SELECT (closed-created) span, row_number() OVER (ORDER BY closed-created) position,
    count(*) OVER () size
  FROM eligible WHERE state='done' AND closed>=created
), ratings AS (
  SELECT score FROM rating
  WHERE at < :end AND score BETWEEN 1 AND 5 AND demand_id IN (SELECT id FROM eligible)
)
SELECT
  count(*),
  count(*) FILTER (WHERE state NOT IN ('done','cancelled')),
  count(*) FILTER (WHERE state='handling'),
  count(*) FILTER (WHERE state='done'),
  count(*) FILTER (WHERE state NOT IN ('done','cancelled') AND deadline < :end),
  count(*) FILTER (WHERE state <> 'cancelled'),
  avg(response-created),
  (SELECT avg(span) FROM durations),
  (SELECT avg(span) FROM durations WHERE position IN ((size+1)/2, (size+2)/2)),
  count(*) FILTER (WHERE state='done' AND deadline IS NOT NULL AND closed<=deadline),
  count(*) FILTER (WHERE state='done' AND deadline IS NOT NULL),
  (SELECT avg(score) FROM ratings),
  (SELECT count(*) FROM ratings),
  count(*) FILTER (WHERE reopened AND closed IS NOT NULL),
  count(*) FILTER (WHERE closed IS NOT NULL)
FROM eligible
"""

def metrics(campus=None, university="U1", window_start=start, window_end=end):
    return db.execute(query, {"campus": campus, "university": university,
                              "start": window_start, "end": window_end}).fetchone()

all_metrics = metrics()
assert all_metrics == (8, 4, 2, 3, 2, 7, 26*hour, 4*day, 4*day, 1, 2, 4, 3, 1, 4)
assert metrics("A")[:5] == (4, 2, 1, 2, 1)
assert metrics("A")[7] == 3*day and metrics("A")[8] == 3*day
assert metrics("B")[:5] == (4, 2, 1, 1, 1)
assert metrics("B")[7] == 6*day
assert metrics(university="U2")[:5] == (1, 0, 0, 1, 0)
assert metrics(window_start=end, window_end=end+1)[:5] == (1, 1, 0, 0, 0)
assert metrics(window_start=end+1, window_end=end+day) == (0,0,0,0,0,0,None,None,None,0,0,None,0,0,0)

movement = db.execute("""
 SELECT count(*) events, count(DISTINCT h.demand_id) demands
 FROM history h JOIN demand d ON d.id=h.demand_id
 WHERE d.university='U1' AND h.state='done' AND h.at>=? AND h.at<?
""", (start,end)).fetchone()
assert movement == (6, 5)

def percent(n, d):
    return 100 * Fraction(n, d) if d else None

assert percent(3,7) == Fraction(300,7)
assert percent(2,8) == 25 and percent(2,4) == 50
assert percent(1,2) == 50 and percent(1,4) == 25
assert percent(8-10,10) == -20 and percent(8-0,0) is None
assert Fraction(10*2+90*4,100) == Fraction(19,5)

print("Consultas de referência e 12 verificações independentes concluídas.")
print("universe U1:", all_metrics)
print("campus A:", metrics("A"))
print("campus B:", metrics("B"))
print("movement:", movement)
print("resolution rate:", round(float(percent(3,7)),2))
print("SQL engine:", sqlite3.sqlite_version)
