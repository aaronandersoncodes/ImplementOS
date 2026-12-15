import unittest
from check import review, evaluate

class DraftTests(unittest.TestCase):
    def test_cases(self):
        low = ["identity","finance","human_review"]
        high = ["identity","finance","executive","human_review"]
        for amount, steps, ok in [
            (9999,low,True),(10000,high,True),(10000,low,False),
            (0,low,True),(-1,low,False),(True,low,False),("5",low,False),
            (1,low[:-1],False),(1,low[::-1],False),(1,low+["pay"],False),
            (1,low[1:],False),(1,low+low,False),(1,None,False)]:
            with self.subTest(amount=amount, steps=steps):
                self.assertEqual(review(dict(amount_usd=amount,steps=steps))=="ready for human review",ok)
        for raw in ['{','null','[]','{}','{"amount_usd":1,"amount_usd":2,"steps":["identity","finance","human_review"]}', '{"amount_usd":2,"steps":["identity","finance","human_review"],"approved":true}']:
            with self.subTest(raw=raw):
                self.assertTrue(evaluate(raw).startswith("block"))
