import json
from django.test import SimpleTestCase, Client
from django.urls import reverse
from .conversation import interpret


class LocalConversationTests(SimpleTestCase):
    def test_greetings_and_context(self):
        for greeting in ("היי", "שלום", "שלום מה נשמע", "אהלן", "בוקר טוב"):
            for field in ("project", "name", "location", "roofing"):
                result = self.answer(field, greeting)
                self.assertFalse(result["accepted"])
                self.assertEqual(result["updates"], {})
                self.assertIn("היי", result["reply"])
        self.assertTrue(self.answer("project", "שלום, אני רוצה פרגולה בחצר")["accepted"])

    def test_side_questions_and_known_context(self):
        self.assertFalse(self.answer("design", "כמה זה עולה")["accepted"])
        result = self.answer("roofing", "כבר אמרתי", {"floor": "קומה 2"})
        self.assertIn("קומה 2", result["reply"])
        result = self.answer("floor", "יש גישה למנוף")
        self.assertFalse(result["accepted"])
        self.assertIn("crane", result["updates"])
        self.assertNotIn("floor", result["updates"])

    def answer(self, field, answer, known=None):
        return interpret({"field": field, "answer": answer, "known": known or {}})

    def test_vague_answers_do_not_advance(self):
        for field, text in [("roofing", "רגיל"), ("roofing", "כן"), ("design", "משהו יפה"), ("floor", "סבבה"), ("purpose", "בננה")]:
            with self.subTest(field=field, text=text):
                result = self.answer(field, text)
                self.assertFalse(result["accepted"])
                self.assertEqual(result["updates"], {})
                self.assertTrue(result["reply"])

    def test_multiple_explicit_details(self):
        result = self.answer("project", "רוצה פרגולה בחצר בקומת קרקע לפינת ישיבה עם סנטף")
        self.assertTrue(result["accepted"])
        self.assertEqual(result["category"], "pergolas")
        self.assertEqual(result["updates"]["floor"], "קומת קרקע")
        self.assertEqual(result["updates"]["roofing"], "סנטף")
        self.assertIn("purpose", result["updates"])

    def test_negation(self):
        result = self.answer("placement", "לא בחצר אלא במרפסת")
        self.assertTrue(result["accepted"])
        self.assertEqual(result["updates"]["placement"], "לא בחצר אלא במרפסת")
        result = self.answer("roofing", "בלי סנטף")
        self.assertFalse(result["accepted"])
        self.assertEqual(self.answer("electricity", "לא")["updates"]["electricity"], "ללא חשמל")

    def test_unknown_and_explanations(self):
        result = self.answer("crane", "לא יודע")
        self.assertTrue(result["accepted"])
        self.assertIn("התייעצות", result["updates"]["crane"])
        result = self.answer("crane", "מה הכוונה גישה למנוף")
        self.assertFalse(result["accepted"])
        self.assertIn("משאית", result["reply"])

    def test_conflict_and_explicit_correction(self):
        known = {"floor": "קומה 2"}
        self.assertFalse(self.answer("design", "עץ בקומה 3", known)["accepted"])
        result = self.answer("design", "תיקון קומה 3", known)
        self.assertFalse(result["accepted"])
        self.assertEqual(result["updates"]["floor"], "קומה 3")
        self.assertFalse(self.answer("roofing", "סנטף או הצללה בלבד")["accepted"])

    def test_endpoint_works_without_keys(self):
        response = self.client.post(reverse("understand_answer"), json.dumps({"field": "floor", "answer": "3"}), content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["updates"]["floor"], "קומה 3")

    def test_bad_payloads_and_csrf(self):
        for payload in [[], {"field": "fake", "answer": "3"}, {"field": "floor", "answer": []}, {"field": "floor", "answer": " "}]:
            response = self.client.post(reverse("understand_answer"), json.dumps(payload), content_type="application/json")
            self.assertEqual(response.status_code, 400)
        response = Client(enforce_csrf_checks=True).post(reverse("understand_answer"), "{}", content_type="application/json")
        self.assertEqual(response.status_code, 403)
