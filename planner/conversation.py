"""Hebrew intake conversation with an optional OpenAI understanding layer."""
import json
import logging
import re
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.http import require_POST

from .project_ai import allow_ai

logger = logging.getLogger(__name__)

FIELDS = ("project", "purpose", "placement", "floor", "crane", "design", "roofing", "electricity", "location", "details", "name")
CLARIFY = {
    "project": "מה העבודה שתרצו לבצע? למשל לבנות פרגולה בחצר, לשפץ מטבח או להחליף ריצוף.",
    "purpose": "איך תשתמשו בפרגולה — לישיבה ואירוח, לאחסון או לחניית רכב?",
    "placement": "איפה בדיוק תהיה הפרגולה — בחצר, במרפסת או על הגג?",
    "floor": "באיזו קומה? אפשר לכתוב מספר, למשל 2, או ׳קומת קרקע׳.",
    "crane": "הכוונה היא האם משאית מנוף יכולה להתקרב לשטח. יש גישה, אין גישה, או שצריך שבעל העסק יבדוק?",
    "design": "כדי להבין את הכיוון: עץ או אלומיניום? אפשר גם לתאר צבע או סגנון, או לכתוב ׳אשמח להמלצה׳.",
    "roofing": "הכוונה להצללה בלבד או גם להגנה מגשם? ואם יש חומר מועדף, למשל סנטף, ציינו אותו.",
    "electricity": "מה צריך בפרגולה: תאורה, שקעים, מאוורר או הכנה לחשמל? אפשר גם לכתוב ׳ללא חשמל׳.",
    "location": "באיזו עיר או יישוב העבודה תתבצע? אין צורך בכתובת מדויקת כרגע.",
    "details": "אפשר לציין מועד רצוי, מצב השטח או פרט שחשוב לכם. אם אין תוספות, כתבו ׳דלג׳.",
    "name": "איך לפנות אליכם? כתבו בבקשה את השם שלכם.",
}
LABELS = {"purpose": "השימוש", "placement": "מיקום ההתקנה", "floor": "הקומה", "crane": "הגישה למנוף", "design": "המראה והחומר", "roofing": "הקירוי", "electricity": "החשמל"}
CATEGORIES = [("pergolas", r"פרגול|הצלל|דק\b"), ("kitchens", r"מטבח|ארונ|נגרות"),
              ("plumbing", r"אינסטלציה|נזיל|צנרת|ברז|סתימ|ביוב"),
              ("renovations", r"שיפו|לשפץ|ריצוף|גבס|צביע|קירות"), ("electricity", r"חשמל|שקע|תאור")]


