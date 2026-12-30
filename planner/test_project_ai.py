import json
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings
from django.urls import reverse

from .project_ai import measurement_result
from .tests import photo


@override_settings(OPENAI_API_KEY="mock-key")
class ReviewTests(SimpleTestCase):
    @patch("openai.OpenAI")
    def test_project_review_context_and_history(self, api):
        create = api.return_value.responses.create
        output = {"reply": "אפשר לצרף הערה", "note": "חיווט נסתר"}
        create.return_value.output_text = json.dumps(output)
        history = [{"question": "תאורה?", "reply": "אפשר לבקש הכנה"}]
        response = self.client.post(reverse("review_chat"), {
            "project": "פרגולת עץ, רוחב 4 מטר", "question": "אפשר חיווט נסתר?",
            "history": json.dumps(history), "site_photo": photo(), "phone": "private-number",
        })
        self.assertEqual(response.json(), output)
        args = create.call_args.kwargs
        self.assertFalse(args["store"])
        content = args["input"][0]["content"]
        self.assertNotIn("private-number", content[0]["text"])
        self.assertIn("פרגולת עץ", content[0]["text"])
        self.assertEqual(json.loads(content[0]["text"])["history"], history)
        self.assertTrue(content[1]["image_url"].startswith("data:image/png;base64,"))

    @override_settings(OPENAI_API_KEY="")
    def test_invalid_or_unavailable_review(self):
        url = reverse("review_chat")
        data = {"project": "פרגולה", "question": "תאורה?"}
        self.assertEqual(self.client.post(url, {**data, "history": "{}"}).status_code, 400)
        self.assertEqual(self.client.post(url, data).status_code, 503)

    def test_reject_unsupported_estimates(self):
        data = dict(estimated_length_m=4, estimated_width_m=-3, estimated_height_m=True)
        for ref, level in ((None, "high"), ("אין", "medium"), ("סרגל", "low")):
            result = measurement_result(dict(data, visible_reference=ref, confidence=level))
            self.assertIsNone(result["estimated_length_m"])
        result = measurement_result(dict(data, visible_reference="סרגל", confidence="medium"))
        self.assertEqual(result["estimated_length_m"], 4)
        self.assertIsNone(result["estimated_width_m"])
        self.assertIsNone(result["estimated_height_m"])

    @patch("openai.OpenAI")
    def test_visualization_uses_site_photo_if_available(self, api):
        images = api.return_value.with_options.return_value.images
        url = reverse("ai_visualization")
        data = {"description": "פרגולת עץ"}
        self.assertEqual(self.client.post(url, {**data, "site_photo": photo("invalid.txt")}).status_code, 400)
        images.edit.return_value.data[0].b64_json = "abc"
        result = self.client.post(url, {**data, "site_photo": photo()})
        self.assertEqual(result.json()["image"], "data:image/png;base64,abc")
        self.assertEqual(images.edit.call_args.kwargs["image"][2], "image/png")
        images.generate.assert_not_called()
        images.generate.return_value.data[0].b64_json = "xyz"
        self.assertTrue(self.client.post(url, data).json()["available"])
        images.generate.assert_called_once()
