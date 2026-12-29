import sys
import json
import unittest
from pathlib import Path
from datetime import datetime

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "picker"))
import worker


class Cases(unittest.TestCase):
    def test_match(self):
        problem = {"contestId": 1, "index": "B", "rating": 1700, "tags": ["dp"]}
        self.assertEqual(worker.problem_key(problem), (1, "B"))
        self.assertTrue(worker.match_problem(problem, 1700, 1700, ["dp", "math"], "any"))
        self.assertFalse(worker.match_problem(problem, 1700, 1900, ["dp", "math"], "all"))
        self.assertFalse(worker.match_problem(problem, 1800))
        self.assertFalse(worker.match_problem({"tags": ["dp"]}))

    def test_sets(self):
        data = json.loads((root / "fixtures/picker.json").read_bytes())
        starts = {k: datetime.fromisoformat(v).timestamp() for k,v in data["contest_starts"].items()}
        for scenario in data["cases"]:
            plan = {**data, **scenario, "lower":starts["90001"], "upper":datetime.fromisoformat(data["now"]).timestamp()+1, "starts":starts}
            solved = set().union(*(data["solved"][u] for u in plan["handles"]))
            key = lambda p: "%s/%s" % (p["contestId"], p["index"])
            observed = list(worker.candidates(plan["problems"], starts, solved, plan))
            self.assertCountEqual(map(key, observed), scenario["expected_candidates"])
            sample = (lambda pool,n:list(reversed(pool))) if "order_stub" in plan else worker.random.sample
            for i in range(10):
                result = worker.draw(plan,sample)
                keys = list(map(key,result["problems"]))
                self.assertEqual(result["status"],scenario["expected_status"])
                self.assertEqual(len(set(keys)),scenario["expected_count"])
                self.assertTrue(set(keys)<=set(scenario["expected_candidates"]))
                if "order_stub" in plan:
                    self.assertEqual(keys,scenario["order_stub"])
        self.assertEqual(worker.years_before(datetime(2024,2,29),1),datetime(2023,2,28))


if __name__ == "__main__":
    unittest.main()
