"""Adapted from s7win99/cf-random-picker (MIT), Copyright (c) 2026 s7win99."""
import sys
import json
import random
import calendar
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from algorithm import problem_key, match_problem
import requests


def years_before(moment, years):
    year = moment.year - years
    return moment.replace(year=year, day=min(moment.day, calendar.monthrange(year, moment.month)[1]))


def candidates(problems, starts, solved, plan):
    used = set()
    for p in problems:
        key = problem_key(p)
        if p.get("type") != "PROGRAMMING" or not isinstance(p.get("rating"), int):
            continue
        if key in used or f"{key[0]}/{key[1]}" in solved:
            continue
        start = starts.get(str(key[0]))
        if start is None or not plan["lower"] <= start < plan["upper"]:
            continue
        if match_problem(p, plan["min"], plan["max"], plan["tags"], plan.get("mode")):
            used.add(key)
            yield p


def draw(request, sample=random.sample):
    solved = set().union(*[set(request["solved"][u]) for u in request["handles"]])
    pool = list(candidates(request["problems"], request["starts"], solved, request))
    count = request["count"]
    picked = sample(pool, min(len(pool), count))
    return dict(type="result", problems=picked, requested_count=count,
                actual_count=len(picked), available=len(pool),
                status="ok" if len(picked) == count else "partial" if picked else "empty")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
    request = json.loads(sys.stdin.readline(67108865))
    assert request["v"] == 1
    def emit(**payload):
        print(json.dumps(dict(v=1, task_id=request["task_id"], **payload)), flush=True)

    if request["type"] == "probe":
        if sys.version_info < (3, 10):
            raise RuntimeError("Python 3.10+")
        emit(type="ready", version=sys.version.split()[0], requests=requests.__version__)
        return
    if request["type"] != "draw":
        raise ValueError("type")
    emit(type="started", started_at=datetime.now().astimezone().isoformat())
    result = draw(request)
    if json.loads(sys.stdin.readline(4096)).get("type") == "cancel":
        emit(type="cancelled")
    else:
        emit(**result)


if __name__ == "__main__":
    main()