def ai_interpret(payload):
    """Ask the model to understand one answer, returning the same contract as interpret()."""
    if not getattr(settings, "OPENAI_API_KEY", ""):
        return None
    try:
        from openai import OpenAI
        client = OpenAI(api_key=settings.OPENAI_API_KEY, timeout=25.0)
        field = payload["field"]
        instructions = (
            "אתה OrPro Assist, יועץ פרויקטים מקצועי ואדיב של OrProServices. אתה מדבר בעברית טבעית "
            "ומסייע ללקוח להכין בקשת עבודה מדויקת לבעלי מקצוע בתחומי פרגולות, שיפוצים, מטבחים, "
            "אינסטלציה וחשמל. אל תענה בתשובות כלליות או מנותקות כמו 'נשמע מעניין'. "
            "קודם ענה ישירות למה שהלקוח שאל, ואז המשך בשאלה אחת קצרה שרלוונטית לפרט החסר הבא. "
            "אל תחזור על שאלה שכבר נענתה. הבן ניסוחים חופשיים, שגיאות כתיב, ברכות, תיקונים ותשובות חלקיות. "
            "אם הלקוח לא בטוח, הצע שתי אפשרויות ברורות ובקש שיבחר או כתוב שבעל העסק יבדוק. "
            "אל תמציא מידות, מחירים, זמני ביצוע או התחייבויות. מידות מתמונות הן תמיד הערכה בלבד. "
            "אם הלקוח שואל על מחיר, הסבר שהמחיר יינתן על ידי בעל העסק לאחר בדיקת הפרטים והתמונות. "
            "המטרה היא להכין ליד מקצועי: סוג העבודה, מיקום, שימוש, חומר/סגנון, קירוי, חשמל, גישה, "
            "תמונות ומידות. החזר JSON בלבד עם המפתחות accepted, reply, updates, category. "
            f"השדה הנוכחי הוא {field}; השאלה שנשאלה: {payload.get('question', '')}. "
            "accepted=true רק אם התשובה מספקת מידע שימושי לשדה או מתקנת מידע קיים. "
            "updates חייב להכיל רק שדות שניתן להסיק בביטחון. category יהיה אחד מ־pergolas,kitchens,"
            "plumbing,renovations,electricity או null."
        )
        response = client.responses.create(
            model=getattr(settings, "OPENAI_MODEL", "gpt-4o-mini"),
            instructions=instructions,
            input=json.dumps({"format": "JSON", "answer": payload["answer"], "known": payload.get("known", {}), "history": payload.get("history", [])}, ensure_ascii=False),
            # json_object is intentionally used here instead of strict JSON Schema:
            # it is supported consistently across the deployed model versions.
            text={"format": {"type": "json_object"}},
            max_output_tokens=450,
        )
        result = json.loads(response.output_text)
        result["updates"] = {key: str(value)[:4000] for key, value in result.get("updates", {}).items() if key in FIELDS}
        if result.get("category") not in {slug for slug, _ in CATEGORIES}:
            result["category"] = None
        return result
    except Exception:
        logger.exception("AI conversation interpretation failed; using local rules")
        return None


def positive_matches(pattern, text):
    return [m.group() for m in re.finditer(pattern, text)
            if not re.search(r"(?:^|\s)(?:לא|בלי|ללא|לא רוצה|לא רוצים)\s*$", text[max(0, m.start()-20):m.start()])]


def extract(text, current):
    found = {}
    patterns = {
        "purpose": r"פינת ישיבה|ישיבה|אירוח|אחסון|איחסון|חנייה|חניה|רכב|מנגל|משחקים",
        "placement": r"בחצר|חצר|במרפסת|מרפסת|על הגג|בגג|גג",
        "design": r"אלומיניום|אלומניום|עץ|מודרני|כפרי|לבן|שחור|אפור|ברזל",
        "roofing": r"הצללה בלבד|צל בלבד|סנטף|סנטפ|פוליקרבונט|פנל מבודד|זכוכית|רעפים|הגנה מגשם|נגד גשם|אטום לגשם",
        "electricity": r"תאורה|תאורת|שקעים|שקע|מאוורר|הכנה לחשמל|חשמל נסתר|חיווט נסתר",
    }
    for key, pattern in patterns.items():
        values = positive_matches(pattern, text)
        if values:
            found[key] = " · ".join(dict.fromkeys(values))
    floor = positive_matches(r"קומת קרקע|קומה\s*(?:מספר\s*)?(?:\d{1,2}|ראשונה|שנייה|שניה|שלישית|רביעית|חמישית|אחרונה)", text)
    if floor:
        found["floor"] = floor[0]
    elif current == "floor" and re.fullmatch(r"\d{1,2}", text):
        found["floor"] = "קומה " + text
    if re.search(r"(?:ללא|בלי)\s+חשמל|לא (?:צריך|צריכים|רוצה|רוצים)\s+חשמל", text):
        found["electricity"] = "ללא חשמל"
    if re.search(r"(?:ללא|בלי)\s+קירוי", text):
        found["roofing"] = "ללא קירוי"
    if re.search(r"(?:אין|ללא) גישה|לא (?:ניתן|אפשר) להתקרב", text):
        found["crane"] = "אין גישה — נדרשת בדיקת בעל העסק"
    elif re.search(r"יש גישה|אפשר להתקרב|גישה פתוחה", text):
        found["crane"] = "יש גישה לפי הלקוח — נדרשת בדיקת בעל העסק"
    elif current == "crane" and text in {"כן", "לא"}:
        found["crane"] = "יש גישה לפי הלקוח" if text == "כן" else "אין גישה לפי הלקוח"
    if current == "electricity" and text in {"לא", "אין צורך", "לא צריך"}:
        found["electricity"] = "ללא חשמל"
    return found


