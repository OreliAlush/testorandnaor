(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const form = $("assistant-form");
  const config = JSON.parse($("assistant-config").textContent);
  const control = key => form.elements.namedItem(key);
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, action, className) => {
    const node = element("button", text, className);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  };
  const showError = text => {
    $("error").textContent = text;
    $("error").hidden = !text;
  };
  $("menu").onclick = () => $("menu").setAttribute("aria-expanded", $("links").classList.toggle("open"));
  $("how").onclick = () => {
    $("links").classList.remove("open");
    $("menu").setAttribute("aria-expanded", "false");
    $("guide").showModal();
  };
  $("close-guide").onclick = () => $("guide").close();
  const gallery = [
    ["pergolas", "פרגולה בגוון עץ טבעי"],
    ["renovations", "סלון בסגנון ים תיכוני"],
    ["kitchens", "מטבח אלון ואבן טבעית"],
  ];
  const sceneRoot = new URL(".", $("scene").src);
  let slide = 0;
  function showScene(index) {
    slide = (index + gallery.length) % gallery.length;
    const [file, title] = gallery[slide];
    $("scene").src = new URL(file + ".jpg", sceneRoot);
    $("scene").alt = $("scene-title").textContent = title;
  }
  $("prev-scene").onclick = () => showScene(slide - 1);
  $("next-scene").onclick = () => showScene(slide + 1);

  const icons = {
    pergolas: "M2 8l7-5h13l-7 5H2Zm0 0v13m13-13v13m7-18v13M6 8l7-5m-3 5 7-5M2 11h13l7-5",
    renovations: "M3 10l9-8 9 8v11h-6v-7H9v7H3zM17 6V3h3v6",
    kitchens: "M2 4h20v6H2zM2 14h20v7H2zM9 4v6m6-6v6m-5 4v7m6-7v7M5 17h2",
    plumbing: "M2 9h13q6 0 6 6v1h-5v-1q0-1-2-1H2zm6 0V5m-3 0h6m7 14-1 2a1.5 1.5 0 1 0 3 0l-1-2",
    electricity: "M14 2 4 14h7l-1 8 10-12h-7z",
  };
  const order = Object.keys(icons);
  const categories = config.categories.sort((a,b) =>
    (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99));
  let category = categories.find(item => item.slug === config.categorySlug) || categories[0];
  let step = config.categorySlug ? 1 : 0;
  const first = config.businessName ? 1 : 0;
  const steps = [
    ["תחום", config.labels.home_title || "מה תרצו לשדרג בבית?", config.labels.home_lead || "בחרו את תחום העבודה כדי לקבל הצעה שמתאימה לפרויקט שלכם."],
    ["מפרט", "מה מתכננים?", "בחרו את האפשרויות המתאימות. אפשר להשאיר החלטות לבעל המקצוע."],
    ["תמונות", "מכירים את השטח", "צרפו תמונות של המקום או המשיכו ישירות לפרטי הקשר."],
    ["פרטים", "איך נוכל לחזור אליכם?", "הפרטים ישמשו את בעל המקצוע כדי ליצור קשר ולתאם את העבודה."],
    ["סיכום", "הבקשה שלכם מוכנה", "בדקו את הפרטים לפני השליחה. אפשר לערוך כל שלב."],
  ];
  const files = [];
  const axes = {width:"רוחב", length:"אורך", height:"גובה"};
  const sources = {};
  const dimension = axis => control("estimated_" + axis);
  const siteFiles = () => files.filter(f => f.kind === "site");
  const value = key => control(key)?.value.trim() || "";
  let measurementNote = "";
  let history = [];
  let busy = false;
  let submitted = false;
  let visualFile;
  let groups = [];
  const data = () => new FormData(form);
  const separators = ["סוג העבודה", "סגנון / פתרון", "תוספות"];
  function choices(key, label, options, multi = false) {
    if (!options.length) return;
    const group = element("fieldset", "", "choices");
    group.append(element("legend", label + (multi ? " · אפשר לבחור כמה" : "")));
    const all = multi ? options : [...options, "להתייעצות"];
    [...new Set(all)].forEach(option => {
      const wrap = element("label");
      const input = element("input");
      input.type = multi ? "checkbox" : "radio";
      input.name = key;
      input.value = option;
      input.required = !multi;
      wrap.append(input, option);
      group.append(wrap);
    });
    groups.push([key,label]);
    $("spec").append(group);
  }
  function configure() {
    groups = [];
    $("spec").replaceChildren();
    const isPergola = category.slug === "pergolas";
    choices("service_type", isPergola ? "סוג הפרגולה" : separators[0], category.work_types);
    if (isPergola) {
      choices("pergola_purpose","שימוש עיקרי",["פינת ישיבה", "חניה", "אחסון", "מטבח חוץ"]);
      choices("pergola_placement","מיקום ההתקנה",["חצר", "מרפסת", "גג", "כניסה לבית"]);
      choices("pergola_surface","משטח עגינה",["בטון", "דק עץ", "אדמה / גינה", "קיר תומך", "ריצוף"]);
      choices("pergola_floor","קומה",["קומת קרקע","קומה 1","קומה 2","קומה 3","קומה 4 ומעלה"]);
      choices("pergola_crane","גישה לרכב מנוף",["יש גישה", "אין גישה", "לא ידוע"]);
      choices("pergola_roofing","קירוי והצללה",["הצללה בלבד","סנטף","פאנל מבודד","לוחות אלומיניום","רפפות מתכווננות","איטום לגשם"]);
      choices("pergola_electricity","חשמל וחיווט",["תאורת LED","שקעים","מאוורר","חיווט נסתר","ללא חשמל"],true);
    }
    choices("style", isPergola ? "גוון וגימור" : separators[1], category.styles);
    choices("extras", separators[2], category.extras,true);
    showScene(({pergolas:0,kitchens:2,renovations:1,plumbing:2,electricity:1})[category.slug] ?? 1);
  }
  if (!category) {
    $("title").textContent = "כרגע אין תחומי שירות זמינים";
    return;
  }
  for (const item of categories) {
    const label = element("label", "", "service");
    const icon = element("span", "", "icon");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    path.setAttribute("d", Object.hasOwn(icons,item.slug) ? icons[item.slug] : icons.renovations);
    svg.append(path);
    icon.append(svg);
    const text = element("span");
    text.append(element("strong", item.name), element("small", item.description));
    const radio = element("input");
    radio.type = "radio";
    radio.name = "category";
    radio.value = item.slug;
    radio.checked = item === category;
    radio.disabled = !!config.businessName;
    radio.onchange = () => {
      if (!radio.checked || category === item) return;
      category = item;
      configure();
      clearAnalysis();
      resetReview();
    };
    label.append(icon, text, radio);
    $("categories").append(label);
  }
  $("spec").addEventListener("change", event => {
    if (event.target.name !== "pergola_electricity" || !event.target.checked) return;
    for (const other of control("pergola_electricity")) {
      if (other !== event.target && [other.value,event.target.value].includes("ללא חשמל")) other.checked = false;
    }
  });
  function specLines() {
    const values = data();
    return [category.name, ...groups.map(([key,label]) => {
      const answer = values.getAll(key).join(", ");
      return answer && label + " – " + answer;
    }), value("details")].filter(Boolean).join("\n");
  }
  function sizes() {
    return Object.entries(axes).filter(([k]) => dimension(k).value)
      .map(([k,label]) => label + " " + dimension(k).value + " מ׳ (" + sources[k] + ")").join(" · ");
  }
  function brief() {
    return [specLines(), sizes() || "אין מידות מאומתות", $("area").textContent, measurementNote,
      "צילומי שטח: " + siteFiles().length, value("note")].filter(Boolean).join("\n").slice(0,6800);
  }
  function resetVisual() {
    visualFile = null;
    $("visual").hidden = $("include-visual").hidden = true;
    $("visual").removeAttribute("src");
    $("attach").checked = false;
    $("visual-status").textContent = "";
  }
  function resetReview() {
    history = [];
    $("messages").replaceChildren();
    $("chat-status").textContent = "";
    control("reviewed").checked = false;
    resetVisual();
  }
  function review() {
    $("summary").replaceChildren();
    const row = (index, title, body) => {
      const box = element("div", "", "review-row");
      const edit = button("עריכה", () => go(index), "edit");
      edit.setAttribute("aria-label", "עריכת " + title);
      box.append(edit, element("h2", title), element("p",body));
      $("summary").append(box);
    };
    row(1,"פרטי העבודה",specLines());
    row(2,"תמונות ומידות", [(files.length === 1 ? "תמונה אחת" : files.length + " תמונות"),sizes() || "ללא מידות", $("area").textContent, measurementNote].filter(Boolean).join("\n"));
    row(3,"פרטי קשר",[value("name"),value("phone"),value("email"),value("city"),value("address"),value("preferred_date")].filter(Boolean).join(" · "));
    $("visual-note").textContent = (siteFiles().length ? "צילום השטח הראשון ופרטי התכנון יישלחו ל־OpenAI." : "ללא צילום, OpenAI ייצור דוגמה כללית לפי המפרט.") + " ההדמיה להמחשה בלבד.";
    $("hint").textContent = "הבקשה תועבר ל" + (config.businessName || "בעלי המקצוע בתחום " + category.name) + " לאחר אישורכם.";
  }
  function go(index, initial = false) {
    if (busy || submitted) return;
    showError("");
    step = index;
    form.dataset.step = step;
    $("chat").hidden = true;
    $("open-chat").setAttribute("aria-expanded","false");
    $("open-chat").textContent = "יש משהו להוסיף? פתיחת צ׳אט עם AI";
    $("progress").replaceChildren();
    steps.forEach(([name], i) => {
      if (i < first) return;
      const li = element("li", "", i < step ? "done" : "");
      const item = button("", () => go(i));
      item.append(element("b",i < step ? "✓" : String(i+1-first)), name);
      if (i === step) item.setAttribute("aria-current","step");
      item.disabled = i >= step;
      li.append(item);
      $("progress").append(li);
    });
    $("counter").textContent = "שלב " + (step+1-first) + " מתוך " + (steps.length-first);
    $("selected").textContent = step ? category.name : "";
    $("title").textContent = steps[step][1];
    $("hint").textContent = (step === 1 && category.tip) || steps[step][2];
    if (step === 1 && category.slug === "pergolas") {
      $("title").textContent = config.labels.pergola_title || steps[1][1];
      $("hint").textContent = category.tip || config.labels.pergola_lead || steps[1][2];
    }
    for (const page of form.querySelectorAll("[data-page]")) page.hidden = Number(page.dataset.page) !== step;
    if (step === 4) review();
    $("actions").hidden = false;
    $("back").hidden = step === first;
    $("next").textContent = [config.labels.home_cta || "המשך למפרט  ←","המשך לתמונות ולמידות  ←","המשך לפרטי קשר  ←","המשך לסיכום  ←","אישור ושליחת הבקשה  ←"][step];
    $("trust").hidden = step === 4;
    if (!initial) {
      $("title").focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  $("back").onclick = () => go(step-1);
  function validateStep() {
    const page = form.querySelector('[data-page="' + step + '"]');
    for (const field of page.querySelectorAll("input,textarea")) {
      field.setCustomValidity("");
      if (field.required && !field.value.trim()) field.setCustomValidity("יש למלא את השדה.");
      if (field.name === "phone" && (!/^[+\d\s()\-]+$/.test(field.value) || !/^\d{8,15}$/.test(field.value.replace(/\D/g, "")))) field.setCustomValidity("נא להזין מספר טלפון תקין.");
      if (!field.checkValidity()) {
        if (field.type === "radio") {
          const group = field.closest("fieldset");
          showError("בחרו אפשרות עבור " + group.querySelector("legend").textContent);
          group.scrollIntoView({block:"center"});
          field.focus({preventScroll:true});
        } else field.reportValidity();
        return false;
      }
    }
    return true;
  }
  function updateArea() {
    const area = dimension("width").valueAsNumber * dimension("length").valueAsNumber;
    $("area").textContent = area > 0 && area < 1000000 ? "שטח מלבני משוער " + area.toFixed(2) + " מ״ר" : "";
  }
  function setSize(axis, meters, source) {
    if (sources[axis] === "AI") measurementNote = $("analysis").textContent = "המידות עודכנו לאחר הניתוח. נדרש אימות בשטח.";
    dimension(axis).value = meters;
    sources[axis] = source;
    updateArea();
    resetReview();
  }
  function clearAnalysis() {
    for (const axis in sources) {
      if (sources[axis] === "AI") {
        dimension(axis).value = "";
        delete sources[axis];
      }
    }
    measurementNote = $("analysis").textContent = "";
    updateArea();
  }
  form.addEventListener("input", event => {
    const field = event.target;
    field.setCustomValidity?.("");
    showError("");
    if (field.name === "attach") control("reviewed").checked = false;
    if (field.name === "note") {
      if (visualFile) $("visual-status").textContent = "ההערה השתנתה. אפשר לשמור את ההדמיה הקיימת או ליצור הדמיה חדשה.";
      control("reviewed").checked = false;
    }
    if (step === 3) control("reviewed").checked = false;
    if (step !== 1 && step !== 2) return;
    if (field.name.startsWith("estimated_")) {
      const axis = field.name.slice(10);
      if (sources[axis] === "AI") measurementNote = $("analysis").textContent = "המידות עודכנו ידנית לאחר הניתוח. נדרש אימות בשטח.";
      if (field.value) sources[axis] = "ידני";
      else delete sources[axis];
      updateArea();
    }
    if (field.name === "reference" || step === 1) clearAnalysis();
    resetReview();
  });
  function refreshFiles() {
    $("gallery").replaceChildren();
    for (const item of files) {
      const card = element("figure");
      const image = element("img");
      image.src = item.url;
      image.alt = item.caption;
      card.append(image, element("figcaption",item.caption), button("הסרה", () => {
        files.splice(files.indexOf(item),1);
        URL.revokeObjectURL(item.url);
        if (item.kind !== "inspiration") clearAnalysis();
        resetReview();
        refreshFiles();
        showError("");
      }));
      $("gallery").append(card);
    }
    $("analyze").disabled = !siteFiles().length;
    $("analyze").textContent = siteFiles().length > 6 ? "✧ הערכת מידות משש התמונות הראשונות" : "✧ הערכת מידות מהתמונות";
  }
  function addMeasurementPhoto(file, caption="צילום שטח", kind="site") {
    if (files.length >= 12 || !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 10*1024*1024) {
      showError("ניתן לצרף עד 12 תמונות JPG, PNG או WebP בגודל עד 10MB לתמונה.");
      return false;
    }
    if (files.some(f => f.file.name === file.name && f.file.size === file.size && f.file.lastModified === file.lastModified)) return true;
    if (caption.includes("A4")) kind = "calibration";
    files.push({file, caption, kind, url:URL.createObjectURL(file)});
    if (kind === "site") clearAnalysis();
    resetReview();
    refreshFiles();
    return true;
  }
  for (const id of ["photos","inspiration"]) {
    $(id).onchange = () => {
      showError("");
      for (const file of $(id).files) {
        if (id === "photos") addMeasurementPhoto(file);
        else addMeasurementPhoto(file,"תמונת השראה","inspiration");
      }
      $(id).value = "";
    };
  }
  async function post(url, payload, timeout=32000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {method:"POST", credentials:"same-origin", body:payload, signal:controller.signal,
        headers:{"X-CSRFToken":value("csrfmiddlewaretoken"),"X-Requested-With":"XMLHttpRequest"}});
      const result = await response.json().catch(() => null);
      if (!response.ok || !result || result.available === false) {
        const details = result?.errors && Object.values(result.errors).flat().join(" ");
        throw new Error(details || result?.message || "הפעולה לא הושלמה. אפשר לנסות שוב.");
      }
      return result;
    } catch (err) {
      if (err.name === "AbortError" || err instanceof TypeError) throw new Error("החיבור התעכב או נקטע. הפרטים נשמרו במסך ואפשר לנסות שוב.");
      throw err;
    } finally { clearTimeout(timer); }
  }
  async function task(status, message, action) {
    if (busy || submitted) return;
    busy = true;
    showError("");
    status.hidden = false;
    status.textContent = message;
    const locked = [...form.querySelectorAll("button:enabled, input:enabled, textarea:enabled")];
    // Read form values before disabling controls, which FormData would otherwise omit.
    try {
      const operation = action();
      locked.forEach(node => node.disabled = true);
      status.textContent = await operation || "";
    } catch (err) {
      status.textContent = err.message;
    } finally {
      busy = false;
      locked.forEach(node => node.disabled = false);
    }
  }
  $("analyze").onclick = () => {
    if (!validateStep()) return;
    task($("analysis"),"בודקים את הצילומים ואת קנה המידה…",async () => {
      const payload = new FormData();
      clearAnalysis();
      $("analysis").textContent = "בודקים את הצילומים ואת קנה המידה…";
      resetReview();
      payload.set("context",[specLines(),sizes(),value("reference")].join("\n"));
      for (const item of siteFiles().slice(0,6)) payload.append("measurement_photos",item.file);
      const result = await post(config.aiMeasurementsUrl,payload);
      const added = [];
      for (const axis in axes) {
        const n = result["estimated_" + axis + "_m"];
        if (!dimension(axis).value && Number.isFinite(n) && n > 0 && n <= 9999.99) {
          setSize(axis,n,"AI");
          added.push(axes[axis] + " " + n + " מ׳");
        }
      }
      const confidence = result.confidence === "high" ? "גבוהה" : "בינונית";
      measurementNote = added.length
        ? ["אומדן AI בלבד – " + added.join(", "), "ביטחון " + confidence, result.visible_reference, result.explanation_he, "נדרש אימות בשטח."].filter(Boolean).join(" · ")
        : "לא נוספו מידות חדשות. " + (result.explanation_he || "נדרש קנה מידה ברור.");
      return measurementNote;
    });
  };
  $("visualize").onclick = () => task($("visual-status"),"מכינים הדמיה, זה עשוי לקחת כדקה…",async () => {
    const payload = new FormData();
    payload.set("description",brief());
    if (siteFiles().length) payload.append("site_photo",siteFiles()[0].file);
    const result = await post(config.aiVisualizationUrl,payload,100000);
    if (!result.image?.startsWith("data:image/png;base64,")) throw new Error("לא התקבלה הדמיה תקינה.");
    const raw = atob(result.image.split(",")[1]);
    visualFile = new File([Uint8Array.from(raw,c => c.charCodeAt(0))],"concept.png",{type:"image/png"});
    $("visual").src = result.image;
    $("visual").hidden = false;
    $("include-visual").hidden = files.length >= 12 || visualFile.size > 10*1024*1024;
    $("attach").checked = !$("include-visual").hidden;
    control("reviewed").checked = false;
    return "הדמיה רעיונית בלבד, בכפוף לתכנון מקצועי." + ($("include-visual").hidden ? " ההדמיה לתצוגה בלבד עקב מגבלת הקבצים." : "");
  });
  $("open-chat").onclick = () => {
    if (step !== 4) return;
    $("chat").hidden = !$("chat").hidden;
    $("open-chat").setAttribute("aria-expanded", !$("chat").hidden);
    $("open-chat").textContent = $("chat").hidden ? "פתיחת צ׳אט עם AI" : "סגירת הצ׳אט";
    if (!$("chat").hidden) $("question").focus();
  };
  function addNote(text, node) {
    const next = [value("note"),text].filter(Boolean).join("\n");
    if (next.length > 1600) {
      $("chat-status").textContent = "ההערה ארוכה מדי. קצרו אותה לפני הצירוף.";
      return;
    }
    control("note").value = next;
    control("note").dispatchEvent(new Event("input",{bubbles:true}));
    node.remove();
    $("chat-status").textContent = "ההערה צורפה. אפשר לערוך אותה לפני השליחה.";
  }
  function sendQuestion() {
    const question = $("question").value.trim();
    if (!question || step !== 4 || $("chat").hidden) return;
    task($("chat-status"),"בודקים את פרטי הפרויקט…",async () => {
      const payload = new FormData();
      payload.set("question",question);
      payload.set("project",brief());
      payload.set("history",JSON.stringify(history.slice(-6)));
      for (const item of siteFiles().slice(0,2)) payload.append("site_photo",item.file);
      const {reply,note} = await post(config.reviewUrl,payload);
      history.push({question,reply});
      $("question").value = "";
      $("messages").append(element("p",question,"user"),element("p",reply));
      if (note) {
        const suggestion = button("＋ צירוף להערה – " + note, () => addNote(note,suggestion));
        $("messages").append(suggestion);
      }
      $("messages").scrollTop = $("messages").scrollHeight;
    });
  }
  $("send").onclick = sendQuestion;
  $("question").onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); sendQuestion(); }
  };
  async function submit() {
    const payload = data();
    payload.set("category",category.slug);
    payload.set("flow","guided");
    payload.set("submission_id",config.submissionId);
    payload.set("measurement_method",[...new Set(Object.values(sources))].join(", ") || "ללא מדידה");
    payload.set("measurement_note",[sizes(),value("reference"),measurementNote].filter(Boolean).join("\n"));
    const area = dimension("width").valueAsNumber * dimension("length").valueAsNumber;
    if (area > 0 && area < 999999.99) payload.set("work_area",area.toFixed(2));
    if (category.slug === "pergolas") {
      payload.set("pergola_design",value("style"));
      payload.set("pergola_electricity",payload.getAll("pergola_electricity").join(", "));
    }
    const attachments = [...files];
    if (visualFile && $("attach").checked) attachments.push({file:visualFile,caption:"הדמיית AI להמחשה בלבד"});
    for (const item of attachments) {
      payload.append("measurement_photos",item.file);
      payload.append("photo_captions",item.caption);
    }
    const result = await post(config.submitUrl,payload,100000);
    if (!result.ok) throw new Error("הבקשה לא נשמרה. נסו שוב.");
    submitted = true;
    const done = element("div","","success");
    done.append(element("h1","הבקשה נשמרה בהצלחה"),element("p","בקשה מספר " + result.requestId + " · יעד הבקשה – " + result.recipient));
    const home = element("a","חזרה לדף הבית","outline");
    home.href = "/";
    home.style.display = "inline-block";
    done.append(home);
    form.replaceChildren(done);
    window.scrollTo(0,0);
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (busy || submitted || !validateStep()) return;
    if (step < 4) go(step+1);
    else if (event.submitter === $("next")) task($("error"),"שומרים את הפרטים והתמונות…",submit);
  };
  const addMessage = text => { $("camera-status").textContent = text; };
  const arStart = document.querySelector("#assistant-ar-start");
  const arScreen = document.querySelector("#ar-measurement");
  const arCanvas = document.querySelector("#ar-canvas");
  const arStatus = document.querySelector("#ar-status");
  const arClose = document.querySelector("#ar-close");
  const arActions = document.querySelector("#ar-result-actions");
  const arReset = document.querySelector("#ar-reset");
  const a4Start = document.querySelector("#assistant-a4-start");
  const a4Screen = document.querySelector("#a4-measurement");
  const a4Close = document.querySelector("#a4-close");
  const a4Photo = document.querySelector("#a4-photo");
  const a4Canvas = document.querySelector("#a4-canvas");
  const a4Status = document.querySelector("#a4-status");
  const a4Actions = document.querySelector("#a4-actions");
  const a4Reset = document.querySelector("#a4-reset");
  const a4Camera = document.querySelector("#a4-camera");
  const a4Video = document.querySelector("#a4-video");
  const a4Capture = document.querySelector("#a4-capture");
  const scanStart = document.querySelector("#assistant-scan-start");
  const scanScreen = document.querySelector("#project-scan");
  const scanVideo = document.querySelector("#scan-video");
  const scanPrompt = document.querySelector("#scan-prompt");
  const scanStatus = document.querySelector("#scan-status");
  const scanCapture = document.querySelector("#scan-capture");
  const scanClose = document.querySelector("#scan-close");
  let arSession;
  let arPoints = [];
  let arPosition;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const stopAR = async () => {
    if (arSession) await arSession.end();
    arSession = null;
    arScreen.hidden = true;
  };
  const resetAR = () => {
    arPoints = [];
    arPosition = null;
    arActions.hidden = true;
    arStatus.textContent = "כוונו למשטח ולחצו על שתי נקודות למדידה.";
  };
  const startAR = async () => {
    resetAR();
    if (!navigator.xr) {
      addMessage("מדידת AR אינה נתמכת בדפדפן הזה. אפשר לצלם עם דף A4 ולהזין מידה משוערת.", "bot");
      return;
    }
    try {
      const supported = await navigator.xr.isSessionSupported("immersive-ar");
      if (!supported) throw new Error("unsupported");
      arScreen.hidden = false;
      const gl = arCanvas.getContext("webgl", { xrCompatible: true });
      arSession = await navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test", "local-floor", "dom-overlay"], domOverlay: { root: arScreen } });
      await gl.makeXRCompatible();
      arSession.updateRenderState({ baseLayer: new XRWebGLLayer(arSession, gl) });
      const referenceSpace = await arSession.requestReferenceSpace("local-floor");
      const viewerSpace = await arSession.requestReferenceSpace("viewer");
      const hitTestSource = await arSession.requestHitTestSource({ space: viewerSpace });
      arSession.addEventListener("end", () => { arScreen.hidden = true; arSession = null; });
      arSession.addEventListener("select", () => {
        if (!arPosition || arPoints.length === 2) return;
        arPoints.push({ x: arPosition.x, y: arPosition.y, z: arPosition.z });
        if (arPoints.length === 1) arStatus.textContent = "נקודה ראשונה נשמרה. לחצו על נקודת הסיום.";
        if (arPoints.length === 2) {
          const meters = distance(arPoints[0], arPoints[1]).toFixed(2);
          arStatus.textContent = `נמדדו ${meters} מטרים. לאיזו מידה לשמור?`;
          arActions.hidden = false;
        }
      });
      const frameLoop = (_, frame) => {
        if (!arSession) return;
        arSession.requestAnimationFrame(frameLoop);
        const baseLayer = arSession.renderState.baseLayer;
        gl.bindFramebuffer(gl.FRAMEBUFFER, baseLayer.framebuffer);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const hits = frame.getHitTestResults(hitTestSource);
        arPosition = null;
        if (hits.length) {
          const pose = hits[0].getPose(referenceSpace);
          arPosition = pose?.transform.position || null;
        }
        if (arPoints.length < 2) arStatus.textContent = arPosition ? (arPoints.length ? "כוונו את מרכז המסך לסיום והקישו." : "כוונו את מרכז המסך להתחלה והקישו.") : "מחפש משטח. הזיזו את המצלמה באיטיות.";
      };
      arSession.requestAnimationFrame(frameLoop);
    } catch (_) {
      if (arSession) await stopAR();
      arScreen.hidden = true;
      addMessage("לא ניתן לפתוח AR במכשיר הזה. נסו Chrome במכשיר Android או השתמשו בצילום עם דף A4.", "bot");
    }
  };
  arStart.addEventListener("click", startAR);
  arClose.addEventListener("click", stopAR);
  arReset.addEventListener("click", resetAR);
  document.querySelectorAll("[data-ar-dimension]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (arPoints.length !== 2) return;
      const meters = distance(arPoints[0], arPoints[1]).toFixed(2);
      if (!Number.isFinite(Number(meters)) || Number(meters) <= 0 || Number(meters) > 9999.99) return;
      setSize(button.dataset.arDimension, meters, "AR");
      addMessage(`מדידת AR נשמרה: ${button.dataset.arDimension === "width" ? "רוחב" : "אורך"} ${meters} מ׳`, "customer");
      await stopAR();
    });
  });
  [arClose, arReset, arActions].forEach((control) => control.addEventListener("beforexrselect", (event) => event.preventDefault()));

  let a4Points = [];
  let measurePoints = [];
  let a4Homography;
  let a4Image;
  let cameraStream;
  let scanStream;
  let scanIndex = 0;
  const stopCamera = () => {
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    a4Video.srcObject = null;
  };
  const stopScan = () => {
    if (scanStream) scanStream.getTracks().forEach((track) => track.stop());
    scanStream = null;
    scanVideo.srcObject = null;
    scanScreen.hidden = true;
  };
  const loadA4Image = (source, file) => {
    if (file && !addMeasurementPhoto(file, "צילום כיול A4")) { URL.revokeObjectURL(source); return; }
    a4Image = new Image();
    a4Image.onload = () => { resetA4(); a4Camera.hidden = true; URL.revokeObjectURL(source); };
    a4Image.onerror = () => { URL.revokeObjectURL(source); showError("לא הצלחנו לקרוא את התמונה. נסו צילום אחר."); };
    a4Image.src = source;
    a4Canvas.hidden = false;
  };
  const solve = (matrix, values) => {
    const size = values.length;
    const augmented = matrix.map((row, index) => [...row, values[index]]);
    for (let pivot = 0; pivot < size; pivot += 1) {
      let best = pivot;
      for (let row = pivot + 1; row < size; row += 1) if (Math.abs(augmented[row][pivot]) > Math.abs(augmented[best][pivot])) best = row;
      [augmented[pivot], augmented[best]] = [augmented[best], augmented[pivot]];
      const divisor = augmented[pivot][pivot];
      if (Math.abs(divisor) < 0.000001) return null;
      for (let col = pivot; col <= size; col += 1) augmented[pivot][col] /= divisor;
      for (let row = 0; row < size; row += 1) {
        if (row === pivot) continue;
        const factor = augmented[row][pivot];
        for (let col = pivot; col <= size; col += 1) augmented[row][col] -= factor * augmented[pivot][col];
      }
    }
    return augmented.map((row) => row[size]);
  };
  const makeHomography = (source) => {
    const target = [[0.21, 0.297], [0, 0.297], [0, 0], [0.21, 0]];
    const matrix = [];
    const values = [];
    source.forEach(([x, y], index) => {
      const [X, Y] = target[index];
      matrix.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); values.push(X);
      matrix.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); values.push(Y);
    });
    return solve(matrix, values);
  };
  const mapA4Point = ([x, y]) => {
    const h = a4Homography;
    const denominator = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / denominator, (h[3] * x + h[4] * y + h[5]) / denominator];
  };
  const drawA4 = () => {
    if (!a4Image) return;
    const context = a4Canvas.getContext("2d");
    const ratio = Math.min(1, 700 / a4Image.naturalWidth);
    a4Canvas.width = Math.round(a4Image.naturalWidth * ratio);
    a4Canvas.height = Math.round(a4Image.naturalHeight * ratio);
    context.drawImage(a4Image, 0, 0, a4Canvas.width, a4Canvas.height);
    context.lineWidth = 4;
    [...a4Points, ...measurePoints].forEach(([x, y], index) => {
      context.beginPath(); context.arc(x, y, 8, 0, Math.PI * 2);
      context.fillStyle = index < 4 ? "#edb75c" : "#6be19a"; context.fill();
    });
    if (a4Points.length === 4) {
      context.beginPath(); a4Points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y)); context.closePath(); context.strokeStyle = "#edb75c"; context.stroke();
    }
    if (measurePoints.length === 2) {
      context.beginPath(); context.moveTo(...measurePoints[0]); context.lineTo(...measurePoints[1]); context.strokeStyle = "#6be19a"; context.stroke();
    }
  };
  const resetA4 = () => {
    a4Points = []; measurePoints = []; a4Homography = null; a4Actions.hidden = true;
    a4Status.textContent = "סמנו את ארבע פינות דף ה־A4 לפי הסדר: ימין־למטה, שמאל־למטה, שמאל־למעלה, ימין־למעלה.";
    drawA4();
  };
  a4Start.addEventListener("click", async () => {
    stopCamera();
    a4Canvas.hidden = a4Actions.hidden = true;
    a4Screen.hidden = false;
    a4Camera.hidden = false;
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (a4Screen.hidden) { stopCamera(); return; }
      a4Video.srcObject = cameraStream;
      a4Status.textContent = "כוונו את המצלמה כך שדף ה־A4 והשטח שאותו מודדים יופיעו בתמונה, ואז צלמו.";
    } catch (_) {
      a4Camera.hidden = true;
      a4Status.textContent = "אין גישה למצלמה. אפשר לבחור תמונה קיימת או לאשר הרשאת מצלמה בדפדפן.";
    }
  });
  a4Close.addEventListener("click", () => { stopCamera(); a4Screen.hidden = true; });
  a4Reset.addEventListener("click", resetA4);
  a4Photo.addEventListener("change", () => {
    const file = a4Photo.files[0]; if (!file) return;
    stopCamera();
    loadA4Image(URL.createObjectURL(file), file);
  });
  a4Capture.addEventListener("click", () => {
    if (!a4Video.videoWidth || a4Capture.disabled) return;
    a4Capture.disabled = true;
    const snapshot = document.createElement("canvas");
    snapshot.width = a4Video.videoWidth; snapshot.height = a4Video.videoHeight;
    snapshot.getContext("2d").drawImage(a4Video, 0, 0);
    snapshot.toBlob((blob) => {
      a4Capture.disabled = false;
      if (!blob || a4Screen.hidden) return;
      const file = new File([blob], `measurement-${Date.now()}.jpg`, { type: "image/jpeg" });
      stopCamera();
      loadA4Image(URL.createObjectURL(file), file);
    }, "image/jpeg", 0.92);
  });
  const scanSteps = ["תמונה כללית של כל השטח", "צילום מצד ימין של אזור העבודה", "צילום מהצד הנגדי כדי להבין עומק", "צילום מקרוב של הפרט החשוב או התקלה"];
  scanStart.addEventListener("click", async () => {
    stopScan();
    scanIndex = 0;
    scanScreen.hidden = false;
    scanCapture.disabled = false;
    scanStatus.textContent = "נצלם ארבע זוויות של הפרויקט.";
    scanPrompt.textContent = `צילום 1 מתוך 4: ${scanSteps[0]}`;
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (scanScreen.hidden) { stopScan(); return; }
      scanVideo.srcObject = scanStream;
    } catch (_) {
      stopScan();
      addMessage("לא ניתן לפתוח מצלמה לסריקה. אפשר לצרף תמונות רגילות מהטלפון.", "bot");
    }
  });
  scanClose.addEventListener("click", stopScan);
  scanCapture.addEventListener("click", () => {
    if (!scanVideo.videoWidth || scanCapture.disabled) return;
    scanCapture.disabled = true;
    const capturedIndex = scanIndex;
    const snapshot = document.createElement("canvas");
    snapshot.width = scanVideo.videoWidth; snapshot.height = scanVideo.videoHeight;
    snapshot.getContext("2d").drawImage(scanVideo, 0, 0);
    snapshot.toBlob((blob) => {
      scanCapture.disabled = false;
      if (!blob || scanScreen.hidden || capturedIndex !== scanIndex) return;
      if (!addMeasurementPhoto(new File([blob], `project-scan-${Date.now()}-${scanIndex + 1}.jpg`, { type: "image/jpeg" }), scanSteps[scanIndex])) { stopScan(); return; }
      scanIndex += 1;
      if (scanIndex === scanSteps.length) {
        stopScan();
        addMessage("השלמתי סריקה מודרכת של הפרויקט עם 4 תמונות", "customer");
      } else {
        scanStatus.textContent = `התמונה נשמרה. ממשיכים לצילום ${scanIndex + 1}.`;
        scanPrompt.textContent = `צילום ${scanIndex + 1} מתוך 4: ${scanSteps[scanIndex]}`;
      }
    }, "image/jpeg", 0.92);
  });
  a4Canvas.addEventListener("click", (event) => {
    if (!a4Image) return;
    const box = a4Canvas.getBoundingClientRect();
    const point = [(event.clientX - box.left) * (a4Canvas.width / box.width), (event.clientY - box.top) * (a4Canvas.height / box.height)];
    if (a4Points.length < 4) {
      a4Points.push(point);
      if (a4Points.length === 4) {
        a4Homography = makeHomography(a4Points);
        if (!a4Homography) { resetA4(); return; }
        a4Status.textContent = "עכשיו לחצו על נקודת ההתחלה ועל נקודת הסיום של מה שתרצו למדוד.";
      }
    } else if (measurePoints.length < 2) {
      measurePoints.push(point);
      if (measurePoints.length === 2) {
        const start = mapA4Point(measurePoints[0]); const end = mapA4Point(measurePoints[1]);
        const meters = Math.hypot(start[0] - end[0], start[1] - end[1]).toFixed(2);
        a4Status.textContent = `נמדדו ${meters} מטרים. לאיזו מידה לשמור?`;
        a4Actions.dataset.meters = meters; a4Actions.hidden = false;
      }
    }
    drawA4();
  });
  document.querySelectorAll("[data-a4-dimension]").forEach((button) => {
    button.addEventListener("click", () => {
      const meters = a4Actions.dataset.meters;
      if (!Number.isFinite(Number(meters)) || Number(meters) <= 0 || Number(meters) > 9999.99) return;
      setSize(button.dataset.a4Dimension, meters, "צילום A4");
      addMessage(`מדידה מצילום A4 נשמרה: ${button.dataset.a4Dimension === "width" ? "רוחב" : "אורך"} ${meters} מ׳`, "customer");
      a4Screen.hidden = true;
    });
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { stopCamera(); stopScan(); } });
  window.addEventListener("pagehide", () => { stopCamera(); stopScan(); });
  configure();
  go(step, true);
})();