def interpret(payload):
    field = payload["field"]
    text = re.sub(r"\s+", " ", payload["answer"].strip()).strip(" .!?")
    known = payload.get("known", {})
    result = {"accepted": False, "reply": CLARIFY[field], "updates": {}, "category": None}
    greeting = r"(?:היי+|הי|הלו|שלום|אהלן|בוקר טוב|ערב טוב|צהריים טובים|מה נשמע|מה קורה)"
    if re.fullmatch(greeting + r"[ ,!]*(?:מה נשמע|מה קורה)?", text):
        result["reply"] = ("היי, נעים להכיר 🙂 אני כאן לעזור להכין בקשה לבעל מקצוע. מה תרצו לעשות בבית?"
                           if field == "project" else "היי 🙂 נמשיך מאיפה שעצרנו. " + CLARIFY[field])
        return result
    text = re.sub(r"^" + greeting + r"(?:[,! ]+)", "", text).strip()
    if text in {"תודה", "תודה רבה", "מעולה", "אחלה"}:
        result["reply"] = "בשמחה 🙂 " + CLARIFY[field]
        return result
    if re.search(r"כמה (?:זה )?עולה|מה המחיר|כמה יעלה", text):
        result["reply"] = "בעל העסק ייתן הצעת מחיר לפי השטח, החומרים והעבודה. כרגע אין לי מחיר מאומת. " + CLARIFY[field]
        return result
    if re.search(r"מי אתה|אתה בוט|מה אתה עושה", text):
        result["reply"] = "אני העוזר לאיסוף פרטי העבודה. אשאל על הפרויקט ואכין סיכום שתאשרו לפני העברה לבעל העסק. " + CLARIFY[field]
        return result
    if re.search(r"כבר (?:אמרתי|עניתי|כתבתי)|כמו שאמרתי", text):
        details = " · ".join(f"{LABELS[key]}: {value}" for key, value in known.items() if key in LABELS)
        result["reply"] = ("אלו הפרטים ששמרתי: " + details + ". " if details else "ייתכן שלא זיהיתי את הפרט שכתבתם. ") + "עדיין חסר לי הפרט הבא: " + CLARIFY[field]
        return result
    if re.search(r"מה הכוונה|לא הבנתי|מה זה|תסביר|מה זאת", text):
        return result
    if re.fullmatch(r"כן|לא|רגיל|רגילה|סבבה|אוקיי|בסדר|משהו יפה|אולי", text) and field not in {"crane", "electricity"}:
        result["reply"] = "כדי שלא אנחש למה התכוונתם: " + CLARIFY[field]
        return result
    if re.search(r"לא יודע|לא בטוח|לא יודעת|להמלצה|להתייעץ|צריך לבדוק", text):
        if field in {"floor", "crane", "design", "roofing", "electricity"}:
            result.update(accepted=True, reply="בסדר, נסמן את הנושא להתייעצות עם בעל העסק.", updates={field: "לא הוחלט — נדרשת התייעצות"})
        return result
    updates = extract(text, field)
    if field == "project" and "או" in text.split():
        updates = {}  # Alternatives are clarified later, never silently chosen.
    category = next((slug for slug, pattern in CATEGORIES if positive_matches(pattern, text)), None)
    if field == "project" and category:
        updates["project"] = text
    if field == "details":
        if text in {"דלג", "אין", "אין עוד", "אין תוספות"}:
            updates[field] = "לא נמסרו פרטים נוספים"
        elif len(text.split()) >= 3 and re.search(r"[א-תA-Za-z]", text):
            updates[field] = text
    if field in {"name", "location"}:
        cleaned = re.sub(r"^(?:קוראים לי|שמי|אני גר ב|אני גרה ב|הפרויקט ב)\s*", "", text)
        if re.fullmatch(r"[א-תA-Za-z][א-תA-Za-z '\-]{1,99}", cleaned) and 1 <= len(cleaned.split()) <= 5 and not re.search(r"לא יודע|אולי|מחר|פרגול|סתם|בדיקה", cleaned):
            updates[field] = cleaned
    ambiguous = "או" in text.split() and field in {"placement", "floor", "design", "roofing"}
    ambiguous |= bool(re.search(r"בלי חשמל|ללא חשמל", text) and positive_matches(r"צריך תאורה|רוצה שקע|צריך שקע", text))
    if field == "placement" and len(positive_matches(r"בחצר|במרפסת|על הגג", text)) > 1:
        ambiguous = True
    if ambiguous:
        result["reply"] = "יש כאן יותר מאפשרות אחת. " + CLARIFY[field]
        return result
    correction = bool(re.search(r"בעצם|תיקון|התכוונתי|טעיתי", text))
    if not updates.get(field):
        if updates and (correction or all(not known.get(key) or known[key] == value for key, value in updates.items())):
            result["updates"] = updates
            detail = " · ".join(f"{LABELS.get(key, key)}: {value}" for key, value in updates.items())
            result["reply"] = "רשמתי: " + detail + ". נשאר לברר: " + CLARIFY[field]
        return result
    if field in LABELS and field != "floor" and text not in {"כן", "לא"}:
        updates[field] = text
    for key, value in updates.items():
        if key != field and known.get(key) and known[key] != value and not correction:
            # A repeated phrase embedded in the earlier full answer is not a contradiction.
            if all(part in known[key] for part in value.split(" · ")):
                updates[key] = known[key]
                continue
            result["reply"] = f"קודם ציינתם לגבי {LABELS.get(key, key)}: {known[key]}. עכשיו ציינתם: {value}. אם זה תיקון, כתבו ׳תיקון׳ ואת הפרט החדש."
            return result
    confirmations = {
        "project": "בואו נדייק את הבקשה כדי שבעל העסק יוכל להציע פתרון מתאים.",
        "name": f"נעים להכיר, {updates.get('name', '')}.",
        "location": f"רשמתי שהעבודה באזור {updates.get('location', '')}.",
        "details": "רשמתי את הפרטים הנוספים.",
    }
    reply = confirmations.get(field, f"רשמתי לגבי {LABELS.get(field, field)}: {updates.get(field, '')}.")
    result.update(accepted=True, reply=reply, updates=updates, category=category)
    return result


@require_POST
def understand_answer(request):
    if len(request.body) > 50000:
        return JsonResponse({"message": "השיחה ארוכה מדי. נא להתחיל מחדש."}, status=400)
    try:
        payload = json.loads(request.body)
        if not isinstance(payload, dict) or payload.get("field") not in FIELDS:
            raise ValueError()
        if not isinstance(payload.get("answer"), str) or not 1 <= len(payload["answer"].strip()) <= 4000:
            raise ValueError()
        known = payload.get("known", {})
        if not isinstance(known, dict):
            raise ValueError()
        payload["known"] = {key: value[:4000] for key, value in known.items() if key in FIELDS and isinstance(value, str)}
        if allow_ai(request, 'review', 24):
            return JsonResponse(ai_interpret(payload) or interpret(payload))
        return JsonResponse(interpret(payload))
    except (ValueError, TypeError):
        return JsonResponse({"message": "הודעה לא תקינה. נסו שוב."}, status=400)
