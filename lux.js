/* ═══════════════════════════════════════════════════════════════════
   lux.js — שכבת חוויה "רויאל" (Royal Night & Gold)
   קובץ עצמאי ותוספתי בלבד: אינו משנה לוגיקה קיימת ב-script.js.
   כל פיצ'ר עטוף try/catch — כשל בפיצ'ר אחד לא משפיע על האתר.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  document.documentElement.classList.add("lux-js");

  // תאריך מקומי YYYY-MM-DD (לא UTC: בין חצות ל-03:00 שעון ישראל toISOString מחזיר אתמול)
  function luxTodayIso() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  // "YYYY-MM-DD" → חצות מקומית (new Date("YYYY-MM-DD") = חצות UTC — יום קודם מערבית ל-UTC)
  function luxParseDate(v) {
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      var p = v.split("-");
      return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    return new Date(v);
  }

  function safe(name, fn) {
    try { fn(); } catch (e) { try { console.warn("[lux] " + name + ":", e); } catch (_) {} }
  }

  // גודל הכתב הנוכחי מהאחסון המשותף (moadim_prayer_font_size).
  // 10/2026: קוראי lux (סליחות / מסלולים / סדר לימוד) קראו את הערך פעם אחת בבניית
  // הקורא ושמרו אותו במשתנה — אם המשתמש שינה גודל בקורא אחר בזמן שהקורא הזה פתוח
  // ברקע, לחיצה על +/- כאן זינקה מהערך הישן (ולכן "הכתב קופץ ל-60 ואז גדל").
  // לכן קוראים את הערך העדכני לפני כל שינוי, והקפיצה תמיד 10% מהגודל שרואים.
  function luxFsNow(fallback) {
    var v = NaN;
    try { v = parseInt(localStorage.getItem("moadim_prayer_font_size"), 10); } catch (e) {}
    if (isNaN(v) || v < 60 || v > 200) v = fallback;
    if (isNaN(v) || v < 60 || v > 200) v = 100;
    return Math.round(v / 10) * 10;
  }

  /* ── 1. רקע הירו לפי שעת היום + נרות ערב שבת ─────────────────── */
  safe("timeOfDay", function () {
    var hero = document.getElementById("hero-section");
    if (!hero) return;
    function apply() {
      var h = new Date().getHours();
      hero.classList.remove("lux-t-dawn", "lux-t-day", "lux-t-dusk");
      if (h >= 5 && h < 8) hero.classList.add("lux-t-dawn");
      else if (h >= 8 && h < 16) hero.classList.add("lux-t-day");
      else if (h >= 16 && h < 19) hero.classList.add("lux-t-dusk");
      // ערב שבת — מהצהריים של יום שישי עד כניסת שבת
      var d = new Date();
      if (d.getDay() === 5 && d.getHours() >= 12) document.body.classList.add("lux-erev-shabbat");
      else document.body.classList.remove("lux-erev-shabbat");
    }
    apply();
    setInterval(apply, 10 * 60 * 1000);
  });

  /* ── 2. כוכב נופל מדי פעם בשמי ההירו ──────────────────────────── */
  safe("shootingStar", function () {
    var hero = document.getElementById("hero-section");
    if (!hero) return;
    // הכוכב פעיל גם בנייד (לבקשת המשתמש). מה שגרם להבהוב-מסך כל ~30ש' ב-PWA
    // היה ה-drop-shadow שלו (render-surface חדש מעל ההירו בכל הופעה) — הוסר
    // בנייד ב-style.css. בנוסף: יורים רק כשההירו באמת נראה על המסך — מחוץ
    // למסך ההופעה רק מציירת מאחורי התוכן שהמשתמש קורא.
    var heroOnScreen = true;
    try {
      new IntersectionObserver(function (entries) {
        // הרשומה האחרונה — batch יכול להכיל [יצא, חזר]
        heroOnScreen = entries[entries.length - 1].isIntersecting;
      }).observe(hero);
    } catch (e) {}
    // אלמנט קבוע אחד לכל חיי הדף — הוספה/הסרה של div בכל יריה בנתה מחדש את
    // עץ השכבות של ההירו (שמרכיב קנבס כוכבים + עיגולי blur) פעמיים בכל ~30ש',
    // מה שנראה בנייד כהבהוב של כל המסך. עכשיו רק מאתחלים את האנימציה מחדש.
    var star = null;
    function shoot() {
      if (!hero.classList.contains("gradient-bg")) return schedule();
      // שמיים חיים (sky.js): המטאורים מצוירים בשמיים עצמם — בלי כוכב נופל של ההירו
      if (document.documentElement.classList.contains("lux-sky")) return schedule();
      // מאחורי פופאפ/טאב מוסתר הכוכב רק מייצר repaint מתחת לשכבה — מדלגים
      if (document.hidden || document.documentElement.classList.contains("lux-modal-open")) return schedule();
      if (!heroOnScreen) return schedule();
      // reduced-motion: ה-CSS ממילא מבטל את האנימציה — אין טעם גם ב-DOM churn
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return schedule();
      // נייד/מסך-מגע (09/2026): הפס נמשח על קנבס הכוכבים עצמו (script.js,
      // __luxCanvasShoot) — בלי אלמנט DOM ובלי אנימציית compositor מעל ההירו.
      // גם גרסת ה-WAAPI על אלמנט קבוע נראתה בטלפונים כהבהוב/"רענון" של כל
      // המסך כל ~20-40 שניות (התלונה חזרה אחרי כל התיקונים הקודמים). הקנבס
      // ממילא מצויר בכל פריים, כך שהפס לא מוסיף שכבה, style או layout.
      // אין קנבס (למשל reduced-motion) ⇒ אין כוכב בנייד. אל תחזירו DOM לנייד.
      if (window.matchMedia("(max-width: 768px), (pointer: coarse)").matches) {
        try { if (typeof window.__luxCanvasShoot === "function") window.__luxCanvasShoot(); } catch (e) {}
        return schedule();
      }
      if (!star || !star.isConnected) {
        star = document.createElement("div");
        star.className = "lux-shooting-star";
        // אנימציית ה-CSS מבוטלת — היריות רצות דרך WAAPI (למטה), ישירות על
        // ה-compositor. האלמנט מעוגן ב-(0,0) והמיקום האקראי נכנס ל-keyframes
        // עצמם — יריה לא כותבת אף style ולא מפעילה layout/paint מחוץ לשכבת הכוכב
        star.style.animation = "none";
        star.style.top = "0";
        star.style.right = "0";
        hero.appendChild(star); // הוספה חד-פעמית לכל חיי הדף
      }
      try {
        var hr = hero.getBoundingClientRect();
        var offY = Math.round(hr.height * (5 + Math.random() * 35) / 100);
        var offX = -Math.round(hr.width * (Math.random() * 40) / 100); // שמאלה מהקצה הימני
        var base = "translate(" + offX + "px," + offY + "px) rotate(200deg)";
        star.animate([
          { opacity: 0, transform: base + " translateX(0)" },
          { opacity: 1, offset: 0.12 },
          { opacity: 0, transform: base + " translateX(340px)" }
        ], { duration: 1300, easing: "ease-out" });
      } catch (e) {}
      schedule();
    }
    function schedule() { setTimeout(shoot, 18000 + Math.random() * 26000); }
    setTimeout(shoot, 6000 + Math.random() * 8000);
  });

  /* ── 3. ירח חי — פאזת הירח האמיתית; בלחיצה: פופאפ מצב הירח ואז ברכת הלבנה ── */
  safe("moonPhase", function () {
    var hero = document.getElementById("hero-section");
    if (!hero) return;
    var SYNODIC = 29.53058867;
    var REF_MOLAD = Date.UTC(2000, 0, 6, 18, 14); // מולד ידוע
    var faces = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
    function moonNow() {
      var age = ((Date.now() - REF_MOLAD) / 86400000) % SYNODIC;
      if (age < 0) age += SYNODIC;
      var idx = Math.round(age / (SYNODIC / 8)) % 8;
      return { age: age, idx: idx, day: Math.floor(age) + 1, pct: Math.round((age / SYNODIC) * 100) };
    }
    var m0 = moonNow();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "lux-moon";
    btn.setAttribute("aria-label", "מצב הירח וברכת הלבנה");
    btn.title = "יום " + m0.day + " למולד · לחץ למצב הירח ולברכת הלבנה";
    btn.textContent = faces[m0.idx];
    function goLevana() {
      if (typeof window.openPrayer === "function")
        window.openPrayer("kiddush-levana", "ברכת לבנה", "Kiddush Levana");
    }
    // (09/2026) הפופאפ רשום בהיסטוריה כמו כל חלון: "חזור" בטלפון סוגר אותו. עד עכשיו הוא לא
    // נרשם — ו"חזור" יצא מהאפליקציה כולה. כל סגירה עוברת דרך ההיסטוריה (_popupHistoryClose ⇒
    // history.back ⇒ popstate ⇒ closeMoonPop), ומעבר לברכת הלבנה נפתח רק *אחרי* שהרשומה של
    // הפופאפ ירדה — אחרת נשארת רשומה יתומה שחזור נוסף היה נוחת עליה
    var moonGoAfterClose = false;
    function closeMoonPop() {
      var p = document.getElementById("lux-moon-pop");
      if (p) { clearTimeout(p.__luxMoonT); p.remove(); }
      if (moonGoAfterClose) { moonGoAfterClose = false; setTimeout(goLevana, 0); }
    }
    function requestMoonClose(thenGo) {
      moonGoAfterClose = !!thenGo;
      if (typeof window._popupHistoryClose === "function") window._popupHistoryClose("lux-moon-pop");
      else closeMoonPop();
    }
    btn.addEventListener("click", function () {
      var old = document.getElementById("lux-moon-pop");
      if (old) { requestMoonClose(false); return; }
      var m = moonNow();
      // יום למולד ומצב ברכת הלבנה — לפי המולד המסורתי (script.js), כמו כרטיס הדשבורד
      var mDay = (typeof window._levanaMoladDay === "function" && window._levanaMoladDay()) || m.day;
      var lvTxt = typeof window._levanaSummaryText === "function" ? window._levanaSummaryText() : "";
      var pop = document.createElement("div");
      pop.id = "lux-moon-pop";
      pop.innerHTML =
        '<div class="lux-moon-pop-in">' +
          '<span class="lux-moon-pop-face">' + faces[m.idx] + "</span>" +
          "<h3>מראה הירח כעת בשמים</h3>" +
          '<p class="lux-moon-pop-day">🌙 יום <b>' + mDay + "</b> למולד הלבנה</p>" +
          (lvTxt ? '<p class="lux-moon-pop-lv"></p>' : "") +
          '<div class="lux-moon-pop-track"><div class="lux-moon-pop-fill"></div></div>' +
          '<p class="lux-moon-pop-note">עוברים לברכת הלבנה בעוד רגע...</p>' +
          '<div class="lux-moon-pop-btns">' +
            '<button type="button" class="lux-moon-pop-go">🌙 לברכת הלבנה עכשיו</button>' +
            '<button type="button" class="lux-moon-pop-x" aria-label="סגירה">✕</button>' +
          "</div>" +
        "</div>";
      if (lvTxt) pop.querySelector(".lux-moon-pop-lv").textContent = lvTxt;
      document.body.appendChild(pop);
      moonGoAfterClose = false;
      if (window._popupHideHandlers) window._popupHideHandlers["lux-moon-pop"] = closeMoonPop;
      if (typeof window.pushModalState === "function") window.pushModalState("lux-moon-pop");
      pop.__luxMoonT = setTimeout(function () { requestMoonClose(true); }, 4600);
      pop.querySelector(".lux-moon-pop-go").addEventListener("click", function () { requestMoonClose(true); });
      pop.querySelector(".lux-moon-pop-x").addEventListener("click", function () { requestMoonClose(false); });
      pop.addEventListener("click", function (e) { if (e.target === pop) requestMoonClose(false); });
    });
    hero.appendChild(btn);
  });

  /* ── 4. גלילה חושפת לכרטיסי אירועים ───────────────────────────── */
  safe("scrollReveal", function () {
    var grid = document.getElementById("resultsGrid");
    if (!grid || !("IntersectionObserver" in window)) {
      document.documentElement.classList.remove("lux-js");
      return;
    }
    // WeakSet ולא class — הרינדור בונה את הכרטיסים מחדש (innerHTML),
    // ומחלקה הייתה "שורדת" את השכפול בזמן שה-observer מאבד את האלמנט.
    var seen = new WeakSet();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var el = en.target;
          el.style.transitionDelay = (el._luxIdx % 5) * 40 + "ms";
          el.classList.add("lux-in");
          io.unobserve(el);
          setTimeout(function () { el.style.transitionDelay = ""; }, 900);
        }
      });
    // 09/2026: חשיפה רגע *לפני* שהכרטיס נכנס למסך (שוליים חיוביים) — בגלילה רגילה
    // הכרטיס כבר שם כשמגיעים אליו, במקום שטח ריק שמתמלא מול העיניים (הורגש כריצוד)
    }, { rootMargin: "0px 0px 35% 0px", threshold: 0.01 });
    var pending = null;
    function watch() {
      pending = null;
      var cards = grid.querySelectorAll(".event-card");
      var i = 0;
      var fresh = [];
      cards.forEach(function (c) {
        if (seen.has(c)) return;
        seen.add(c);
        c._luxIdx = i++;
        fresh.push(c);
      });
      if (!fresh.length) return;
      // קודם קוראים את כל המידות ורק אז כותבים מחלקות — כתיבה+קריאה לסירוגין
      // לכל כרטיס כפתה חישוב פריסה מחדש ~145 פעמים אחרי כל render()
      var limit = window.innerHeight * 0.92;
      var tops = fresh.map(function (c) { return c.getBoundingClientRect().top; });
      fresh.forEach(function (c, k) {
        c.classList.remove("lux-in");
        // כרטיס שכבר על המסך — לחשוף מיד
        if (tops[k] < limit) c.classList.add("lux-in");
        else io.observe(c);
      });
    }
    watch();
    // debounce קצר — render() משרשר innerHTML += פר-כרטיס ומייצר עשרות מוטציות
    new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(watch, 80);
    }).observe(grid, { childList: true });
    // רשת ביטחון: חשיפה מבוססת גלילה גם אם ה-observer לא יורה
    var scrollTick = false;
    window.addEventListener("scroll", function () {
      if (scrollTick) return;
      scrollTick = true;
      setTimeout(function () {
        scrollTick = false;
        // אירוע הגלילה שנורה כשפופאפ נועל את הרקע (scrollY קורס ל-0) — לא סורקים מאחורי שכבה
        if (document.body.style.position === "fixed") return;
        grid.querySelectorAll(".event-card:not(.lux-in)").forEach(function (c) {
          if (c.getBoundingClientRect().top < window.innerHeight * 0.95)
            c.classList.add("lux-in");
        });
      }, 120);
    }, { passive: true });
    // רשת ביטחון אחרונה: סריקה מחזורית — שום כרטיס (והכפתורים שבו) לא
    // נשאר שקוף אחרי גלילה מעלה/מטה, גם אם אף אחד מהמנגנונים לא ירה.
    setInterval(function () {
      // הטאב ברקע — אין מה לסרוק; פופאפ פתוח (הגוף נעול בגלילה) — הכרטיסים
      // מוסתרים מאחוריו, וסריקות getBoundingClientRect/getComputedStyle כל
      // שנייה רק גורמות לריצוד בנייד. הסריקה מתחדשת מיד עם סגירת הפופאפ.
      if (document.hidden || document.documentElement.classList.contains("lux-modal-open")) return;
      grid.querySelectorAll(".event-card:not(.lux-in)").forEach(function (c) {
        var r = c.getBoundingClientRect();
        // כל כרטיס שנמצא בתחום המסך או מעליו — נחשף מיד
        if (r.top < window.innerHeight * 1.05) c.classList.add("lux-in");
      });
      // מעבר ה-opacity של .lux-in קופא כשהדפדפן משהה את ציר האנימציות
      // (רקע/מסך כבוי/הקפאת PWA) — כרטיס שנשאר שקוף שני מחזורים רצופים
      // מקבל חשיפה כפויה בלי מעבר, כדי שלא "ייעלם" עד רענון.
      // כרטיס שכבר אושר כגלוי (_luxOK) לא נבדק שוב — בדיקת getComputedStyle
      // על עשרות כרטיסים בכל שנייה גורמת לריצודים בנייד.
      grid.querySelectorAll(".event-card.lux-in").forEach(function (c) {
        if (c._luxForced || c._luxOK) return;
        if (parseFloat(getComputedStyle(c).opacity) < 0.9) {
          c._luxLowTicks = (c._luxLowTicks || 0) + 1;
          if (c._luxLowTicks >= 2) {
            c.style.opacity = "1";
            c.style.transform = "none";
            c.style.transition = "none";
            try {
              c.getAnimations().forEach(function (a) {
                try { a.finish(); } catch (e1) { try { a.cancel(); } catch (e2) {} }
              });
            } catch (e) {}
            c._luxForced = true;
          }
        } else {
          c._luxOK = true;
        }
      });
      // גם אלמנטי הבית (לוח היומי, זמנים, כפתורי התפילות, האייקונים) —
      // אותה הקפאת-מעבר, אותו תיקון: חשיפה כפויה אם נשארו שקופים.
      try { if (typeof window._forceRevealHeroEls === "function") window._forceRevealHeroEls(); } catch (e) {}
    }, 1000);
  });

  /* ── 5. גל אור (ripple) + רטט עדין במובייל ────────────────────── */
  safe("ripple", function () {
    var SEL = ".prayer-btn, .chip, .nav-action-btn, .nav-donate-btn, #lux-bottom-nav button, .zman-card";
    document.addEventListener("click", function (e) {
      var host = e.target.closest && e.target.closest(SEL);
      if (!host) return;
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
      // הלחיצה פתחה חלון והכפתור נשאר מאחוריו — הגל ממילא מוסתר, ומדידת המיקום כאן (אחרי
      // שהחלון נבנה והגלילה ננעלה) כופה פריסה של כל הדף באמצע הפתיחה: 71ms במעבד טלפון
      // בפתיחת "ספרים נוספים" (נמדד 09/2026). בתוך חלון פתוח — הגל כרגיל
      if (document.documentElement.classList.contains("lux-modal-open")) {
        var top = host;
        while (top.parentElement && top.parentElement !== document.body) top = top.parentElement;
        if (!top.matches('[id$="-modal"], .lux-sheet-overlay, [id$="-reader"], #lux-nav-editor, #lux-search-panel')) return;
      }
      var rect = host.getBoundingClientRect();
      var r = document.createElement("span");
      r.className = "lux-ripple";
      var size = Math.max(rect.width, rect.height) * 2.2;
      r.style.width = r.style.height = size + "px";
      r.style.left = (e.clientX - rect.left - size / 2) + "px";
      r.style.top = (e.clientY - rect.top - size / 2) + "px";
      host.appendChild(r);
      setTimeout(function () { r.remove(); }, 650);
    }, { passive: true });
  });

  /* ── 5ב. תחושת אפליקציה (20/10/2026) — רק באפליקציה (html.jc-app), האתר בדפדפן לא משתנה:
     לחיצה ארוכה על קישור/תמונה/כפתור לא פותחת את תפריט כרום ("פתח בכרטיסייה חדשה / שמור תמונה"),
     ומתגי ההגדרות מקבלים את אותו רטט קצר כמו שאר הכפתורים (5). שדות קלט וטקסט מסומן — כרגיל. */
  safe("appFeel", function () {
    var inApp = function () { return document.documentElement.classList.contains("jc-app"); };
    document.addEventListener("contextmenu", function (e) {
      if (!inApp()) return;
      var t = e.target;
      if (!t || !t.closest || t.closest('input, textarea, [contenteditable="true"]')) return;
      try { if (String(window.getSelection() || "").trim()) return; } catch (_) {}
      if (t.closest("a, img, button, [role='button'], [onclick]")) e.preventDefault();
    }, true);
    document.addEventListener("click", function (e) {
      if (!inApp() || !navigator.vibrate) return;
      var t = e.target;
      if (t && t.closest && t.closest('#settings-modal button, #settings-modal [role="switch"], #settings-modal input[type="checkbox"]')) {
        try { navigator.vibrate(8); } catch (_) {}
      }
    }, { passive: true });
  });

  /* ── 5ג. העתקת טקסט בשלוש הקשות (25/10/2026, בקשת המשתמש) ──
     כל האתר חסום לסימון (style.css: user-select:none — שלא תיפתח בחירה בלחיצה ארוכה). שלוש הקשות/לחיצות
     מהירות בתוך אזור קריאה (ספר/תפילה) מפעילות העתקה — html.lux-copy, ואז לחיצה ארוכה (טלפון) או גרירה
     (מחשב) מסמנת טקסט כרגיל; עוד שלוש — מבטלות. בטלפון ובמחשב כאחד, כבוי כברירת מחדל, ולא נשמר בכלל:
     כל יציאה וכניסה מחדש (גם רענון) מבטלת. */
  safe("copyMode", function () {
    var AREAS = "#sefaria-modal-content, #chok-israel-modal-content, #sn-reader-content, #psalm-text-area, " +
      "#bih-content-area, #shir-scroll-area, #lux-sel-area, #lux-tr-area, #prayer-modal-body, #lux-pl-area, " +
      "#motzei-tab-content, #hilulot-modal, #moad-torah-modal, #omer-modal-text";
    var de = document.documentElement;
    var taps = [];
    document.addEventListener("pointerup", function (e) {
      if (e.pointerType === "mouse" ? e.button !== 0 : e.pointerType !== "touch") return;
      var t = e.target;
      if (!t || !t.closest || !t.closest(AREAS)) { taps = []; return; }
      if (t.closest("a, button, input, textarea, select, [role='button'], [onclick]")) { taps = []; return; }
      var now = Date.now(), last = taps[taps.length - 1];
      if (last && (now - last.t > 450 || Math.abs(e.clientX - last.x) > 40 || Math.abs(e.clientY - last.y) > 40)) taps = [];
      taps.push({ t: now, x: e.clientX, y: e.clientY });
      if (taps.length < 3) return;
      taps = [];
      var on = !de.classList.contains("lux-copy");
      de.classList.toggle("lux-copy", on);
      if (!on) { try { window.getSelection().removeAllRanges(); } catch (_) {} }
      try { if (navigator.vibrate) navigator.vibrate(on ? [10, 40, 10] : 10); } catch (_) {}
      if (on && typeof window._btnToastVal === "function") window._btnToastVal(e.pointerType === "mouse"
        ? "📋 העתקה הופעלה — גררו את העכבר על הטקסט כדי לסמן"
        : "📋 העתקה הופעלה — לחיצה ארוכה על הטקסט מסמנת אותו");
      else if (!on && typeof window._btnToastOff === "function") window._btnToastOff("📋 העתקה");
    }, { passive: true, capture: true });
  });

  /* ── 6. קונפטי זהב — פתיחת ספירת העומר ולחיצת "ברכתי" בלבנה ───── */
  function luxConfetti() {
    try {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var wrap = document.createElement("div");
      wrap.className = "lux-confetti";
      var colors = ["#f2d98a", "#e0b74f", "#fdf3d0", "#c9993a", "#ffffff"];
      for (var i = 0; i < 26; i++) {
        var p = document.createElement("span");
        p.style.left = (8 + Math.random() * 84) + "%";
        p.style.background = colors[i % colors.length];
        p.style.animationDelay = (Math.random() * 0.35) + "s";
        p.style.animationDuration = (1 + Math.random() * 0.9) + "s";
        p.style.setProperty("--lx", (Math.random() * 120 - 60) + "px");
        p.style.setProperty("--lr", (Math.random() * 540 - 270) + "deg");
        if (i % 3 === 0) p.style.borderRadius = "50%";
        wrap.appendChild(p);
      }
      document.body.appendChild(wrap);
      setTimeout(function () { wrap.remove(); }, 2600);
    } catch (e) {}
  }
  safe("celebrations", function () {
    if (typeof window.openOmerModal === "function") {
      var orig = window.openOmerModal;
      window.openOmerModal = function () {
        var out = orig.apply(this, arguments);
        // הקונפטי רק אחרי שמעבר הפתיחה (300ms) הסתיים — ביחד הם גרמו לריצוד פתיחה בנייד
        setTimeout(luxConfetti, 420);
        return out;
      };
    }
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".levana-blessed-btn")) luxConfetti();
    }, { passive: true });
  });

  /* ── 7. פס התקדמות קריאה בקוראי הספרים ── */
  var READER_IDS = [
    "sefaria-modal", "chok-israel-modal", "tehillim-modal", "sn-modal",
    "ben-ish-hai-modal", "shir-hashirim-modal",
    // כל שאר הקוראים והתפילות — פס ההתקדמות מופיע בכולם
    "prayer-modal", "omer-modal", "motzei-shabbat-modal",
    "moad-torah-modal", "hilulot-modal", "lux-selichot-reader", "lux-track-reader"
  ];

  // ── זמן סיום משוער בגלילה אוטומטית — "לשונית" זהב קטנה שתלויה מפס ההתקדמות ──
  // הפס עצמו לא גדל (5px / 7px בנייד); הלשונית יורדת ממנו רק בזמן גלילה אוטומטית
  // ומראה ספירה לאחור עד סוף הגליל לפי המהירות הנוכחית (_AUTO_SCROLL_SPEEDS, px/s).
  // מתעדכנת בכל אירוע גלילה של הגליל, ומיד בהתחלה/עצירה/שינוי מהירות (autoscroll-change).
  function etaFmt(sec) {
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function etaUpdate(modal) {
    var eta = modal._luxEta;
    if (!eta) return;
    var st = window._autoScrollState, sp = window._AUTO_SCROLL_SPEEDS;
    var tg = st && st.rafId ? st.target : null;
    if (!tg || !modal.contains(tg) || !tg.isConnected) {
      if (eta._on) { eta._on = false; eta.classList.remove("on"); }
      return;
    }
    var rem = Math.max(0, tg.scrollHeight - tg.clientHeight - tg.scrollTop);
    // כל מהירות — גם ערך מהסלייד (למשל 1.2x) שאין לו מפתח ב-_AUTO_SCROLL_SPEEDS
    var pps = (window._autoScrollPxPerSec && window._autoScrollPxPerSec(st.speed)) || (sp && sp[st.speed]) || 17;
    var txt = etaFmt(Math.ceil(rem / pps));
    if (eta._t !== txt) { eta._t = txt; eta.lastChild.textContent = txt; }
    if (!eta._on) { eta._on = true; eta.classList.add("on"); }
  }
  document.addEventListener("autoscroll-change", function () {
    READER_IDS.forEach(function (id) {
      var m = document.getElementById(id);
      if (m && m._luxEta) etaUpdate(m);
    });
  });

  function enhanceReader(modal) {
    if (!modal || modal._luxDone) return;
    modal._luxDone = true;
    // פס התקדמות
    var bar = document.createElement("div");
    bar.className = "lux-progress";
    bar.innerHTML = "<div class='lux-progress-fill'></div>" +
      "<span class='lux-progress-eta' aria-hidden='true'><i>⏳</i><b></b></span>";
    modal.appendChild(bar);
    var fill = bar.firstChild, lastPct = -1, lastEta = 0;
    modal._luxEta = bar.lastChild;
    // רץ בכל פריים של גלילה (גם אוטומטית) — חסכוני: קודם כל הקריאות, ורק אחריהן כתיבה;
    // רוחב הפס נכתב רק כשהשתנה בעשירית אחוז לפחות (בספר ארוך פיקסל גלילה ≈ 0.006 פיקסל
    // של פס — כתיבה בכל פריים חייבה פריסה וציור מחדש סתם), וזמן הסיום מתעדכן עד 4 פעמים
    // בשנייה (התצוגה בשניות שלמות). בלי זה — כ-3.5ms לפריים במעבד מואט, פריימים נופלים = רעד
    modal.addEventListener("scroll", function (e) {
      var t = e.target;
      if (!t || !t.scrollHeight) return;
      // גם כשהמודאל עצמו הוא הגליל (הילולות/דברי תורה) — מודדים אותו
      if (t === modal && modal.scrollHeight <= modal.clientHeight + 4) return;
      var max = t.scrollHeight - t.clientHeight;
      if (max < 40) return;
      var pct = Math.min(100, (t.scrollTop / max) * 100);
      var now = Date.now(), etaOn = modal._luxEta._on || (window._autoScrollState && window._autoScrollState.rafId);
      if (etaOn && now - lastEta > 250) { lastEta = now; etaUpdate(modal); }
      // ריפוי-עצמי: אם תוכן המודאל צויר מחדש (innerHTML) והפס נמחק — מחזירים אותו
      if (!modal.contains(bar)) { modal.appendChild(bar); fill = bar.firstChild; lastPct = -1; }
      if (Math.abs(pct - lastPct) >= 0.1 || ((pct >= 99.95 || pct <= 0.05) && lastPct !== pct)) { lastPct = pct; fill.style.width = pct + "%"; }
    }, true);
    // סרגל הגופן מקבל קלאס אחיד — משמש לגלישת שורות במובייל ולחישובי גובה
    var label = modal.querySelector(".font-btn-group") ||
                modal.querySelector(".font-size-label") ||
                modal.querySelector("#sn-fs-label") ||
                modal.querySelector("#bih-font-label");
    var hostBar = label ? label.parentElement : modal.querySelector(".lux-sel-foot");
    if (hostBar) hostBar.classList.add("lux-font-bar");
  }

  safe("readers", function () {
    // ניקוי מפתחות של מצבי לימוד/לילה שהוסרו מהאתר
    try {
      localStorage.removeItem("lux_reader_study");
      localStorage.removeItem("lux_reader_night");
    } catch (_) {}
    READER_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) enhanceReader(el);
    });
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 && READER_IDS.indexOf(n.id) !== -1) enhanceReader(n);
        });
      });
    }).observe(document.body, { childList: true });
  });

  /* ── 7ב. מרקר אוניברסלי — סימון שורה בכל הספרים והתפילות ───────── */
  safe("universalMarker", function () {
    var KEY = "lux_marks_v1";
    var ON_KEY = "lux_marker_on";
    // כבוי כברירת מחדל — מופעל רק אם המשתמש הדליק במפורש בהגדרות
    function enabled() { try { return localStorage.getItem(ON_KEY) === "1"; } catch (e) { return false; } }
    // מטמון בזיכרון — JSON.parse כל 1.2 שניות בלולאת השחזור מיותר ומרצד בנייד
    var _marksCache = null;
    function loadAll() {
      if (_marksCache === null) _marksCache = jget(KEY, {});
      return _marksCache;
    }
    function saveAll(m) { _marksCache = m; jset(KEY, m); }
    // מזהה יציב לפסקה — תחילת הטקסט המנורמל (שורד רינדור מחדש של המודאל).
    // טקסט הבלוק בלבד, בלי פירושים משובצים (.chok-cm-blk בדף היומי) — כך הדלקה/כיבוי
    // של רש"י ותוספות לא משנים את המזהה ולא את מיקום התו השמור
    function sig(el) {
      var t = textNodes(el).map(function (n) { return n.data; }).join("").replace(/\s+/g, " ").trim();
      if (t.length < 8) return null;
      return t.slice(0, 90);
    }
    // כל אזורי הקריאה באתר שבהם המרקר פעיל
    var AREAS = [
      "#sefaria-modal-content", "#chok-israel-modal-content", "#sn-reader-content",
      "#psalm-text-area", "#bih-content-area", "#shir-scroll-area",
      "#lux-sel-area", "#lux-tr-area", "#prayer-modal-body", "#lux-pl-area",
      "#prayer-modal .modal-body", "#motzei-tab-content",
      // 10/2026: גם דברי התורה בהילולות, דבר התורה למועד וחלון ספירת העומר
      "#hilulot-modal", "#moad-torah-modal", "#omer-modal-text"
    ];
    // [id^='bih-h-'] — הלכות הבן איש חי מרונדרות כ-div ולא כפסקאות;
    // .daf-line — קטעי הדף היומי (span בתצוגת בלוק)
    // .lux-mblock — בלוק טקסט בלי פסקאות (חוק לישראל: div ו-<br> מגיליון ספריא)
    var BLOCK_SEL = "p, .lux-sel-para, .shmikra-verse, li, .lux-mline, [id^='bih-h-'], .daf-line, .lux-mblock, .ush-p, .ush-note, .shk-r";
    // בלוק "חופשי" (10/2026): ספרים מוטמעים רבים בנויים מ-div / span עם display:block בסגנון inline, בלי
    // פסקאות (סדר מוצ"ש, סגולות ותפילות, ציוני הצדיקים, הפרשת חלה...) — שם המרקר לא עבד בכלל. בלוק כזה =
    // div או span/small עם display:block שיש לו טקסט ישיר (לא רק עוטף). אותו תנאי בלחיצה ובשחזור (fb בסימון)
    var FB_SEL = "div, span[style*='display'], small[style*='display']";
    function fbOk(el) {
      if (!el || el.nodeType !== 1) return false;
      var tg = el.tagName;
      if (tg !== "DIV" && !((tg === "SPAN" || tg === "SMALL") && /display\s*:\s*block/.test(el.getAttribute("style") || ""))) return false;
      for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.data.trim().length >= 8) return true;
      return false;
    }
    function fbBlock(t, host) {
      for (var el = t; el && el !== host; el = el.parentElement) {
        if (fbOk(el)) return el;
      }
      return null;
    }
    // תפילות מ-PRAYER_DB מוצגות כטקסט עם <br> בלי פסקאות —
    // עוטפים כל שורה ב-span כדי שאפשר יהיה לסמן אותה
    function wrapLines(host) {
      if (!host || host.getAttribute("data-lux-mwrapped")) return;
      if (host.querySelector("p, .lux-mline")) { host.setAttribute("data-lux-mwrapped", "1"); return; }
      if (!host.querySelector("br")) return;
      host.setAttribute("data-lux-mwrapped", "1");
      var kids = Array.prototype.slice.call(host.childNodes);
      var frag = document.createDocumentFragment();
      var cur = document.createElement("span");
      cur.className = "lux-mline";
      function flush() {
        if (cur.childNodes.length) frag.appendChild(cur);
        cur = document.createElement("span");
        cur.className = "lux-mline";
      }
      kids.forEach(function (n) {
        if (n.nodeType === 1 && n.tagName === "BR") { flush(); frag.appendChild(n); }
        else if (n.nodeType === 3 || (n.nodeType === 1 && ["STRONG", "B", "SPAN", "EM", "I"].indexOf(n.tagName) !== -1)) { cur.appendChild(n); }
        else { flush(); frag.appendChild(n); }
      });
      flush();
      host.innerHTML = "";
      host.appendChild(frag);
    }
    function areaOf(el) {
      for (var i = 0; i < AREAS.length; i++) {
        var host = el.closest(AREAS[i]);
        if (host) return { host: host, key: AREAS[i] };
      }
      return null;
    }
    /* ── סימון שורה ויזואלית מדויקת ────────────────────────────────────
       נשמר מזהה הפסקה (sig) + אינדקס התו שנלחץ; בכל תצוגה (נייד/מחשב,
       כל גודל כתב) מחשבים מחדש איזו שורת-טקסט מכילה את התו הזה ומדגישים
       רק אותה (CSS Custom Highlight API). בדפדפן ישן — נופלים לסימון הפסקה. */
    var HL_OK = !!(window.CSS && CSS.highlights && typeof Highlight === "function");
    var _hl = HL_OK ? new Highlight() : null;
    if (HL_OK) { try { CSS.highlights.set("lux-mark", _hl); } catch (e) { HL_OK = false; } }
    var _lineState = {}; // areaKey → { block, off, w, fs, range }
    // צמתי הטקסט של הבלוק — בלי תת-עץ של פירוש משובץ (שורה מודגשת לא "נשפכת" לתוך בלוק הפירוש)
    var CM_FILTER = { acceptNode: function (n) {
      if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
      // גם בלי אייקון הסימנייה שמעל כל פסוק (.sn-vbm) — כדי שהיסטי הסימון השמורים לא יזוזו
      // וגם בלי פירוש צמוד-פסוק בקורא הספרים (.sn-cm-note — רש"י, ברטנורא): הדלקת מפרש לא מזיזה את הסימון
      return n.classList && (n.classList.contains("chok-cm-blk") || n.classList.contains("sn-cm-note") || n.classList.contains("sn-vbm")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
    } };
    function textNodes(block) {
      var out = [], w = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, CM_FILTER);
      var n; while ((n = w.nextNode())) out.push(n);
      return out;
    }
    function posAt(nodes, off) {
      var acc = 0;
      for (var i = 0; i < nodes.length; i++) {
        var len = nodes[i].data.length;
        if (off <= acc + len) return { node: nodes[i], offset: Math.max(0, off - acc) };
        acc += len;
      }
      var last = nodes[nodes.length - 1];
      return last ? { node: last, offset: last.data.length } : null;
    }
    // התו off בצומת שלו (קפדני: האינדקס שבגבול בין צמתים שייך לצומת הבא, לא "סוף הקודם") —
    // כך סוף שורה שנגמרת לפני בלוק פירוש משובץ לא גולש אל תוך הבלוק ואל הצומת שאחריו
    function charPos(nodes, off) {
      var acc = 0;
      for (var i = 0; i < nodes.length; i++) {
        var len = nodes[i].data.length;
        if (off < acc + len) return { node: nodes[i], offset: Math.max(0, off - acc) };
        acc += len;
      }
      var last = nodes[nodes.length - 1];
      return last ? { node: last, offset: last.data.length } : null;
    }
    function topAt(nodes, off) {
      var p = charPos(nodes, off); if (!p) return null;
      var r = document.createRange(); r.setStart(p.node, p.offset); r.setEnd(p.node, p.offset);
      var rects = r.getClientRects(); var rc = rects.length ? rects[0] : r.getBoundingClientRect();
      return rc && (rc.height || rc.top) ? rc : null;
    }
    // גבולות השורה (במונחי אינדקס תו בפסקה) שמכילה את התו off
    function lineBounds(block, off) {
      var nodes = textNodes(block); if (!nodes.length) return null;
      var total = 0; nodes.forEach(function (n) { total += n.data.length; });
      if (!total) return null;
      off = Math.max(0, Math.min(total - 1, off));
      var rc = topAt(nodes, off); if (!rc) return null;
      var y = rc.top, tol = Math.max(2, rc.height * 0.5);
      function above(i) { var r = topAt(nodes, i); return r ? r.top < y - tol : false; }
      function below(i) { var r = topAt(nodes, i); return r ? r.top > y + tol : false; }
      // התחלה: האינדקס הקטן ביותר שאינו "מעל" השורה (גובהי השורות עולים עם הטקסט)
      var lo = 0, hi = off;
      while (lo < hi) { var m = (lo + hi) >> 1; if (above(m)) lo = m + 1; else hi = m; }
      var start = lo;
      lo = off; hi = total;
      while (lo < hi) { var m2 = (lo + hi) >> 1; if (below(m2)) hi = m2; else lo = m2 + 1; }
      var end = lo;
      if (end <= start) return null;
      // סוף הטווח — מיד אחרי התו האחרון של השורה, בצומת שלו
      var a = charPos(nodes, start), b = charPos(nodes, end - 1);
      if (!a || !b) return null;
      var range = document.createRange(); range.setStart(a.node, a.offset); range.setEnd(b.node, Math.min(b.node.data.length, b.offset + 1));
      return { start: start, end: end, range: range, y: y };
    }
    // אינדקס התו שנלחץ בתוך הפסקה
    function offsetFromPoint(block, x, y) {
      var node = null, offset = 0;
      try {
        if (document.caretPositionFromPoint) { var cp = document.caretPositionFromPoint(x, y); if (cp) { node = cp.offsetNode; offset = cp.offset; } }
        else if (document.caretRangeFromPoint) { var cr = document.caretRangeFromPoint(x, y); if (cr) { node = cr.startContainer; offset = cr.startOffset; } }
      } catch (e) {}
      var nodes = textNodes(block);
      if (node && node.nodeType === 3 && block.contains(node)) {
        var acc = 0;
        for (var i = 0; i < nodes.length; i++) { if (nodes[i] === node) return acc + offset; acc += nodes[i].data.length; }
      }
      // נפילה: התו הראשון בשורה שמכילה את גובה הלחיצה
      var total = 0; nodes.forEach(function (n) { total += n.data.length; });
      var lo = 0, hi = Math.max(0, total - 1);
      while (lo < hi) { var m = (lo + hi + 1) >> 1; var r = topAt(nodes, m); if (r && r.top <= y) lo = m; else hi = m - 1; }
      return lo;
    }
    function clearArea(key) {
      var st = _lineState[key];
      if (st && st.range && _hl) { try { _hl.delete(st.range); } catch (e) {} }
      delete _lineState[key];
      var host = document.querySelector(key);
      if (host) host.querySelectorAll(".lux-mark-hl").forEach(function (x) { x.classList.remove("lux-mark-hl"); });
    }
    function paintLine(key, block, off) {
      clearArea(key);
      if (!HL_OK) { block.classList.add("lux-mark-hl"); _lineState[key] = { block: block, off: off }; return true; }
      var lb = lineBounds(block, off);
      if (!lb) { block.classList.add("lux-mark-hl"); _lineState[key] = { block: block, off: off }; return true; }
      try { _hl.add(lb.range); } catch (e) { block.classList.add("lux-mark-hl"); }
      _lineState[key] = { block: block, off: off, w: block.clientWidth, fs: getComputedStyle(block).fontSize, range: lb.range, start: lb.start, end: lb.end };
      return true;
    }
    document.addEventListener("click", function (e) {
      if (!enabled()) return;
      if (!e.target.closest) return;
      // לא מסמנים בלחיצה על כפתורים/קישורים/פירושים מוטמעים (גם שולי בלוק הפירוש עצמו)
      if (e.target.closest("button, a, input, select, textarea, label, [onclick], [class*='chok-rashi'], .chok-cm-blk, .sn-cm-note")) return;
      var block = e.target.closest(BLOCK_SEL), fb = false;
      if (!block) {
        var ar0 = areaOf(e.target);
        block = ar0 ? fbBlock(e.target, ar0.host) : null;
        fb = !!block;
      }
      if (!block) return;
      var ar = areaOf(block);
      if (!ar) return;
      var s = sig(block);
      if (!s) return;
      var marks = loadAll();
      var off = offsetFromPoint(block, e.clientX, e.clientY);
      var cur = _lineState[ar.key];
      var sameLine = !!(cur && cur.block === block && (
        (typeof cur.start === "number") ? (off >= cur.start && off < cur.end) : true));
      if (sameLine || (!HL_OK && block.classList.contains("lux-mark-hl"))) {
        clearArea(ar.key);
        delete marks[ar.key];
        saveAll(marks);
        // בלי טוסט — הודעה בכל נגיעה במסך מבלבלת (הסימון עצמו הוא המשוב)
        return;
      }
      marks[ar.key] = fb ? { s: s, off: off, fb: 1 } : { s: s, off: off };
      saveAll(marks);
      paintLine(ar.key, block, off);
      // בלי טוסט בכל לחיצה — הצביעה הצהובה עצמה היא המשוב
    });
    // פריסה השתנתה (סיבוב מסך / גודל כתב) — השורה מחושבת מחדש
    var _relayoutT = null;
    window.addEventListener("resize", function () { clearTimeout(_relayoutT); _relayoutT = setTimeout(function () { Object.keys(_lineState).forEach(function (k) { var st = _lineState[k]; if (st && st.block && st.block.isConnected) paintLine(k, st.block, st.off); }); }, 150); });
    // לעוגן הגלילה של שינוי גודל/פונט הכתב (script.js _fontScrollAnchor*): התו המסומן בתוך
    // מיכל הגלילה — כדי שהשורה המודגשת תחזור לאמצע המסך — וציור-מחדש מיידי של השורה אחרי
    // השינוי (בלי להמתין לטיק של 1.2 שניות, שבו ההדגשה הישנה נמרחת על חצי שורה)
    window._luxMarkCaret = function (sc) {
      if (!enabled() || !sc) return null;
      var ks = Object.keys(_lineState);
      for (var i = 0; i < ks.length; i++) {
        var st = _lineState[ks[i]];
        if (!st || !st.block || !st.block.isConnected || !sc.contains(st.block)) continue;
        var p = posAt(textNodes(st.block), st.off || 0);
        if (p) return { node: p.node, offset: p.offset };
      }
      return null;
    };
    window._luxMarkRelayout = function () {
      if (!enabled()) return;
      Object.keys(_lineState).forEach(function (k) { var st = _lineState[k]; if (st && st.block && st.block.isConnected) paintLine(k, st.block, st.off); });
    };
    // גבולות השורה הצהובה כפי שצוירה (אחרי _luxMarkRelayout) — המרכוז מדויק לשורה המודגשת עצמה
    window._luxMarkLineRect = function (sc) {
      if (!enabled() || !sc) return null;
      var ks = Object.keys(_lineState);
      for (var i = 0; i < ks.length; i++) {
        var st = _lineState[ks[i]];
        if (!st || !st.range || !st.block || !st.block.isConnected || !sc.contains(st.block)) continue;
        var rs = st.range.getClientRects(), top = Infinity, bot = -Infinity;
        for (var j = 0; j < rs.length; j++) { if (rs[j].height > 0) { top = Math.min(top, rs[j].top); bot = Math.max(bot, rs[j].bottom); } }
        return bot > top ? { top: top, bottom: bot } : null;
      }
      return null;
    };
    // שחזור הסימון — גם אחרי שהמודאל נבנה מחדש (innerHTML)
    // iOS/ספארי: הקשה על טקסט "לא-אינטראקטיבי" לא מייצרת אירוע click למאזין
    // שעל document, אלא אם לאלמנט או לאב שלו יש מאזין click ישיר — לכן כל
    // אזור קריאה מקבל מאזין ריק פעם אחת (באנדרואיד/מחשב אין לכך שום השפעה).
    // נקרא גם מה-MutationObserver של כפתורי הקוראים — כך קורא שנבנה זה עתה
    // (innerHTML) נהיה לחיץ מיד ולא רק בטיק ה-1.2s הבא.
    function ensureTapHosts() {
      if (!enabled()) return;
      AREAS.forEach(function (k) {
        var host = document.querySelector(k);
        if (host && !host.__luxMkTap) { host.__luxMkTap = 1; host.addEventListener("click", function () {}); }
      });
    }
    function restore() {
      if (!enabled() || document.hidden) return;
      ensureTapHosts();
      // עטיפת שורות בקוראי התפילות (טקסט מבוסס <br>)
      document.querySelectorAll("#prayer-modal .modal-body").forEach(wrapLines);
      var marks = loadAll();
      if (!Object.keys(marks).length) return;
      AREAS.forEach(function (k) {
        var mk = marks[k];
        if (!mk) return;
        var host = document.querySelector(k);
        if (!host) return;
        var sg = typeof mk === "string" ? mk : mk.s;
        var off = typeof mk === "string" ? 0 : (mk.off || 0);
        var st = _lineState[k];
        if (st && st.block && st.block.isConnected && host.contains(st.block)) {
          // כבר מסומן — מציירים מחדש רק אם הפריסה השתנתה (רוחב/גודל כתב)
          if (HL_OK && st.range && (st.w !== st.block.clientWidth || st.fs !== getComputedStyle(st.block).fontSize)) paintLine(k, st.block, st.off);
          return;
        }
        if (!HL_OK && host.querySelector(".lux-mark-hl")) return;
        var blocks = host.querySelectorAll(mk.fb ? FB_SEL : BLOCK_SEL);
        for (var i = 0; i < blocks.length; i++) {
          if (mk.fb && !fbOk(blocks[i])) continue;
          if (sig(blocks[i]) === sg) { paintLine(k, blocks[i], off); return; }
        }
      });
    }
    setInterval(restore, 1200);
    // קוראים שבונים את התוכן מחדש (הדף היומי) — ציור מיידי של השורה השמורה
    window._luxMarkRestore = function () { try { restore(); } catch (e) {} };

    /* ── כפתור 🖍️ בכותרת כל קורא — מראה/מכבה את המרקר בלי לצאת להגדרות ──
       מצב המרקר — נקודת אמת אחת: localStorage + מתג ההגדרות + כפתורי הקוראים + הסימונים ב-DOM */
    function setMarkerOn(on, quiet) {
      on = !!on;
      var stored = true;
      try { localStorage.setItem(ON_KEY, on ? "1" : "0"); } catch (e) { stored = false; }
      // אחסון חסום — המרקר לא יכול לשמור סימונים; לא "המרקר הופעל" שקרי (census א66)
      if (!stored && on) {
        syncReaderBtns();
        if (!quiet && typeof window.showToast === "function") window.showToast("⚠️ האחסון באתר מלא או חסום — המרקר לא יכול לפעול", "error", 3500);
        return;
      }
      if (on) {
        // צביעה מיידית של הסימון השמור (לא לחכות לטיק של 1.2 שניות)
        try { restore(); } catch (e) {}
      } else {
        // מראה בלבד — הסימונים השמורים (lux_marks_v1) נשארים, כמו במתג ההגדרות
        document.querySelectorAll(".lux-mark-hl").forEach(function (x) { x.classList.remove("lux-mark-hl"); });
        Object.keys(_lineState).forEach(clearArea);
      }
      syncReaderBtns();
      if (quiet) return;
      if (on) {
        if (typeof window._btnToastOn === "function") window._btnToastOn("🖍️ מרקר");
        else if (typeof window.showToast === "function") window.showToast("🖍️ המרקר הופעל — לחיצה על שורה מסמנת אותה", "success", 2400);
      } else {
        if (typeof window._btnToastOff === "function") window._btnToastOff("🖍️ מרקר");
        else if (typeof window.showToast === "function") window.showToast("המרקר כובה", "success", 2400);
      }
    }
    function vis(el) {
      if (!el || !el.isConnected || el.offsetParent === null) return false;
      try { return getComputedStyle(el).display !== "none"; } catch (e) { return true; }
    }
    // רישום כותרות הקוראים. resolve() מחזיר {row, ref, where[, style]} או null כשהתצוגה לא פתוחה.
    // dark=true → גרסה בהירה של הכפתור על כותרת כהה (.lux-sel-head).
    // המסמך RTL: הילד הראשון בשורת flex יושב בקצה הימני, האחרון בקצה השמאלי.
    // בקוראים שבהם מוזרק ה-X האוניברסלי (ספרים נוספים / בן איש חי / תהילים) הכפתור נכנס
    // כילד ראשון של קבוצת הכפתורים השמאלית — הרחוק ביותר מה-X, ו-ensureRoomForX ממשיך לעבוד.
    var HEADS = [
      // ספריא / שניים מקרא — סדר אחיד 09/2026: [כותרת ימין][✕ שמאל]; המרקר ילד ראשון = קצה ימין
      { area: "#sefaria-modal-content", resolve: function () {
          var m = document.getElementById("sefaria-modal");
          if (!m || m.classList.contains("hidden")) return null;
          // כולל הדף היומי — אותו מרקר כמו בשאר הספרים (עד 09/2026 היה לו מרקר ייעודי
          // והכפתור הוסר כשהדף נטען: "מופיע לשנייה ונעלם")
          var x = m.querySelector('button[onclick="closeSefariaModal()"]');
          return x && x.parentElement ? { row: x.parentElement, ref: x.parentElement, where: "afterbegin", style: "margin-left:0.5rem;" } : null;
        } },
      { area: "#chok-israel-modal-content", resolve: function () {
          var m = document.getElementById("chok-israel-modal");
          if (!m || m.classList.contains("hidden")) return null;
          // 10/2026: המרקר בקבוצת הכפתורים הימנית, צמוד לכפתור תוכן העניינים ☰ (הריווח — gap של הקבוצה)
          var g = m.querySelector("#chok-head-actions");
          if (g) return { row: g, ref: g, where: "afterbegin" };
          var x = m.querySelector('button[onclick="closeChokLeIsraelModal()"]');
          return x && x.parentElement ? { row: x.parentElement, ref: x.parentElement, where: "afterbegin", style: "margin-left:0.5rem;" } : null;
        } },
      // תפילות — סדר אחיד 09/2026: אשכול הפעולות (#prayer-header-actions) בצד ימין; המרקר ראשון בתוכו
      { area: "#prayer-modal-body", resolve: function () {
          var g = document.getElementById("prayer-header-actions");
          if (g) return { row: g, ref: g, where: "afterbegin" };
          var x = document.querySelector('#prayer-modal button[onclick="closePrayerModal()"]');
          return x && x.parentElement ? { row: x.parentElement, ref: x.parentElement, where: "afterbegin" } : null;
        } },
      // תהילים — פאנל הפרק; הקבוצה [📌][📑] משמאל
      { area: "#psalm-text-area", resolve: function () {
          var pane = document.getElementById("psalm-content-pane");
          if (!vis(pane)) return null;
          var b = pane.querySelector("#th-psalm-bm-toggle-btn");
          return b && b.parentElement ? { row: b.parentElement, ref: b.parentElement, where: "afterbegin" } : null;
        } },
      // בן איש חי — סדר אחיד 09/2026: הפעולות ראשונות (ימין), הכותרת אחרונה; המרקר לפני הכותרת = קצה שמאל של אשכול הפעולות
      { area: "#bih-content-area", resolve: function () {
          var pane = document.getElementById("bih-reading-pane");
          if (!vis(pane)) return null;
          var t = pane.querySelector("#bih-reading-title");
          return t && t.parentElement ? { row: t.parentElement, ref: t, where: "beforebegin", style: "margin-left:0.35rem;" } : null;
        } },
      // ספרים נוספים — קבוצת [☰][📌][🔍] (#sn-reader-tools); המרקר ראשון
      { area: "#sn-reader-content", resolve: function () {
          var v = document.getElementById("sn-reader-view");
          if (!vis(v)) return null;
          var g = document.getElementById("sn-reader-tools");
          if (!g || !v.contains(g)) return null;
          return g ? { row: g, ref: g, where: "afterbegin" } : null;
        } },
      // קוראי lux (סליחות / מסלולים / סדר לימוד) — סדר אחיד 09/2026: [כותרות ימין][✕ שמאל]; המרקר ראשון = קצה ימין
      { area: "#lux-sel-area", dark: true, resolve: function () { var h = document.querySelector("#lux-selichot-reader .lux-sel-head"); return h ? { row: h, ref: h, where: "afterbegin" } : null; } },
      { area: "#lux-tr-area",  dark: true, resolve: function () { var h = document.querySelector("#lux-track-reader .lux-sel-head");    return h ? { row: h, ref: h, where: "afterbegin" } : null; } },
      { area: "#lux-pl-area",  dark: true, resolve: function () { var h = document.querySelector("#lux-plan-reader .lux-sel-head");     return h ? { row: h, ref: h, where: "afterbegin" } : null; } },
      // סדר מוצאי שבת וחג (10/2026) — כותרת כהה; ה-✕ בפינה השמאלית, המרקר מולו בפינה הימנית
      { area: "#motzei-tab-content", dark: true, resolve: function () {
          var c = document.getElementById("motzei-card");
          var h = c && c.firstElementChild;
          return h ? { row: h, ref: h, where: "afterbegin", style: "position:absolute;top:8px;right:10px;z-index:1;" } : null;
        } }
      // שיר השירים (#shir-scroll-area) הושמט בכוונה — הפסוקים הם span-ים בלי בלוקים, המרקר לא פעיל שם בפועל.
    ];
    function makeBtn(entry, spot) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lux-mk-btn" + (entry.dark ? " lux-mk-dark" : "");
      b.setAttribute("data-lux-mk", entry.area);        // מזהה אידמפוטנטיות + לאיזה אזור שייך
      // בלי המילים סגור/חזרה ובלי close ב-id/class — שלא ייחשב ככפתור סגירה ע"י universalCloseX
      b.setAttribute("aria-label", "מרקר סימון שורה");
      b.title = "מרקר — לחיצה על שורה צובעת אותה";
      b.textContent = "🖍️";
      var extra = (spot && spot.style) || entry.style;
      if (extra) b.style.cssText += extra;
      b.addEventListener("click", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        setMarkerOn(!enabled());
      });
      return b;
    }
    // אידמפוטנטי — כפתור אחד לכל שורת כותרת (לפי data-lux-mk); קוראים שנבנים מחדש ב-innerHTML
    // מאבדים את הכפתור ומקבלים אותו שוב תוך ≤1.2 שניות (או ≤150ms כשנוסף צומת ל-body)
    function syncReaderBtns() {
      var on = enabled();
      HEADS.forEach(function (entry) {
        var spot = null;
        try { spot = entry.resolve(); } catch (e) { spot = null; }
        if (!spot || !spot.row || !spot.ref) return;
        var existing = spot.row.querySelector('.lux-mk-btn[data-lux-mk="' + entry.area + '"]');
        if (!existing) {
          existing = makeBtn(entry, spot);
          try { spot.ref.insertAdjacentElement(spot.where, existing); } catch (e) { return; }
        }
        existing.classList.toggle("lux-mk-on", on);
        existing.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    setInterval(function () { if (!document.hidden) syncReaderBtns(); }, 1200);
    // לפני הציור הראשון של חלון/תצוגה שנפתחים (script.js: _uxEnter / _uxEnterView /
    // pushModalState) — הכפתור כבר בכותרת. עד 09/2026 הוא חיכה לטיימר (150ms–1.2 שנ'),
    // נכנס לכותרת אחרי שהקורא צויר, הכותרת נשברה לשתי שורות וכל הטקסט "קפץ" מטה
    (window.__uxPreEnter = window.__uxPreEnter || []).push(function () {
      if (document.hidden) return;
      syncReaderBtns();
      ensureTapHosts();
    });
    var _mkPend = null;
    try {
      new MutationObserver(function () {
        if (_mkPend) return;
        _mkPend = setTimeout(function () { _mkPend = null; syncReaderBtns(); ensureTapHosts(); }, 150);
      }).observe(document.body, { childList: true });
    } catch (e) {}
    setTimeout(syncReaderBtns, 0);
  });

  /* ── 8. (הוסר 10/2026) ערכת "זהב מלכותי" — במקומה "שמיים חיים" (sky.js, ברירת המחדל) ── */
  safe("removedThemes", function () {
    // ניקוי שאריות של ערכות שהוסרו: "ים" (2025) ו"זהב מלכותי" (10/2026). ערכת ברירת המחדל
    // והמעבר החד-פעמי אליה נקבעים בסקריפט הראשוני של index.html (moadim_theme_v2).
    try {
      localStorage.removeItem("lux_royal");
      if (localStorage.getItem("moadim_theme") === "blue" && typeof window.applyTheme === "function") {
        window.applyTheme("sky");
      }
    } catch (e) {}
    document.documentElement.classList.remove("lux-royal");
  });

  /* ── 9. דפדוף חודשים בלוח השנה ────────────────────────────────── */
  safe("calendarFlip", function () {
    if (typeof window.changeMonth !== "function") return;
    var orig = window.changeMonth;
    window.changeMonth = function () {
      var g = document.getElementById("cal-days-grid");
      if (g) {
        g.classList.remove("lux-flip");
        void g.offsetWidth;
        g.classList.add("lux-flip");
      }
      return orig.apply(this, arguments);
    };
  });

  /* ── 10. כפתור גלילה למעלה במובייל — מעל הניווט התחתון ─────────── */
  safe("scrollTopLift", function () {
    var b = document.getElementById("scroll-top-btn");
    if (b) b.style.bottom = "calc(5.6rem + env(safe-area-inset-bottom, 0px))";
  });

  /* ── 11. ניווט תחתון מותאם אישית + עורך בהגדרות ────────────────── */
  safe("bottomNav", function () {
    var NAV_ITEMS = [
      { id: "calendar", icon: "📅", label: "לוח שנה", run: function () { if (typeof window.openCalendar === "function") window.openCalendar(); } },
      { id: "sefarim", icon: "📚", label: "ספרים נוספים", run: function () { if (typeof window.openSefarimNosafimPage === "function") window.openSefarimNosafimPage(); } },
      { id: "tefilot", icon: "🙏", label: "תפילות נוספות", run: function () { if (typeof window.openTefilotNosafotPage === "function") window.openTefilotNosafotPage(); } },
      { id: "shacharit", icon: "🌅", label: "שחרית", run: function () { if (typeof window.openPrayer === "function") window.openPrayer("shacharit", "תפילת שחרית", "Shacharit"); } },
      { id: "mincha", icon: "🌤️", label: "מנחה", run: function () { if (typeof window.openPrayer === "function") window.openPrayer("mincha", "תפילת מנחה", "Mincha"); } },
      { id: "maariv", icon: "🌙", label: "ערבית", run: function () { if (typeof window.openPrayer === "function") window.openPrayer("maariv", "תפילת ערבית", "Maariv"); } },
      { id: "birchot", icon: "☀️", label: "ברכות השחר", run: function () { if (typeof window.openPrayer === "function") window.openPrayer("birchot-hashachar", "ברכות השחר", "Birchot HaShachar"); } },
      { id: "shema", icon: "✡️", label: "שמע ישראל", run: function () { if (typeof window.openPrayer === "function") window.openPrayer("shema", "שמע ישראל", "Shema"); } },
      { id: "birkot", icon: "🍎", label: "ברכות הנהנין", run: function () { if (typeof window.openBirkotBoardPage === "function") window.openBirkotBoardPage(); } },
      { id: "tehillim", icon: "📖", label: "תהילים", run: function () { if (typeof window.openTehillimPage === "function") window.openTehillimPage(); } },
      { id: "plan", icon: "🎯", label: "סדר לימוד אישי", run: function () {
        // יש כבר תוכנית לימוד — פותחים את הקורא שלה; אחרת — אשף יצירת תוכנית
        var openIt = function () {
          var plans = jget("lux_study_plans_v1", []);
          if (Array.isArray(plans) && plans.length && plans[0] && plans[0].id && typeof window.luxOpenPlanReader === "function") window.luxOpenPlanReader(plans[0].id);
          else if (typeof window.luxOpenPlanWizard === "function") window.luxOpenPlanWizard();
        };
        // בקשת משתמש (02/09/2026, וחזרה על הבקשה 30/09): קודם גוללים בעדינות לכרטיס "סדר
        // הלימוד האישי שלי" בדף, ורק כשהגלילה נגמרה — פותחים. כך המשתמש רואה לאן הגיע, ובסגירה
        // הוא חוזר לכרטיס. אם הכרטיס כבר על המסך (או שטרם הוזרק) — פותחים מיד.
        // פותחים רק אחרי שהגלילה נעצרה: פתיחה באמצע גלילה חלקה נועלת את הדף במיקום ביניים,
        // והסגירה החזירה לאמצע הדרך. סוף הגלילה: אירוע scrollend (כרום 114+), ובדפדפן בלי
        // האירוע — שלושה פריימים רצופים בלי תזוזה אחרי שהגלילה התחילה; רשת ביטחון 1.6 שנ'.
        // (עד 30/09 בדיקה כל 160ms — עד שליש שנייה של המתנה מיותרת אחרי שהגלילה כבר נעצרה.)
        var row = document.getElementById("lux-plan-row");
        var vh = window.innerHeight || document.documentElement.clientHeight;
        var r = row ? row.getBoundingClientRect() : null;
        if (!row || (r.top >= 0 && r.bottom <= vh)) { openIt(); return; }
        // לחיצה נוספת בזמן הגלילה — לא מתחילים שוב (פתיחה כפולה הייתה סוגרת את החלון)
        if (window.__luxPlanNavPending) return;
        window.__luxPlanNavPending = true;
        var done = false, moved = false, still = 0, lastY = window.scrollY, safety = 0;
        var finish = function () {
          if (done) return;
          done = true;
          window.__luxPlanNavPending = false;
          window.removeEventListener("scrollend", finish);
          clearTimeout(safety);
          // גלילה שנקטעה (נגיעה באמצע) — משלימים בקפיצה לפני הפתיחה
          var r2 = row.getBoundingClientRect();
          if (r2.top < 0 || r2.bottom > vh) row.scrollIntoView({ block: "center" });
          openIt();
        };
        window.addEventListener("scrollend", finish);
        // היעד (הכרטיס במרכז המסך) — כשהדף הגיע אליו פותחים מיד: scrollend מגיע רק אחרי
        // "זנב" של תזוזות תת-פיקסל (~150ms שבהם העין כבר רואה דף עומד)
        var maxY = Math.max(0, document.documentElement.scrollHeight - vh);
        var target = Math.min(maxY, Math.max(0, window.scrollY + r.top + r.height / 2 - vh / 2));
        (function poll() {
          if (done) return;
          var y = window.scrollY;
          if (y !== lastY) { moved = true; still = 0; } else if (moved) still++;
          lastY = y;
          if (still >= 3 || (moved && Math.abs(y - target) <= 1)) { finish(); return; }
          requestAnimationFrame(poll);
        })();
        safety = setTimeout(finish, 1600);
        row.scrollIntoView({ behavior: "smooth", block: "center" });
      } },
      { id: "zmanim", icon: "⏰", label: "זמנים", run: function () { var z = document.getElementById("halacha-banner"); if (z) z.scrollIntoView({ behavior: "smooth", block: "center" }); } },
      { id: "settings", icon: "⚙️", label: "הגדרות", run: function () { if (typeof window.toggleSettings === "function") window.toggleSettings(); } },
      { id: "clock", icon: "🕰️", label: "שעון הלכתי", run: function () { if (typeof window.luxOpenHalachicClock === "function") window.luxOpenHalachicClock(); } },
      { id: "datetool", icon: "🔄", label: "המרת תאריכים", run: function () { if (typeof window.luxOpenDateTool === "function") window.luxOpenDateTool(); } },
      { id: "chok", icon: "📜", label: "חוק לישראל", run: function () { if (typeof window.openChokLeIsraelModal === "function") window.openChokLeIsraelModal(); } },
      { id: "daf", icon: "📘", label: "דף היומי", run: function () {
        // אין פונקציה גלובלית — הקישור בדף מקבל onclick אחרי טעינת נתוני Hebcal
        // תמיד לוחצים: לפני שנתוני Hebcal חוברו, מטפל הגיבוי ב-script.js טוען את הדף בעצמו — כמו ?open=daf (census א27)
        var l = document.getElementById("daf-yomi-link");
        if (l) l.click();
        else if (typeof window.showToast === "function") window.showToast("הדף היומי עדיין נטען — נסו שוב בעוד רגע", "info");
      } },
      { id: "shnayim", icon: "📖", label: "שניים מקרא", run: function () {
        var l = document.getElementById("shnayim-mikra-link");
        if (l) l.click();
        else if (typeof window.showToast === "function") window.showToast("פרשת השבוע עדיין נטענת — נסו שוב בעוד רגע", "info");
      } },
      { id: "wheel", icon: "🎡", label: "גלגל השנה", run: function () { if (typeof window.luxOpenYearWheel === "function") window.luxOpenYearWheel(); } },
      { id: "stories", icon: "✨", label: "סיפורי היום", run: function () { if (typeof window.luxOpenStories === "function") window.luxOpenStories(); } },
      { id: "shabbat", icon: "🕯️", label: "מידע שבת", run: function () { if (typeof window.openShabbatInfoModal === "function") window.openShabbatInfoModal(); } },
      { id: "halakhah", icon: "⚖️", label: "הלכה יומית", run: function () { if (typeof window.luxOpenTrack === "function") window.luxOpenTrack("halakhah"); } },
      { id: "shul", icon: "🕍", label: "בתי כנסת", run: function () { location.href = "synagogues.html"; } },
      { id: "shir", icon: "🌹", label: "שיר השירים", run: function () { if (typeof window.openShirHashirimPage === "function") window.openShirHashirimPage(); } },
      { id: "benish", icon: "📗", label: "בן איש חי", run: function () { if (typeof window.openBenIshHaiPage === "function") window.openBenIshHaiPage(); } },
      { id: "hilulot", icon: "🕯️", label: "הילולות", run: function () { if (typeof window.openHilulotModal === "function") window.openHilulotModal(); } },
      { id: "search", icon: "🔍", label: "חיפוש", run: function () { if (typeof window.openGlobalSmartSearch === "function") window.openGlobalSmartSearch(); } },
      { id: "compass", icon: "🧭", label: "מצפן", run: function () { if (typeof window.openCompass === "function") window.openCompass(); } }
    ];
    // הסדר במערך = הסדר בסרגל; ב-RTL הפריט הראשון מוצג בקצה הימני
    var DEFAULT_SEL = ["sefarim", "tefilot", "tehillim", "plan", "settings"];
    var MAX_ITEMS = 5;
    var STORE_KEY = "lux_bottom_nav_v2";
    var OLD_STORE_KEY = "lux_bottom_nav";
    // הגירה: מי שכבר התאים אישית את הסרגל (מפתח ישן) שומר על הבחירה שלו;
    // ברירת המחדל החדשה חלה רק על מי שמעולם לא ערך את הסרגל
    try {
      if (localStorage.getItem(STORE_KEY) === null) {
        var oldSel = localStorage.getItem(OLD_STORE_KEY);
        if (oldSel !== null) localStorage.setItem(STORE_KEY, oldSel);
      }
    } catch (e) {}

    function byId(id) {
      for (var i = 0; i < NAV_ITEMS.length; i++) if (NAV_ITEMS[i].id === id) return NAV_ITEMS[i];
      return null;
    }
    function getSel() {
      try {
        var s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
        if (Array.isArray(s)) {
          var valid = s.filter(byId);
          if (valid.length) return valid.slice(0, MAX_ITEMS);
        }
      } catch (e) {}
      return DEFAULT_SEL.slice();
    }
    function saveSel(sel) {
      jset(STORE_KEY, sel); // jset — באחסון מלא מפנה מקום / מודיע (census א66)
    }

    function renderNav() {
      var nav = document.getElementById("lux-bottom-nav");
      if (!nav) return;
      nav.innerHTML = "";
      var sel = getSel();
      sel.forEach(function (id) {
        var item = byId(id);
        if (!item) return;
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", item.label);
        b.innerHTML = "<span class='lbn-ico' aria-hidden='true'>" + item.icon + "</span><span class='lbn-label'>" + item.label + "</span>";
        b.addEventListener("click", item.run);
        nav.appendChild(b);
      });
      // כשההגדרות זמינות בסרגל — אין צורך בגלגל השיניים העליון במובייל
      document.body.classList.toggle("lux-nav-has-settings", sel.indexOf("settings") !== -1);
    }
    renderNav();

    /* ── העורך ── */
    function openNavEditor() {
      var existing = document.getElementById("lux-nav-editor");
      if (existing) {
        // ghost-tap בנייד: נגיעה כפולה מיד אחרי הפתיחה נסגרה מיידית ונראתה כהבהוב
        if (Date.now() - (existing.__luxOpenedAt || 0) < 600) return;
        luxModalClose("lux-nav-editor");
        return;
      }
      var working = getSel();
      var overlay = document.createElement("div");
      overlay.id = "lux-nav-editor";
      overlay.__luxOpenedAt = Date.now();
      // שני אזורים: (א) תצוגה מקדימה חיה של הסרגל — גרירה לסידור, נגיעה להסרה;
      //             (ב) קטלוג הפריטים — נגיעה מוסיפה לסוף הסרגל / מסירה ממנו.
      overlay.innerHTML =
        "<div class='lux-ne-inner'>" +
          "<h3 class='lux-ne-title'>📱 עריכת סרגל הניווט</h3>" +
          "<p class='lux-ne-note'>בחרו עד " + MAX_ITEMS + " פריטים · גררו בסרגל למעלה כדי לשנות את הסדר (הראשון מימין)</p>" +
          "<div class='lux-ne-bar' id='lux-ne-bar' aria-label='תצוגה מקדימה של הסרגל'></div>" +
          "<div class='lux-ne-grid'></div>" +
          "<div class='lux-ne-actions'>" +
            "<button type='button' class='lux-ne-save'>שמור</button>" +
            "<button type='button' class='lux-ne-reset'>ברירת מחדל</button>" +
            "<button type='button' class='lux-ne-cancel'>ביטול</button>" +
          "</div>" +
        "</div>";
      var bar = overlay.querySelector("#lux-ne-bar");
      var grid = overlay.querySelector(".lux-ne-grid");

      // אחרי גרירה אמיתית — הסדר החדש נקרא מסדר ה-DOM של הסרגל (כמו ב-_poSave)
      function syncFromBar() {
        working = Array.prototype.slice.call(bar.querySelectorAll(".po-tile"))
          .map(function (t) { return t.getAttribute("data-id"); })
          .filter(byId);
        drawChips();
      }

      /* אזור א' — הסרגל החי */
      function drawBar() {
        bar.innerHTML = "";
        working.forEach(function (id) {
          var item = byId(id);
          if (!item) return;
          var slot = document.createElement("div");
          slot.className = "po-tile lux-ne-slot";
          slot.setAttribute("data-id", id);
          slot.setAttribute("role", "button");
          slot.setAttribute("tabindex", "0");
          slot.setAttribute("aria-label", item.label);
          slot.setAttribute("title", "גרירה לסידור · נגיעה להסרה");
          // ה-✕ הוא span (לא button) בכוונה — כדי שסורק ה-X האוניברסלי לא יזהה אותו ככפתור סגירה
          slot.innerHTML =
            "<span class='lux-ne-rm' aria-hidden='true'>✕</span>" +
            "<span class='lbn-ico' aria-hidden='true'>" + item.icon + "</span>" +
            "<span class='lbn-label'>" + item.label + "</span>";
          slot.addEventListener("click", function () {
            // click שמגיע מיד אחרי גרירה (pointer capture) — לא הסרה
            if (Date.now() - (bar.__poDragEndAt || 0) < 350) return;
            var i = working.indexOf(id);
            if (i !== -1) working.splice(i, 1);
            drawAll();
          });
          slot.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); slot.click(); }
          });
          bar.appendChild(slot);
        });
        // משבצות פנויות — ממחישות כמה מקום נשאר (לא נגררות: בלי po-tile)
        for (var k = working.length; k < MAX_ITEMS; k++) {
          var empty = document.createElement("div");
          empty.className = "lux-ne-slot lux-ne-slot-empty";
          empty.setAttribute("aria-hidden", "true");
          empty.innerHTML = "<span class='lbn-ico'>＋</span><span class='lbn-label'>פנוי</span>";
          bar.appendChild(empty);
        }
        // מנוע הגרירה נקשר לאריחים בזמן החיבור — חייבים לחבר מחדש אחרי כל ציור
        if (typeof window._poAttachDrag === "function") {
          window._poAttachDrag(bar, { itemSel: ".po-tile", onDrop: syncFromBar });
        }
      }

      /* אזור ב' — קטלוג הפריטים */
      function drawChips() {
        grid.innerHTML = "";
        NAV_ITEMS.forEach(function (item) {
          var idx = working.indexOf(item.id);
          var chip = document.createElement("button");
          chip.type = "button";
          chip.className = "lux-ne-chip" + (idx !== -1 ? " lux-ne-on" : "");
          chip.innerHTML =
            (idx !== -1 ? "<span class='lux-ne-num'>" + (idx + 1) + "</span>" : "") +
            "<span class='lux-ne-ico'>" + item.icon + "</span>" +
            "<span class='lux-ne-lbl'>" + item.label + "</span>";
          chip.addEventListener("click", function () {
            var i = working.indexOf(item.id);
            if (i !== -1) working.splice(i, 1);
            else if (working.length < MAX_ITEMS) working.push(item.id);
            else {
              chip.classList.add("lux-ne-shake");
              setTimeout(function () { chip.classList.remove("lux-ne-shake"); }, 400);
              return;
            }
            drawAll();
          });
          grid.appendChild(chip);
        });
      }
      function drawAll() { drawBar(); drawChips(); }
      drawAll();

      overlay.querySelector(".lux-ne-save").addEventListener("click", function () {
        if (working.length) saveSel(working);
        renderNav();
        luxModalClose("lux-nav-editor");
      });
      overlay.querySelector(".lux-ne-reset").addEventListener("click", function () {
        working = DEFAULT_SEL.slice();
        drawAll();
      });
      overlay.querySelector(".lux-ne-cancel").addEventListener("click", function () {
        luxModalClose("lux-nav-editor");
      });
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) luxModalClose("lux-nav-editor");
      });
      document.body.appendChild(overlay);
      luxModalOpen("lux-nav-editor");

    }

    // הזרקת כפתור פתיחת העורך להגדרות — מתחת ל"סידור כפתורי התפילות"
    var anchor = document.querySelector('#settings-modal button[onclick="openPrayerOrderEditor()"]');
    if (anchor && anchor.parentElement) {
      var field = document.createElement("div");
      field.innerHTML =
        '<label class="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2">סרגל הניווט התחתון (מובייל)</label>' +
        '<button type="button" id="lux-nav-edit-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3">' +
          '<span class="font-semibold text-sm">📱 עריכת סרגל הניווט</span>' +
          '<span class="text-slate-500 dark:text-slate-400 text-xs">עד ' + MAX_ITEMS + " פריטים · גרירה לסידור</span>" +
        "</button>";
      anchor.parentElement.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-nav-edit-btn").addEventListener("click", openNavEditor);
    }
  });

  /* ═══════════════════════════════════════════════════════════════
     LUX 3 — קשת שמש, גלגל שנה, מצב שבת, פנינה, סיור, רצף, הדפסה
     ═══════════════════════════════════════════════════════════════ */

  /* ── עזרים משותפים ── */
  function fmtTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
    } catch (e) { return "--:--"; }
  }
  function getCachedEvents() {
    try {
      var s = JSON.parse(localStorage.getItem("moadim_cached_events_v3") || "null");
      if (Array.isArray(s)) return s;
    } catch (e) {}
    return null;
  }
  function isGraMethod() {
    try { return String(localStorage.getItem("moadim_method") || "MGA").toUpperCase() === "GRA"; } catch (e) { return false; }
  }
  // מדלגים על זמני השיטה שלא נבחרה בהגדרות; במג"א נופלים לגר"א רק אם אין נתון מג"א
  function skipByMethod(key, times) {
    if (isGraMethod()) return key === "sofZmanShmaMGA" || key === "sofZmanTfillaMGA";
    if (key === "sofZmanShma") return !!times.sofZmanShmaMGA;
    if (key === "sofZmanTfilla") return !!times.sofZmanTfillaMGA;
    return false;
  }

  /* ── 12. "הזמן הבא" — שורה קומפקטית מעל פס היום ────────────────── */
  safe("nextZman", function () {
    // כל זמני היום — הקרוב ביותר נבחר מתוך כולם (כולל זמני לילה)
    var KEYS = [
      { k: "alotHaShachar", l: "עלות השחר" },
      { k: "misheyakir", l: "משיכיר" },
      { k: "sunrise", l: "הנץ החמה" },
      { k: "sofZmanShmaMGA", l: "סו\"ז ק\"ש (מג\"א)" },
      { k: "sofZmanShma", l: "סו\"ז ק\"ש (גר\"א)" },
      { k: "sofZmanTfillaMGA", l: "סו\"ז תפילה (מג\"א)" },
      { k: "sofZmanTfilla", l: "סו\"ז תפילה (גר\"א)" }, // כמו ק"ש — בלי השיטה נראה כאילו זו השיטה היחידה (census א29)
      { k: "chatzot", l: "חצות היום" },
      { k: "minchaGedola", l: "מנחה גדולה" },
      { k: "minchaKetana", l: "מנחה קטנה" },
      { k: "plagHaMincha", l: "פלג המנחה" },
      { k: "sunset", l: "שקיעה" },
      { k: "beinHaShmashos", l: "בין השמשות" },
      { k: "tzeit7083deg", l: "צאת הכוכבים" },
      { k: "chatzotNight", l: "חצות הלילה" }
    ];
    var el = null;
    function build() {
      var dayBar = document.getElementById("zmanim-day-bar");
      if (!dayBar || document.getElementById("lux-next-zman")) return false;
      el = document.createElement("p");
      el.id = "lux-next-zman";
      dayBar.parentElement.insertBefore(el, dayBar);
      return true;
    }
    function update() {
      var z = window._lastZData;
      if (!z || !z.times) return;
      if (!el && !build()) return;
      var now = Date.now();
      var next = null;
      KEYS.forEach(function (item) {
        if (skipByMethod(item.k, z.times)) return;
        var iso = z.times[item.k];
        if (!iso) return;
        var ms = new Date(iso).getTime();
        if (ms > now && (!next || ms < next.ms)) next = { ms: ms, l: item.l, iso: iso };
      });
      // אחרי 00:00 האזרחי הנתונים כבר מתייחסים ליום החדש, וחצות הלילה
      // המדווח שייך ללילה הבא — חצות של הלילה הנוכחי הוא 24 שעות קודם
      if (z.times.chatzotNight) {
        var cnPrev = new Date(z.times.chatzotNight).getTime() - 86400000;
        if (cnPrev > now && (!next || cnPrev < next.ms)) {
          next = { ms: cnPrev, l: "חצות הלילה", iso: new Date(cnPrev).toISOString() };
        }
      }
      if (next) {
        var d = next.ms - now;
        var hh = Math.floor(d / 3600000), mm = Math.floor((d % 3600000) / 60000);
        // פורמט קצר בשורה אחת: "עוד 4:27 שע'" או "עוד 27 דק'"
        var rem = hh > 0 ? hh + ":" + (mm < 10 ? "0" : "") + mm + " שע'" : mm + " דק'";
        // מבנה קבוע של שני spans — העדכון השוטף (פעם בדקה) נוגע רק בטקסט
        // של ה-span האחורי, בלי להרוס ולבנות מחדש את צמתי השורה (innerHTML)
        if (!el.__luxNzMain) {
          el.innerHTML = "⏳ <b></b><span></span>";
          el.__luxNzMain = el.querySelector("b");
          el.__luxNzRem = el.querySelector("span");
        }
        var mainTxt = next.l + " · " + fmtTime(next.iso);
        var remTxt = " · עוד " + rem;
        if (el.__luxNzMain.textContent !== mainTxt) el.__luxNzMain.textContent = mainTxt;
        if (el.__luxNzRem.textContent !== remTxt) el.__luxNzRem.textContent = remTxt;
      } else {
        if (el.textContent !== "") { el.textContent = ""; el.__luxNzMain = null; el.__luxNzRem = null; }
      }
    }
    setInterval(update, 30000);
    var tries = 0;
    var boot = setInterval(function () {
      tries++;
      update();
      if (el || tries > 40) clearInterval(boot);
    }, 1500);
  });

  /* ── 13. גלגל השנה היהודית ─────────────────────────────────────── */
  safe("yearWheel", function () {
    function heMonthOf(date) {
      try {
        return new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" }).format(date);
      } catch (e) { return ""; }
    }
    function openWheel() {
      var old = document.getElementById("lux-year-wheel");
      if (old) {
        // ghost-tap בנייד: נגיעה כפולה מיד אחרי הפתיחה נסגרה מיידית ונראתה כהבהוב
        if (Date.now() - (old.__luxOpenedAt || 0) < 600) return;
        luxModalClose("lux-year-wheel");
        return;
      }
      var rawEvents = (getCachedEvents() || []).filter(function (e) {
        // כל החגים, המועדים והצומות — לא רק החגים הגדולים
        if (["major", "minor", "fast"].indexOf(e.type) === -1) return false;
        var nm = e.name || "";
        if (nm.indexOf("ערב ") === 0) return false;   // ערבי חגים — החג עצמו על הגלגל
        if (nm.indexOf("שבת ") === 0) return false;   // שבתות מיוחדות — אינן חגים
        if (nm.indexOf("מברכים") !== -1) return false;
        // יום השואה ויום העצמאות — לא מוצגים על הגלגל (לבקשת בעל האתר; נשארים
        // בכל שאר האתר). בדיקה לפי הכותרת האנגלית של Hebcal וגם לפי השם העברי —
        // התאמה מדויקת בלבד, כדי לא לפסול בטעות "יום כיפור"/"יום הכיפורים".
        var ttl = String(e.titleStr || "").replace(/[‘’]/g, "'");
        if (/^Yom HaShoah$|^Yom HaAtzma'ut$|^Hebrew Language Day$/.test(ttl)) return false;
        // יום השפה העברית — הוסר מהגלגל (בקשת בעל האתר, 10/2026)
        var heNm = String(e.heb || "").replace(/[\u0591-\u05C7]/g, "");
        if (/^יום (השואה|העצמאות|השפה העברית)$/.test(nm) || /^יום (השואה|העצמאות|השפה העברית)$/.test(heNm)) return false;
        var d = luxParseDate(e.date);
        var diff = (d - new Date()) / 86400000;
        // עד 363 — שלא ייחתך חג שיושב ממש בתפר (תשעה באב של השנה הבאה)
        return diff > -2 && diff < 363;
      });
      // חגים רב-יומיים (סוכות, פסח, חנוכה, ראש השנה) — אייקון אחד ביום הראשון,
      // אחרת כל יום מצטייר כעיגול נפרד והחודש הופך למריחת אייקונים צפופה
      var baseOf = function (nm) {
        if (/^ראש השנה [אב]'/.test(nm)) return "ראש השנה";
        if (nm.indexOf("סוכות ") === 0) return "סוכות";
        if (nm.indexOf("חנוכה") === 0) return "חנוכה";
        if (/^פסח [אבגדהוז]׳/.test(nm)) return "פסח";
        return null;
      };
      var events = [], groupRep = {};
      rawEvents.forEach(function (e) {
        var base = baseOf(e.name || "");
        if (!base) { events.push(e); return; }
        // חבר נוסף באותו חג — רק מרחיבים את טווח התאריכים לתצוגה. רק אם הוא צמוד (עד שבוע אחרי
        // הסוף הנוכחי): החלון מגיע עד 363 ימים, ופסח/חנוכה של השנה הבאה הרחיבו את האייקון של
        // השנה הזו ("22 באפריל – 17 באפריל"). מופע מאוחר יותר נפתח כקבוצה חדשה (11/2026).
        var g = groupRep[base];
        if (g && (luxParseDate(e.date) - luxParseDate(g.until)) / 86400000 <= 7) {
          if (e.date > g.until) g.until = e.date;
          return;
        }
        var rep = { name: base, date: e.date, until: e.date, icon: e.icon, type: e.type };
        groupRep[base] = rep;
        events.push(rep);
      });
      // עוד אין מטמון אירועים (ביקור ראשון, רשת איטית) — הודעה במקום גלגל ריק (census א28)
      if (!events.length) {
        if (typeof window.showToast === "function") window.showToast("רשימת המועדים עוד נטענת — נסו שוב בעוד רגע", "info");
        return;
      }
      var hebYear = "";
      try {
        var yNum = parseInt(new Intl.DateTimeFormat("en-u-ca-hebrew", { year: "numeric" }).format(new Date()), 10);
        if (yNum) {
          // גימטריה ללא האלפים: 5786 → תשפ"ו
          var n = yNum % 1000;
          var tbl = [[400, "ת"], [300, "ש"], [200, "ר"], [100, "ק"], [90, "צ"], [80, "פ"], [70, "ע"], [60, "ס"], [50, "נ"], [40, "מ"], [30, "ל"], [20, "כ"], [19, "יט"], [18, "יח"], [17, "יז"], [16, "טז"], [15, "טו"], [10, "י"], [9, "ט"], [8, "ח"], [7, "ז"], [6, "ו"], [5, "ה"], [4, "ד"], [3, "ג"], [2, "ב"], [1, "א"]];
          var out = "";
          tbl.forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
          hebYear = out.length > 1 ? out.slice(0, -1) + '"' + out.slice(-1) : out;
        }
      } catch (e) {}
      var overlay = document.createElement("div");
      overlay.id = "lux-year-wheel";
      overlay.__luxOpenedAt = Date.now();
      // (10/2026) בטלפון הגלגל נפתח שלם מהפריים הראשון, בלי תנועה (script.js: data-ux-instant):
      // ה-SVG עם עשרות הילות drop-shadow יקר לרסטר, ואנימציה שרצה בזמן שהוא עוד לא צויר הראתה
      // אריחים ריקים לרגע — "אותו הבהוב" כמו בספרים הגדולים. במחשב הכניסה האחידה נשארת
      try { if (window.matchMedia("(max-width: 768px)").matches) overlay.setAttribute("data-ux-instant", ""); } catch (eInst) {}
      overlay.innerHTML =
        '<div class="lux-yw-inner">' +
          '<button type="button" class="lux-yw-close" aria-label="סגור">✕</button>' +
          '<h3 class="lux-yw-title">🎡 גלגל השנה</h3>' +
          '<p class="lux-yw-sub">מסע של שנה — לחץ על חג כדי לגלות אותו</p>' +
          '<svg id="lux-yw-svg" viewBox="0 0 340 340" role="group" aria-label="גלגל השנה — החגים לאורך השנה"></svg>' +
          '<div id="lux-yw-info" aria-live="polite">✨ בחר חג מהגלגל ✨</div>' +
        "</div>";
      var svg = overlay.querySelector("#lux-yw-svg");
      var CX = 170, CY = 170, R = 132, RL = 106;
      var parts = [
        // טבעת חיצונית מקווקוות מסתובבת לאט
        '<circle class="lux-yw-dashring" cx="170" cy="170" r="150"/>',
        '<circle class="lux-yw-ring" cx="170" cy="170" r="132"/>',
        '<circle class="lux-yw-ring" cx="170" cy="170" r="86" style="opacity:0.35"/>',
        // זוהר מרכזי
        '<circle cx="170" cy="170" r="62" fill="url(#lux-yw-glow)"/>',
        '<defs><radialGradient id="lux-yw-glow"><stop offset="0" stop-color="rgba(232,193,90,0.20)"/><stop offset="1" stop-color="rgba(232,193,90,0)"/></radialGradient></defs>'
      ];
      // חודשי השנה העבריים — קווים מפרידים + תוויות.
      // אוספים קודם את גבולות החודשים, ואז מתייגים כל מקטע באמצעו —
      // כולל המקטע הראשון (החודש הנוכחי, למשל אלול) שקודם לכן לא קיבל תווית.
      // הכול מעוגן לחצות המקומית של היום (T0) — עיגון לשעה הנוכחית גרם
      // לאייקוני חגים "לזלוג" מעבר לקו החודש (ראש השנה הופיע באלול)
      var todayMid = new Date();
      todayMid.setHours(0, 0, 0, 0);
      var T0 = todayMid.getTime();
      var monthBounds = [];   // אינדקסי ימים שבהם מתחיל חודש חדש
      var monthNames = [heMonthOf(new Date(T0 + 43200000))];
      var prevM = monthNames[0];
      for (var day = 1; day <= 364; day++) {
        var d = new Date(T0 + day * 86400000 + 43200000); // אמצע היום — יציב מול שעון קיץ
        var m = heMonthOf(d);
        if (m && m !== prevM) {
          monthBounds.push(day);
          monthNames.push(m);
          prevM = m;
        }
      }
      // קו מפריד גם בנקודת סגירת המעגל (מתחת לסמן "היום") — שם המקטע
      // האחרון (אב) נפגש עם החודש הנוכחי (אלול) ובלעדיו הם נראים מחוברים
      monthBounds.concat([0]).forEach(function (bday) {
        var ang = (bday / 365) * 2 * Math.PI - Math.PI / 2;
        var x1 = CX + 86 * Math.cos(ang), y1 = CY + 86 * Math.sin(ang);
        var x2 = CX + (R + 4) * Math.cos(ang), y2 = CY + (R + 4) * Math.sin(ang);
        parts.push('<line class="lux-yw-tick" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>');
      });
      var segStarts = [0].concat(monthBounds);
      segStarts.forEach(function (start, si) {
        var end = si < monthBounds.length ? monthBounds[si] : 365;
        if (end - start < 6) return; // מקטע קצרצר — אין מקום לתווית
        var mid = (((start + end) / 2) / 365) * 2 * Math.PI - Math.PI / 2;
        var lx = CX + RL * Math.cos(mid), ly = CY + RL * Math.sin(mid);
        parts.push('<text class="lux-yw-monthlabel" x="' + lx.toFixed(1) + '" y="' + (ly + 3.5).toFixed(1) + '" text-anchor="middle">' + monthNames[si] + "</text>");
      });
      // מרכז: השנה העברית + התאריך של היום
      parts.push('<text class="lux-yw-year" x="170" y="166" text-anchor="middle">' + (hebYear || "") + "</text>");
      var todayHeb = luxHebDateStr();
      parts.push('<text class="lux-yw-today" x="170" y="190" text-anchor="middle">' + (todayHeb || "היום") + "</text>");
      // סמן "היום" פועם על הטבעת — בתנועה מופחתת בלי הפעימה (SMIL, ו-CSS לא עוצר אותו)
      var ywRM = false;
      try { ywRM = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
      parts.push('<circle class="lux-yw-now" cx="170" cy="38" r="5">' + (ywRM ? "" : '<animate attributeName="r" values="4.5;6.5;4.5" dur="2.2s" repeatCount="indefinite"/>') + "</circle>");
      parts.push('<text class="lux-yw-monthlabel" x="170" y="24" text-anchor="middle" style="fill:#fff;font-weight:900;">היום</text>');
      svg.innerHTML = parts.join("");
      // ── זום חודשי: לחיצה על אייקון מרחפת ומגדילה את כל אייקוני אותו
      //    החודש (הם צפופים); לחיצה במקום אחר מחזירה אותם למקומם ──
      var zoomedMonth = null;
      var evNodes = []; // { g, month, x, y, ang }
      function unzoomAll() {
        if (!zoomedMonth) return;
        zoomedMonth = null;
        svg.classList.remove("lux-yw-zoommode");
        evNodes.forEach(function (n) {
          n.g.classList.remove("lux-yw-zoomed");
          n.g.style.transform = "";
        });
      }
      function zoomMonth(mk) {
        unzoomAll();
        zoomedMonth = mk;
        svg.classList.add("lux-yw-zoommode");
        var group = evNodes.filter(function (n) { return n.month === mk; })
          .sort(function (a, b) { return a.ang - b.ang; });
        // פריסה סביב מרכז הקבוצה — הקשת מוגבלת כדי שהאייקונים המוגדלים
        // יישארו בתחום החודש שלהם ולא "ינחתו" על חודשים אחרים
        var mid = group.reduce(function (s, n) { return s + n.ang; }, 0) / group.length;
        var big = group.length >= 5;
        var GAP = Math.min(0.30, group.length > 1 ? 0.9 / (group.length - 1) : 0.30);
        var SCALE = big ? 1.5 : 1.75;
        group.forEach(function (n, gi) {
          var na = group.length === 1 ? mid : mid + (gi - (group.length - 1) / 2) * GAP;
          // קבוצה גדולה — שתי טבעות לסירוגין, כך אין חפיפה גם כשהקשת צפופה
          var RZ = big ? (gi % 2 === 0 ? 150 : 114) : 138;
          var nx = CX + RZ * Math.cos(na), ny = CY + RZ * Math.sin(na);
          n.g.classList.add("lux-yw-zoomed");
          // מרימים את המוגדלים לסוף ה-SVG — ב-SVG סדר הציור קובע מי למעלה,
          // אחרת אייקון מעומעם של חודש אחר מצטייר מעל המוגדל וגונב את הלחיצה
          svg.appendChild(n.g);
          n.g.style.transform = "translate(" + (nx - n.x).toFixed(1) + "px," + (ny - n.y).toFixed(1) + "px) scale(" + SCALE + ")";
        });
      }
      // חגים — אייקון אמיתי של כל חג על הטבעת, עם הילה זהב
      events.forEach(function (ev, i) {
        var diff = (luxParseDate(ev.date) - new Date()) / 86400000;
        // מיקום לפי אינדקס היום מחצות (+0.5 = מרכז התא היומי) — כך אייקון
        // של א' בחודש יושב בבירור בתוך החודש שלו ולא על קו הגבול
        var dayIdx = Math.round((luxParseDate(ev.date).getTime() - T0) / 86400000);
        var ang = ((Math.max(0, dayIdx) + 0.5) / 365) * 2 * Math.PI - Math.PI / 2;
        var x = CX + R * Math.cos(ang), y = CY + R * Math.sin(ang);
        var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", "lux-yw-evt");
        // נגישות (בודק jc-screens, 30/10/2026): עד כאן click בלבד — בלי Tab, בלי מקשי טלפון ובלי תווית
        g.setAttribute("role", "button");
        g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", ev.name + " — " + luxParseDate(ev.date).toLocaleDateString("he-IL", { day: "numeric", month: "long" }));
        g.innerHTML =
          '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="11" class="lux-yw-halo"/>' +
          '<text x="' + x.toFixed(1) + '" y="' + (y + 4.2).toFixed(1) + '" text-anchor="middle" font-size="12">' + (ev.icon || "✨") + "</text>";
        var evMonth = heMonthOf(luxParseDate(ev.date));
        evNodes.push({ g: g, month: evMonth, x: x, y: y, ang: ang });
        var c = g;
        c.addEventListener("click", function (e) {
          e.stopPropagation();
          // לחיצה ראשונה על חודש צפוף — קודם מרחפים ומגדילים את כל אייקוני החודש
          if (zoomedMonth !== evMonth && !e.luxKey) { zoomMonth(evMonth); return; }
          var info = overlay.querySelector("#lux-yw-info");
          var dateStr = luxParseDate(ev.date).toLocaleDateString("he-IL", { day: "numeric", month: "long" });
          // חג רב-יומי מאוחד — מציגים את כל הטווח שלו
          if (ev.until && ev.until !== ev.date) {
            dateStr += " – " + luxParseDate(ev.until).toLocaleDateString("he-IL", { day: "numeric", month: "long" });
          }
          var heb = "";
          try { heb = typeof window.getHebrewDateString === "function" ? window.getHebrewDateString(luxParseDate(ev.date)) : ""; } catch (e) {}
          // ימים עד האירוע לפי ימים קלנדריים: היום → "היום", מחר → "מחר", שעבר → בלי (עד 10/2026 "בעוד 0/-1 ימים", census א22/א30)
          var _t0 = new Date(); _t0.setHours(0, 0, 0, 0);
          var _dd = Math.round((luxParseDate(ev.date) - _t0) / 86400000);
          var _when = _dd === 0 ? " · היום" : _dd === 1 ? " · מחר" : _dd > 1 ? " · בעוד " + _dd + " ימים" : "";
          info.innerHTML =
            '<div class="lux-yw-evname">' + (ev.icon || "✨") + " " + ev.name + "</div>" +
            '<div style="color:rgba(191,219,254,0.8);font-size:0.8rem;">' + dateStr + (heb ? " · " + heb : "") + _when + '</div>' +
            '<div class="lux-yw-ctas">' +
              '<button type="button" id="lux-yw-goto">פתח בלוח המועדים ↓</button>' +
              '<button type="button" id="lux-yw-cal">📅 פתח בלוח השנה</button>' +
            '</div>';
          // הנעה לפעולה שנייה: פתיחת הלוח החודשי בחודש של המועד + הדגשת היום.
          // חייבים לחכות שהגלגל באמת הוסר (הסגירה עוברת דרך history.back() אסינכרוני) —
          // פתיחת מודאל לפני שה-popstate הגיע הייתה גורמת לו להיסגר מיד.
          info.querySelector("#lux-yw-cal").addEventListener("click", function () {
            var dateStr = ev.date;
            luxModalClose("lux-year-wheel");
            var t0 = Date.now();
            (function waitGone() {
              if (document.getElementById("lux-year-wheel") && Date.now() - t0 < 1600) { setTimeout(waitGone, 40); return; }
              setTimeout(function () {
                if (typeof window.openCalendarAt === "function") window.openCalendarAt(dateStr, { openDay: true });
                else if (typeof window.openCalendar === "function") window.openCalendar();
              }, 80);
            })();
          });
          info.querySelector("#lux-yw-goto").addEventListener("click", function () {
            luxModalClose("lux-year-wheel");
            setTimeout(function () {
              var cards = document.querySelectorAll("#resultsGrid .event-card h3");
              for (var j = 0; j < cards.length; j++) {
                // חג מאוחד ("סוכות") מוצא את הכרטיס של יומו הראשון ("סוכות א׳")
                if (cards[j].textContent.trim().indexOf(ev.name) === 0) {
                  var card = cards[j].closest(".event-card");
                  // כרטיסים רחוקים לא נפרסים (content-visibility) — בלי זה הגלילה מחושבת לפי גובה משוער ומחטיאה
                  var grid = document.getElementById("resultsGrid");
                  if (grid) grid.classList.add("cv-off");
                  card.classList.add("lux-in");
                  card.scrollIntoView({ behavior: "smooth", block: "center" });
                  card.classList.remove("lux-card-flash");
                  void card.offsetWidth;
                  card.classList.add("lux-card-flash");
                  break;
                }
              }
            }, 180);
          });
        });
        // מקלדת/מקשי טלפון — פותח את החג ישר, בלי שלב הזום (שמזיז את האייקון ומאבד את הפוקוס)
        c.addEventListener("keydown", function (e) {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          var ke = new MouseEvent("click", { bubbles: true, cancelable: true });
          ke.luxKey = true;
          c.dispatchEvent(ke);
        });
        svg.appendChild(c);
      });
      overlay.querySelector(".lux-yw-close").addEventListener("click", function () { luxModalClose("lux-year-wheel"); });
      overlay.addEventListener("click", function (e) {
        // בזמן זום חודשי — לחיצה בכל מקום אחר קודם מחזירה את האייקונים למקומם
        if (zoomedMonth && !e.target.closest(".lux-yw-evt") && !e.target.closest("#lux-yw-info")) {
          unzoomAll();
          return;
        }
        if (e.target === overlay) luxModalClose("lux-year-wheel");
      });
      document.body.appendChild(overlay);
      // כפתור "חזור" בטלפון סוגר את הגלגל במקום לצאת מהאפליקציה
      luxModalOpen("lux-year-wheel");

    }
    // חשיפה גלובלית — פריט "גלגל השנה" בסרגל הניווט התחתון
    window.luxOpenYearWheel = openWheel;
    // כפתור עגול צף מתחת לכפתור הירח (בקשת משתמש 09/2026) — ממוקם ע"י CSS אבסולוטי בהירו
    var hero = document.getElementById("hero-section");
    var calBtn = document.getElementById("btn-open-calendar");
    if (!hero || !calBtn) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "lux-year-wheel-btn";
    b.setAttribute("aria-label", "גלגל השנה — כל מועדי השנה במבט אחד");
    b.title = "גלגל השנה 🎡";
    b.textContent = "🎡";
    b.addEventListener("click", openWheel);
    hero.appendChild(b);
    // מוסתר עד שהדשבורד נטען — כמו שאר הכפתורים
    b.style.display = "none";
    var vis = setInterval(function () {
      if (!calBtn.classList.contains("hidden") && calBtn.style.display !== "none") {
        b.style.display = "";
        clearInterval(vis);
      }
    }, 800);
  });

  /* ── 15. ברכת שלום חכמה ────────────────────────────────────────── */
  // התאריך העברי לתצוגה: היממה העברית מתחלפת בצאת הכוכבים, לא בחצות
  function luxHebDateStr() {
    var d = new Date();
    try {
      // צאת הכוכבים של היום עצמו (_prayerZman — לפי התאריך, גם בדף שנשאר פתוח מיום קודם). עד 10/2026
      // ההשוואה הייתה לצאת של יום הטעינה, ומחצות עד הצאת התאריך הקדים ביום (census א19)
      var tz0 = typeof window._prayerZman === "function" ? window._prayerZman(new Date(), "tzeit7083deg") : null;
      var z = window._lastZData;
      var tzeit = tz0 ? tz0.getTime() : (z && z.times && z.times.tzeit7083deg ? new Date(z.times.tzeit7083deg).getTime() : null);
      if (tzeit !== null) {
        if (Date.now() > tzeit) d = new Date(Date.now() + 86400000);
      } else if (d.getHours() >= 20) {
        // אין עדיין נתוני זמנים — קירוב: אחרי 20:00 כבר ודאי אחרי צאת הכוכבים בארץ
        d = new Date(Date.now() + 86400000);
      }
    } catch (e) {}
    try {
      return typeof window.getHebrewDateString === "function" ? window.getHebrewDateString(d) : "";
    } catch (e) { return ""; }
  }
  safe("greeting", function () {
    var h1 = document.querySelector("#hero-section h1");
    if (!h1) return;
    var h = new Date().getHours();
    var day = new Date().getDay();
    var greet = h >= 5 && h < 12 ? "☀️ בוקר טוב" : h >= 12 && h < 17 ? "🌤️ צהריים טובים" : h >= 17 && h < 21 ? "🌆 ערב טוב" : "🌙 לילה טוב";
    if (day === 5 && h >= 12) greet = "🕯️ שבת שלום";
    if (day === 6) greet = "✨ שבוע טוב";
    // index.html מכיל שומר-מקום ריק #lux-greeting לפני הכותרת — ממלאים אותו
    // במקום להזריק אלמנט חדש (הזרקה אחרי הציור הראשון הזיזה את הכותרת = CLS)
    var el = document.getElementById("lux-greeting");
    var preplaced = !!el;
    if (!el) {
      el = document.createElement("div");
      el.id = "lux-greeting";
    }
    function paint(force) {
      var heb = luxHebDateStr();
      var base = greet + (heb ? ' · <span class="lux-greet-date">' + heb + "</span>" : "");
      // ציור מחדש רק כשמשהו השתנה — כתיבת innerHTML זהה כל 1.5 שניות מרצדת בנייד
      if (!force && el.__luxGreetBase === base) return;
      el.__luxGreetBase = base;
      el.innerHTML = base;
      // עיטור השם האישי מוחל אחרי כל ציור מחדש (מוגדר בפיצ'ר personalName)
      if (window.__luxNameDecorate) window.__luxNameDecorate(el);
    }
    paint();
    if (!preplaced) {
      h1.insertAdjacentElement("beforebegin", el);
    } else {
      // שומר-המקום כבר סיים את אנימציית הכניסה בזמן הטעינה — מנגנים אותה שוב עם הטקסט
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.animation = "";
    }
    // ביטחון: אנימציית הכניסה (lux-rise) קופאת אם ציר האנימציות מושהה
    // (רקע/PWA מוקפא) והברכה נשארת שקופה — משלימים אותה ידנית אחרי החלון
    setTimeout(function () {
      if (parseFloat(getComputedStyle(el).opacity) < 0.95) {
        el.style.opacity = "1";
        el.style.animation = "none";
        try {
          el.getAnimations().forEach(function (a) {
            try { a.finish(); } catch (e1) { try { a.cancel(); } catch (e2) {} }
          });
        } catch (e) {}
      }
    }, 1300);
    window.addEventListener("lux-name-changed", function () { paint(true); });
    // עדכון כשנתוני הזמנים מגיעים (התאריך עשוי להתקדם ביום אחרי צאת הכוכבים)
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      paint();
      if ((window._lastZData && window._lastZData.times) || tries > 20) clearInterval(t);
    }, 1500);
    // ובכל רבע שעה — למקרה שצאת הכוכבים עוברת בזמן שהדף פתוח
    setInterval(paint, 15 * 60000);
  });

  /* ── 16. מצב שבת אוטומטי (הספירה לאחור נשארת!) ─────────────────── */
  safe("shabbatMode", function () {
    var banner = null;
    function ensureBanner() {
      if (banner) return;
      var wrap = document.getElementById("shabbat-countdown-wrap");
      if (!wrap) return;
      banner = document.createElement("div");
      banner.id = "lux-shabbat-banner";
      var isChag = /חג/.test((document.getElementById("countdown-event-type") || {}).textContent || "");
      banner.innerHTML =
        '<div class="lux-sb-candles">🕯️🕯️</div>' +
        '<div class="lux-sb-title">' + (isChag ? "חג שמח" : "שבת שלום") + "</div>";
      wrap.insertAdjacentElement("beforebegin", banner);
    }
    function check() {
      var disp = document.getElementById("countdown-display");
      var type = document.getElementById("countdown-event-type");
      if (!disp || !type) return;
      var txt = (disp.textContent || "").trim();
      var m = txt.match(/^(\d+):(\d{2}):(\d{2})$/);
      var isEntry = /כניסת/.test(type.textContent || "");
      var mins = m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
      var on = isEntry && mins !== null && mins < 30;
      if (on) ensureBanner();
      document.body.classList.toggle("lux-shabbat", !!on);
    }
    setInterval(check, 20000);
    setTimeout(check, 4000);
  });

  /* ── 17. פנינה יומית ───────────────────────────────────────────── */
  safe("dailyPearl", function () {
    var PEARLS = [
      { t: "אֵיזֶהוּ עָשִׁיר? הַשָּׂמֵחַ בְּחֶלְקוֹ", s: "פרקי אבות ד, א" },
      { t: "אִם אֵין אֲנִי לִי, מִי לִי? וּכְשֶׁאֲנִי לְעַצְמִי, מָה אֲנִי?", s: "פרקי אבות א, יד" },
      { t: "עַל שְׁלֹשָׁה דְבָרִים הָעוֹלָם עוֹמֵד: עַל הַתּוֹרָה וְעַל הָעֲבוֹדָה וְעַל גְּמִילוּת חֲסָדִים", s: "פרקי אבות א, ב" },
      { t: "אֵיזֶהוּ חָכָם? הַלּוֹמֵד מִכָּל אָדָם", s: "פרקי אבות ד, א" },
      { t: "אֵיזֶהוּ גִבּוֹר? הַכּוֹבֵשׁ אֶת יִצְרוֹ", s: "פרקי אבות ד, א" },
      { t: "וֶהֱוֵי מְקַבֵּל אֶת כָּל הָאָדָם בְּסֵבֶר פָּנִים יָפוֹת", s: "פרקי אבות א, טו" },
      { t: "לֹא עָלֶיךָ הַמְּלָאכָה לִגְמֹר, וְלֹא אַתָּה בֶן חוֹרִין לִבָּטֵל מִמֶּנָּה", s: "פרקי אבות ב, טז" },
      { t: "עוֹלָם חֶסֶד יִבָּנֶה", s: "תהילים פט, ג" },
      { t: "זֶה הַיּוֹם עָשָׂה ה' נָגִילָה וְנִשְׂמְחָה בוֹ", s: "תהילים קיח, כד" },
      { t: "טוֹב לְהֹדוֹת לַה' וּלְזַמֵּר לְשִׁמְךָ עֶלְיוֹן", s: "תהילים צב, ב" },
      { t: "אַל תִּסְתַּכֵּל בַּקַּנְקַן, אֶלָּא בְּמַה שֶּׁיֶּשׁ בּוֹ", s: "פרקי אבות ד, כ" },
      { t: "יְהִי כְבוֹד חֲבֵרְךָ חָבִיב עָלֶיךָ כְּשֶׁלָּךְ", s: "פרקי אבות ב, י" },
      { t: "בְּמָקוֹם שֶׁאֵין אֲנָשִׁים, הִשְׁתַּדֵּל לִהְיוֹת אִישׁ", s: "פרקי אבות ב, ה" },
      { t: "כָּל יִשְׂרָאֵל עֲרֵבִים זֶה בָּזֶה", s: "שבועות לט ע\"א" },
      { t: "גָּדוֹל הַשָּׁלוֹם, שֶׁכָּל הַתּוֹרָה נִתְּנָה לַעֲשׂוֹת שָׁלוֹם בָּעוֹלָם", s: "רמב\"ם, חנוכה ד, יד" },
      { t: "הַיּוֹם קָצָר וְהַמְּלָאכָה מְרֻבָּה... וּבַעַל הַבַּיִת דּוֹחֵק", s: "פרקי אבות ב, טו" },
      { t: "עֲשֵׂה לְךָ רַב, וּקְנֵה לְךָ חָבֵר", s: "פרקי אבות א, ו" },
      { t: "מִצְוָה גּוֹרֶרֶת מִצְוָה", s: "פרקי אבות ד, ב" },
      { t: "כָּל הַמְקַיֵּם נֶפֶשׁ אַחַת — כְּאִלּוּ קִיֵּם עוֹלָם מָלֵא", s: "סנהדרין ד, ה" },
      { t: "וְאָהַבְתָּ לְרֵעֲךָ כָּמוֹךָ", s: "ויקרא יט, יח" },
      { t: "טוֹב שֵׁם מִשֶּׁמֶן טוֹב", s: "קהלת ז, א" }
    ];
    var main = document.getElementById("main-content");
    var nav = main ? main.querySelector("nav") : null;
    if (!main || !nav) return;
    // היום בשנה לפי רכיבי התאריך המקומי — בשעון קיץ הפנינה התחלפה ב-01:00 ולא בחצות (census א3)
    var _pn = new Date();
    var doy = Math.round((Date.UTC(_pn.getFullYear(), _pn.getMonth(), _pn.getDate()) - Date.UTC(_pn.getFullYear(), 0, 0)) / 86400000);
    var p = PEARLS[doy % PEARLS.length];
    var el = document.createElement("aside");
    el.id = "lux-pearl";
    el.setAttribute("aria-label", "פנינה יומית");
    el.innerHTML =
      '<p class="lux-pearl-text">"' + p.t + '"</p>' +
      '<p class="lux-pearl-src">— ' + p.s + "</p>";
    nav.insertAdjacentElement("afterend", el);
  });

  /* ── 18. שיתוף זמני היום כתמונה ────────────────────────────────── */
  safe("shareZmanim", function () {
    var heading = document.querySelector('#halacha-banner h2[data-i18n-key="zmanim"]');
    if (!heading) return;
    var tools = document.createElement("span");
    tools.className = "lux-zmanim-tools";
    tools.innerHTML =
      '<button type="button" id="lux-share-zmanim">📤 שתף</button>' +
      '<button type="button" id="lux-print-zmanim">🖨️ הדפס</button>';
    heading.appendChild(tools);
    // ריפוי-עצמי: אם משהו ניתק את הכפתורים מהכותרת (בעבר applyTranslations של
    // script.js מחק את ילדי ה-h2 בכל רינדור של רשימת האירועים — "הכפתורים נעלמו
    // עד רענון") — מחברים מחדש את אותו צומת (המאזינים שלו נשמרים).
    var banner = document.getElementById("halacha-banner") || heading.parentElement;
    function ensureTools() {
      if (tools.isConnected) return;
      var h = document.querySelector('#halacha-banner h2[data-i18n-key="zmanim"]');
      if (h) h.appendChild(tools);
    }
    window.__luxEnsureZmanimTools = ensureTools;
    try {
      if (banner && window.MutationObserver) {
        new MutationObserver(function () { ensureTools(); }).observe(banner, { childList: true, subtree: true });
      }
    } catch (e) {}
    document.addEventListener("visibilitychange", function () { if (!document.hidden) ensureTools(); });
    setInterval(ensureTools, 3000);

    function collectZmanim() {
      var out = [];
      document.querySelectorAll("#zmanim-details > div[data-zman-key]").forEach(function (c) {
        var l = c.querySelector("span:first-child"), v = c.querySelector("span[dir='ltr']");
        if (l && v && v.textContent.trim() !== "--:--") out.push({ l: l.textContent.trim(), v: v.textContent.trim() });
      });
      return out;
    }
    function headerInfo() {
      var city = localStorage.getItem("moadim_city_name") || "";
      var heb = "";
      // התאריך העברי מתחלף בצאת, כמו בשאר הדף (census א25)
      try { heb = luxHebDateStr(); } catch (e) {}
      var greg = new Date().toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
      return { city: city, heb: heb, greg: greg };
    }

    document.getElementById("lux-share-zmanim").addEventListener("click", function (ev) {
      ev.stopPropagation();
      var items = collectZmanim();
      if (!items.length) return;
      var info = headerInfo();
      var W = 1080, H = 1350;
      var cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      var ctx = cv.getContext("2d");
      // רקע
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#050b1a"); g.addColorStop(0.55, "#0c1530"); g.addColorStop(1, "#16233f");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // זוהר זהב
      var rg = ctx.createRadialGradient(W / 2, 0, 60, W / 2, 0, 700);
      rg.addColorStop(0, "rgba(232,193,90,0.16)"); rg.addColorStop(1, "rgba(232,193,90,0)");
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      // מסגרת
      ctx.strokeStyle = "rgba(224,183,79,0.65)"; ctx.lineWidth = 5;
      ctx.strokeRect(40, 40, W - 80, H - 80);
      ctx.strokeStyle = "rgba(224,183,79,0.3)"; ctx.lineWidth = 1.5;
      ctx.strokeRect(56, 56, W - 112, H - 112);
      ctx.textAlign = "center"; ctx.direction = "rtl";
      // כותרות
      ctx.fillStyle = "#f2d98a";
      ctx.font = "900 76px 'Frank Ruhl Libre', serif";
      ctx.fillText("זמני היום", W / 2, 175);
      ctx.fillStyle = "#dbe7ff";
      ctx.font = "700 40px Assistant, sans-serif";
      ctx.fillText(info.heb, W / 2, 245);
      ctx.fillStyle = "rgba(191,219,254,0.75)";
      ctx.font = "600 32px Assistant, sans-serif";
      ctx.fillText(info.greg + (info.city ? " · " + info.city : ""), W / 2, 298);
      // קו
      ctx.strokeStyle = "rgba(224,183,79,0.5)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(200, 340); ctx.lineTo(W - 200, 340); ctx.stroke();
      // זמנים
      var rows = items.slice(0, 14);
      var y0 = 410, rh = Math.min(64, (H - 520) / rows.length);
      rows.forEach(function (it, i) {
        var y = y0 + i * rh;
        ctx.textAlign = "right";
        ctx.fillStyle = "#e8eefc";
        ctx.font = "700 36px Assistant, sans-serif";
        ctx.fillText(it.l, W - 150, y);
        ctx.textAlign = "left";
        ctx.fillStyle = "#f2d98a";
        ctx.font = "800 38px Assistant, sans-serif";
        ctx.fillText(it.v, 150, y);
        ctx.strokeStyle = "rgba(148,180,255,0.12)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(150, y + rh / 3); ctx.lineTo(W - 150, y + rh / 3); ctx.stroke();
      });
      // פוטר
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(242,217,138,0.85)";
      ctx.font = "800 34px Assistant, sans-serif";
      ctx.fillText("✡ הלוח היהודי", W / 2, H - 130);
      ctx.fillStyle = "rgba(191,219,254,0.6)";
      ctx.font = "600 26px Assistant, sans-serif";
      ctx.fillText("jewishcalendar.co.il", W / 2, H - 85);

      cv.toBlob(function (blob) {
        if (!blob) return;
        var file = new File([blob], "zmanim.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: "זמני היום" }).catch(function () {});
        } else {
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "zmanim.png";
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        }
      }, "image/png");
    });

    /* ── 19. לוח זמנים להדפסה ── */
    document.getElementById("lux-print-zmanim").addEventListener("click", function (ev) {
      ev.stopPropagation();
      var items = collectZmanim();
      if (!items.length) return;
      var info = headerInfo();
      var old = document.getElementById("lux-print-sheet");
      if (old) old.remove();
      var sheet = document.createElement("div");
      sheet.id = "lux-print-sheet";
      var shabbatEnter = (document.getElementById("shabbat-enter") || {}).textContent || "";
      var shabbatExit = (document.getElementById("shabbat-exit") || {}).textContent || "";
      var extra = "";
      if (shabbatEnter && shabbatEnter !== "--:--") {
        // שורת היציאה רק כשיש לה זמן (לא "--:--", census א24)
        extra = "<tr><td>🕯️ כניסת שבת</td><td>" + shabbatEnter + "</td></tr>" +
                (shabbatExit && shabbatExit !== "--:--" ? "<tr><td>✨ יציאת שבת</td><td>" + shabbatExit + "</td></tr>" : "");
      }
      sheet.innerHTML =
        '<div class="lux-pr-title">✡ זמני היום ✡</div>' +
        '<div class="lux-pr-sub">' + info.heb + " · " + info.greg + (info.city ? " · " + info.city : "") + "</div>" +
        "<table><tbody>" +
        items.map(function (it) { return "<tr><td>" + it.l + "</td><td>" + it.v + "</td></tr>"; }).join("") +
        extra +
        "</tbody></table>" +
        '<div class="lux-pr-foot">הופק ע"י הלוח היהודי · jewishcalendar.co.il</div>';
      document.body.appendChild(sheet);
      window.print();
    });
  });

  /* ── 20. משיכה לרענון במובייל ──────────────────────────────────── */
  safe("pullToRefresh", function () {
    if (!("ontouchstart" in window)) return;
    var ind = document.createElement("div");
    ind.id = "lux-ptr";
    ind.innerHTML = '<svg viewBox="0 0 512 512" fill="none"><path d="M256 112L371 312H141Z" stroke="#f2d98a" stroke-width="34" stroke-linejoin="round"/><path d="M256 400L371 200H141Z" stroke="#f2d98a" stroke-width="34" stroke-linejoin="round"/></svg>';
    document.body.appendChild(ind);
    var startY = null, startT = 0, pulling = false, THRESH = 110;
    // (09/2026, סבב 6) רענון רק ממשיכה מכוונת בדף שכבר "נח" בראש — לא מהמשך של גלילה מהירה
    // למעלה. עד עכשיו: מי שגלל מהר מלמטה למעלה, והחלקה נוספת התחילה ברגע שהדף הגיע לראש,
    // קיבל טעינה מחדש של כל האתר ("כל המסך מהבהב, הכרטיסים נעלמים וחוזרים"). עכשיו: אין
    // רענון אם הדף זז בחצי השנייה שלפני המגע, וההחלקה צריכה להיות משיכה (לא הטלה מהירה)
    var lastScrollAt = 0;
    window.addEventListener("scroll", function () { lastScrollAt = performance.now(); }, { passive: true });
    // האם מותר למשוך-לרענון מנקודת המגע הזו?
    // חשוב: כשמודאל פתוח script.js נועל את הגוף (position:fixed) ואז
    // window.scrollY תמיד 0 — לכן חובה לבדוק את מצב הגוף ואת נתיב המגע.
    function ptrAllowed(target) {
      if (window.scrollY > 0) return false;
      var bs = document.body.style;
      if (bs.position === "fixed" || bs.overflow === "hidden") return false;
      // שכבות-על של lux שאינן נועלות את הגוף
      if (document.querySelector(".lux-sheet-overlay, #lux-year-wheel, #lux-nav-editor, #hilulot-modal, #hilulot-cal-modal, #moad-torah-modal, #shabbat-info-modal, #lux-selichot-reader, #lux-tour-overlay")) return false;
      // כל גלילה פנימית או שכבה קבועה בנתיב המגע — לא מרעננים
      var el = target;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.nodeType === 1) {
          var cs;
          try { cs = getComputedStyle(el); } catch (err) { cs = null; }
          if (cs) {
            if (el.scrollHeight > el.clientHeight + 4 &&
                (cs.overflowY === "auto" || cs.overflowY === "scroll")) return false;
            if (cs.position === "fixed") return false;
          }
        }
        el = el.parentElement;
      }
      return true;
    }
    document.addEventListener("touchstart", function (e) {
      if (performance.now() - lastScrollAt > 600 && ptrAllowed(e.target)) {
        startY = e.touches[0].clientY;
        startT = performance.now();
        pulling = true;
      } else pulling = false;
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!pulling || startY === null) return;
      var dy = e.touches[0].clientY - startY;
      if (dy > 25 && window.scrollY <= 0) {
        ind.style.top = Math.min(28, -64 + dy * 0.55) + "px";
      }
    }, { passive: true });
    document.addEventListener("touchend", function (e) {
      if (!pulling || startY === null) return;
      var dy = e.changedTouches[0].clientY - startY;
      // הטלה מהירה (פחות מ-0.3 שנ' מהמגע לעזיבה) היא גלילה, לא משיכה — רענון רק ממשיכה מכוונת
      var pullOk = performance.now() - startT > 300;
      if (dy > THRESH && pullOk && window.scrollY <= 0) {
        ind.style.top = "28px";
        ind.classList.add("lux-ptr-spin");
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
        setTimeout(function () { location.reload(); }, 550);
      } else {
        ind.style.top = "-64px";
      }
      startY = null; pulling = false;
    }, { passive: true });
    // מגע שבוטל (שיחה נכנסת, מחווה של המערכת) — המחוון חוזר למקומו ולא נתקע חצי משוך (census א49ד)
    document.addEventListener("touchcancel", function () {
      if (!pulling && startY === null) return;
      ind.style.top = "-64px";
      startY = null; pulling = false;
    }, { passive: true });
  });

  /* ── 21. רצף לימוד ─────────────────────────────────────────────── */
  safe("streak", function () {
    var KEY = "lux_streak";
    function localIso(d) {
      // תאריך מקומי (לא UTC) — אחרי חצות לילה בישראל toISOString עדיין ביום הקודם
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function today() { return localIso(new Date()); }
    // קריאה מוגנת: ערך פגום (מספר, מערך, מחרוזת, שדות שגויים) — איפוס. עד 10/2026 ערך כמו 5
    // זרק ב-record() (השמת שדה על מספר ב-strict), ותהילים/בן איש חי/חוק לישראל/הספרייה לא נפתחו
    function get() {
      var s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
      if (!s || typeof s !== "object" || Array.isArray(s)) return { last: null, count: 0 };
      var count = typeof s.count === "number" && isFinite(s.count) && s.count > 0 ? Math.floor(s.count) : 0;
      var last = typeof s.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.last) ? s.last : null;
      return { last: last, count: last ? count : 0 };
    }
    // שקט בכוונה (census א66): נשמר בכל טעינה — הודעת "אחסון מלא" בכל כניסה תהיה מטרד
    function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    /* ── ימים "מוגנים" שאינם שוברים רצף: שישי, שבת, חגים וצומות ──
       מקור ראשי: לוח שנתי מ-Hebcal (window._luxHolidayDates — יום טוב/תענית);
       גיבוי בלתי-תלוי-רשת: חישוב עברי עם Intl (ca-hebrew). */
    var _hebFmt = null;
    function hebDate(d) {
      try {
        if (!_hebFmt) _hebFmt = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric" });
        var parts = _hebFmt.formatToParts(d), m = "", day = 0;
        parts.forEach(function (p) { if (p.type === "month") m = p.value; if (p.type === "day") day = parseInt(p.value, 10); });
        return { m: m, d: day };
      } catch (e) { return null; }
    }
    function isHolidayIntl(d) {
      var h = hebDate(d);
      if (!h) return false;
      var m = h.m, day = h.d, wd = d.getDay();
      if (/^Tishri/.test(m)) {
        if (day <= 2 || day === 10 || (day >= 15 && day <= 22)) return true;          // ר"ה, יו"כ, סוכות-שמח"ת
        if (day === 3 || (day === 4 && wd === 0)) return true;                        // צום גדליה (כולל נדחה)
      }
      if (/^Tevet/.test(m) && day === 10) return true;                                // עשרה בטבת
      if (/^Adar( II)?$/.test(m) && (day === 13 || day === 14 || day === 15 || (day === 11 && wd === 4))) return true; // תענית אסתר (כולל מוקדם), פורים ושושן
      if (/^Nisan/.test(m) && day >= 15 && day <= 21) return true;                    // פסח
      // תענית בכורות — ערב פסח (וכשחל בשבת: הוקדמה לחמישי י"ב) — כמו במפה של Hebcal (subcat "fast").
      // בלעדיה הבדיקה הראשונה בטעינה (לפני שהמפה נבנתה) שברה רצף של מי שלמד לפני ערב פסח
      if (/^Nisan/.test(m) && (day === 14 || (day === 12 && wd === 4))) return true;
      if (/^Sivan/.test(m) && day === 6) return true;                                 // שבועות
      if (/^Tamuz/.test(m) && (day === 17 || (day === 18 && wd === 0))) return true;  // י"ז בתמוז (כולל נדחה)
      if (/^Av/.test(m) && (day === 9 || (day === 10 && wd === 0))) return true;      // ט' באב (כולל נדחה)
      return false;
    }
    function isProtectedDay(d) {
      var wd = d.getDay();
      if (wd === 5 || wd === 6) return true; // שישי ושבת
      try { if (window._luxHolidayDates && window._luxHolidayDates[localIso(d)]) return true; } catch (e) {}
      return isHolidayIntl(d);
    }
    // האם בין יום הלימוד האחרון להיום פוספס יום רגיל (לא מוגן)?
    function gapBroken(lastIso) {
      if (!lastIso) return false;
      var t = today();
      if (lastIso >= t) return false;
      var d = new Date(lastIso + "T12:00:00");
      for (var i = 0; i < 400; i++) {
        d.setDate(d.getDate() + 1);
        var iso = localIso(d);
        if (iso >= t) return false; // הגענו להיום — כל הימים שפוספסו היו מוגנים
        if (!isProtectedDay(d)) return true;
      }
      return true;
    }
    function record() {
      var s = get();
      var t = today();
      if (s.last === t) return s;
      // הרצף נמשך אם לא פוספס יום רגיל (שישי/שבת/חג/צום אינם שוברים)
      s.count = (s.last && s.count > 0 && !gapBroken(s.last)) ? s.count + 1 : 1;
      s.last = t;
      save(s);
      renderPill();
      if (s.count > 1 && s.count % 7 === 0) luxConfetti();
      return s;
    }
    // איפוס בכניסה לאפליקציה: מעל 24 שעות בלי כניסה ללימוד (ולא בגלל ימים מוגנים) — הרצף מתאפס
    function enforceGap() {
      var s = get();
      if (s.count > 0 && s.last && s.last !== today() && gapBroken(s.last)) {
        s.count = 0;
        s.last = null;
        save(s);
        var el = document.getElementById("lux-streak");
        if (el) el.remove();
      }
    }
    function renderPill() {
      var s = get();
      var el = document.getElementById("lux-streak");
      if (s.count < 2) { if (el) el.remove(); return; }
      if (!el) {
        var host = document.querySelector("#halacha-banner .border-t");
        if (!host) return;
        el = document.createElement("div");
        el.id = "lux-streak";
        host.insertAdjacentElement("beforebegin", el);
      }
      // כתיבה רק בשינוי — רץ גם בכל חזרה לאפליקציה; innerHTML זהה = ציור מחדש מיותר באותו רגע
      var html = "🔥 רצף לימוד: <b>" + s.count + " ימים</b>";
      if (el.innerHTML !== html) el.innerHTML = html;
      // כל המקורות שנספרים (record): תהילים, דף יומי, חוק לישראל, בן איש חי והספרייה (census א47)
      el.title = "נכנסת ללימוד (תהילים / דף יומי / חוק לישראל / בן איש חי / ספרים) " + s.count + " ימים ברצף";
    }
    // מעקב: תהילים, ספרים, ודף יומי/חוק לישראל
    ["openTehillimPage", "openBenIshHaiPage", "openChokLeIsraelModal", "openSefarimNosafimPage"].forEach(function (fn) {
      if (typeof window[fn] === "function") {
        var orig = window[fn];
        // כשל ברישום הרצף לעולם לא חוסם את פתיחת הלימוד עצמו
        window[fn] = function () {
          // בניית אינדקס החיפוש לבד (openSefarimNosafimPage("__index") — חיפוש חכם, בלי חלון) אינה יום לימוד
          var indexOnly = fn === "openSefarimNosafimPage" && arguments[0] === "__index";
          if (!indexOnly) { try { record(); } catch (e) {} }
          return orig.apply(this, arguments);
        };
      }
    });
    var daf = document.getElementById("daf-yomi-link");
    if (daf) daf.addEventListener("click", function () { try { record(); } catch (e) {} });
    // בדיקת האיפוס רצה גם אחרי שנתוני Hebcal נטענים (הם מגיעים כמה שניות אחרי הטעינה)
    enforceGap();
    setTimeout(function () { enforceGap(); renderPill(); }, 3000);
    setTimeout(enforceGap, 12000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { enforceGap(); renderPill(); } });
  });

  /* ── 22. קיצורי PWA וקישורים ישירים (?open=...) ────────────────────
     מקורות: קיצורי הדרך של האפליקציה (לחיצה ארוכה על הסמל), פוש העומר,
     והווידג'טים של אפליקציית האנדרואיד — כל לחיצה בווידג'ט פותחת את האפליקציה
     בכתובת /?open=<יעד>&src=widget (android/.../widget). יעד שלא מוכר — דף הבית.
     הפרמטרים יורדים מהכתובת לפני הפתיחה, כך שרענון לא פותח את החלון שוב. */
  safe("shortcuts", function () {
    var m = location.search.match(/[?&]open=(\w+)/);
    if (!m) return;
    var target = m[1];
    function qp(name) {
      var r = location.search.match(new RegExp("[?&]" + name + "=([^&]+)"));
      return r ? decodeURIComponent(r[1]) : null;
    }
    var ch = parseInt(qp("ch"), 10) || 0, verse = parseInt(qp("v"), 10) || 0, planId = qp("plan"), dateArg = qp("d");
    try { history.replaceState(history.state, "", location.pathname + location.hash); } catch (e) {}
    function prayer(id, he, en) {
      if (typeof window.openPrayer === "function") window.openPrayer(id, he, en);
    }
    function clickEl(id) {
      var el = document.getElementById(id);
      if (el) el.click();
    }
    var ACTIONS = {
      tehillim: function () {
        if (typeof window.openTehillimPage !== "function") return;
        window.openTehillimPage();
        // ?ch=<פרק>&v=<פסוק> — התהילים היומי (החלוקה החודשית) מתחיל בפרק הזה
        if (ch >= 1 && ch <= 150) setTimeout(function () {
          if (typeof window._tehillimOpenPsalm !== "function") return;
          window._tehillimOpenPsalm(ch);
          if (verse > 1) setTimeout(function () {
            var el = document.getElementById("psalm-" + ch + "-v" + verse);
            if (el) el.scrollIntoView({ block: "start" });
          }, 900);
        }, 250);
      },
      // ?open=calendar&d=YYYY-MM-DD — הווידג'ט "לוח שנה": לחיצה על יום פותחת את הלוח באותו חודש עם היום
      calendar: function () {
        var d = dateArg; // נקרא לפני ש-replaceState ניקה את הכתובת
        if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && typeof window.openCalendarAt === "function") window.openCalendarAt(d, { openDay: true });
        else if (typeof window.openCalendar === "function") window.openCalendar();
      },
      // ?open=omer — לחיצה על פוש תזכורת ספירת העומר (netlify/functions/omer-reminder.mjs) ועל הווידג'ט
      omer: function () { if (typeof window.openOmerModal === "function") window.openOmerModal(); },
      // תזכורת נר חנוכה (פוש מ-omer-reminder.mjs, 10/2026) — סדר ההדלקה של הלילה
      chanukah: function () { if (typeof window.openChanukahPage === "function") window.openChanukahPage(); },
      sefarim: function () { if (typeof window.openSefarimNosafimPage === "function") window.openSefarimNosafimPage(); },
      zmanim: function () {
        var z = document.getElementById("halacha-banner");
        if (z) z.scrollIntoView({ behavior: "smooth", block: "center" });
      },
      // ?open=compass — כפתור המצפן בווידג'ט "זמני היום" (אפליקציה 1.2.0, 25/10/2026)
      compass: function () { if (typeof window.openCompass === "function") window.openCompass(); },
      plan: function () {
        // ?open=plan&plan=<id> — פתיחת סדר לימוד מסוים (הקורא שלו)
        var ps = jget("lux_study_plans_v1", []);
        var has = planId && Array.isArray(ps) && ps.some(function (p) { return p && p.id === planId; });
        if (has && typeof window.luxOpenPlanReader === "function") window.luxOpenPlanReader(planId);
        else if (Array.isArray(ps) && ps.length && ps[0].id && typeof window.luxOpenPlanReader === "function") window.luxOpenPlanReader(ps[0].id);
        else if (typeof window.luxOpenPlanWizard === "function") window.luxOpenPlanWizard();
      },
      // ?open=plans — רק מביא לאזור "סדר הלימוד האישי שלי" בדף הבית (בלי לפתוח ספר),
      // ומשם בוחרים סדר ומתחילים ללמוד או בונים סדר חדש
      plans: function () {
        var row = document.getElementById("lux-plan-row");
        if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
      },
      daf: function () { clickEl("daf-yomi-link"); },
      chok: function () { if (typeof window.openChokLeIsraelModal === "function") window.openChokLeIsraelModal(); },
      shnayim: function () { clickEl("shnayim-mikra-link"); },
      shacharit: function () { prayer("shacharit", "תפילת שחרית", "Shacharit"); },
      mincha: function () { prayer("mincha", "תפילת מנחה", "Mincha"); },
      maariv: function () { prayer("maariv", "תפילת ערבית", "Maariv"); },
      bentching: function () { prayer("birkat-hamazon", "ברכת המזון", "Birkat Hamazon"); },
      meein: function () { prayer("al-hamichya", "ברכת מעין שלוש", "Al HaMichya"); },
      levana: function () { prayer("kiddush-levana", "ברכת לבנה", "Kiddush Levana"); },
      shabbat: function () { if (typeof window.openShabbatInfoModal === "function") window.openShabbatInfoModal(); },
      holiday: function () { if (typeof window.openMoadModal === "function") window.openMoadModal(); },
      hilula: function () { if (typeof window.openHilulotModal === "function") window.openHilulotModal(0); }
    };
    var run = ACTIONS[target];
    if (!run) return;
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      // הדשבורד לא עלה תוך 15 שנ' (רשת איטית) — פותחים בכל זאת; היעדים מטפלים בעצמם בנתונים חסרים (census א26)
      if (tries > 30) { clearInterval(t); try { run(); } catch (e) {} return; }
      var ready = document.getElementById("dashboard-state") && !document.getElementById("dashboard-state").classList.contains("hidden");
      if (!ready) return;
      clearInterval(t);
      setTimeout(function () { try { run(); } catch (e) {} }, 600);
    }, 500);
  });

  /* ── 22ב. גשר לאפליקציית האנדרואיד — הגדרות לווידג'טים (10/2026) ────
     הווידג'טים במסך הבית מחושבים בטלפון עצמו (KosherJava, אותן שיטות כמו
     computeKosherZmanim), אבל ההגדרות של המשתמש חיות כאן ב-localStorage של
     כרום. האפליקציה פותחת ערוץ PostMessage של TWA (כרום 115+, אימות
     delegate_permission/common.use_as_origin ב-assetlinks.json): היא שולחת
     "jc-widgets-hello" עם port, ואנחנו מחזירים דרכו JSON עם העיר, הנוסח, שיטת
     הזמנים, סדרי הלימוד וטבלת ההילולות — בחיבור, ובכל פעם שמשהו מהם משתנה.
     כרום מוסר את ה-port בהודעת פתיחה ריקה לחלון, שהמקור שלה הוא האפליקציה
     (android-app://jewishcalendar.co.il/il.co.jewishcalendar.twa — לא מקור האתר!), וההודעות
     של האפליקציה מגיעות דרך ה-port (לא לחלון). הודעת הפתיחה נתפסת בסקריפט קטן בראש
     index.html (window.__jcAppPort) — היא מגיעה לפני שהקובץ הזה נטען (נמדד באמולטור, 10/2026).
     בדפדפן רגיל ובמצב WebView אין ערוץ — הקוד פשוט לא עושה כלום. */
  safe("appBridge", function () {
    var port = null, lastSent = "", hilCache = null, timer = null;
    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function payload() {
      var c = (typeof window.getLocationCoords === "function") ? window.getLocationCoords() : null;
      if (!c || typeof c.lat !== "number") return null;
      var jer = typeof window.isInJerusalem === "function" && window.isInJerusalem(c.lat, c.lon);
      var isr = c.lat >= 29.4 && c.lat <= 33.5 && c.lon >= 34.2 && c.lon <= 35.9;
      if (!hilCache && typeof window._hilulotTable === "function") hilCache = window._hilulotTable();
      return {
        t: "sync",
        v: 1,
        loc: {
          // השם שמוצג בדף (עיר שנבחרה מהרשימה או שם המקום ב-GPS)
          name: (((document.getElementById("current-city-name") || {}).textContent) || "").trim() || lsGet("moadim_city_name", "") || "",
          lat: c.lat, lon: c.lon,
          elev: c.elevation || 0,
          tz: c.tzid || "Asia/Jerusalem"
        },
        // אותה הכרעה כמו computeKosherZmanim: 40 דק' בירושלים, 20 בארץ, 18 בחו"ל
        candle: jer ? 40 : isr ? 20 : 18,
        nusach: lsGet("moadim_nusach", "mizrahi"),
        method: String(lsGet("moadim_method", "MGA")).toUpperCase() === "GRA" ? "GRA" : "MGA",
        plans: (typeof window._luxPlansSummary === "function") ? window._luxPlansSummary() : [],
        hil: hilCache || null
      };
    }
    function send(force) {
      if (!port) return;
      try {
        var p = payload();
        if (!p) return;
        var j = JSON.stringify(p);
        if (!force && j === lastSent) return;
        port.postMessage(j);
        lastSent = j;
      } catch (e) {}
    }
    window.__appBridgeSync = function () { send(false); };
    // ה-port נתפס כבר בראש index.html (ההודעה מגיעה לפני שהקובץ הזה נטען) — ממשיכים ממנו,
    // וכל port חדש (טעינה חוזרת בתוך האפליקציה) מגיע דרך __jcOnAppPort
    function attach(p) {
      if (port && port !== p) { try { port.close(); } catch (e) {} }
      port = p;
      // "jc-widgets-hello" מהאפליקציה (דרך ה-port) — שולחים שוב את כל ההגדרות.
      // {"t":"caps","cal":1} — יכולות של גרסת האפליקציה (1.1.3+): סנכרון אוטומטי ליומן הטלפון —
      // בלוח החודשי כפתור הסנכרון מחליף את הורדת הקובץ (index.html: html.jc-cal-sync)
      port.onmessage = function (ev) {
        var d = ev && ev.data;
        if (d === "jc-widgets-hello") { send(true); return; }
        if (typeof d !== "string" || d.charAt(0) !== "{") return;
        try {
          var m = JSON.parse(d);
          // מעבר לאפליקציה החדשה (1.2.1, 11/2026): עותק מלא של ה-localStorage — האפליקציה שומרת אותו בקובץ, והגרסה
          // החדשה (React Native, אותה חבילה) מייבאת אותו פעם אחת אחרי העדכון. בכל פתיחה, כדי שהעותק יהיה עדכני
          if (m && m.t === "export-req") {
            var ls = {};
            try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); ls[k] = localStorage.getItem(k); } } catch (e4) {}
            port.postMessage(JSON.stringify({ t: "export", v: 1, src: "twa", at: Date.now(), ls: ls }));
            return;
          }
          if (m && m.t === "caps" && m.cal) {
            document.documentElement.classList.add("jc-cal-sync");
            try { sessionStorage.setItem("moadim_cal_sync", "1"); } catch (e2) {}
          }
          // rem (1.1.9+): תזכורת ביומן הטלפון מחלון היום בלוח החודשי (script.js _calReminderSubmit)
          if (m && m.t === "caps" && m.rem) {
            document.documentElement.classList.add("jc-rem");
            try { sessionStorage.setItem("moadim_rem", "1"); } catch (e3) {}
          }
        } catch (e) {}
      };
      // הנתונים של האתר (עיר, זמנים) עוד נטענים בפתיחה — שליחה מיידית, ושוב כשהדף התייצב
      send(true);
      setTimeout(function () { send(false); }, 4000);
      if (!timer) timer = setInterval(function () { if (!document.hidden) send(false); }, 15000);
    }
    window.__jcOnAppPort = attach;
    if (window.__jcAppPort) attach(window.__jcAppPort);
    document.addEventListener("visibilitychange", function () { if (document.hidden) send(false); });
  });

  /* ═══════════════════════════════════════════════════════════════
     LUX 4 — עזרי מודאל+היסטוריה, שם אישי, חיפוש-על, תזכורות, באנרים,
     מעקב תהילים, שמות לתפילה, יארצייטים, הישגים, נתוני ווידג'טים
     ═══════════════════════════════════════════════════════════════ */

  /* עזרי מודאל: שילוב עם ניהול כפתור "חזור" של האתר.
     luxModalOpen גם נועל את גלילת הרקע דרך המנגנון של script.js
     (position:fixed ששומר את מיקום הגלילה). האיזון מובטח: כל סגירה
     של פופאפ lux עוברת דרך popstate → removeModalById → unlockBodyScroll. */
  function luxModalOpen(id) {
    try { if (typeof window.pushModalState === "function") window.pushModalState(id); } catch (e) {}
    try { if (typeof window.lockBodyScroll === "function") window.lockBodyScroll(); } catch (e) {}
  }
  function luxModalClose(id) {
    try {
      if (typeof window._closePopupViaBack === "function") { window._closePopupViaBack(id); return; }
    } catch (e) {}
    var el = document.getElementById(id);
    if (el) el.remove();
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function jget(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "null");
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }
  // ספריא — דרך השליפה העמידה של script.js (ניסיון חוזר + נתיבים חלופיים), עם נפילה לבקשה רגילה
  function luxSefJson(url) {
    if (typeof window._sefariaJson === "function") return window._sefariaJson(url);
    return fetch(url).then(function (r) { return r.json(); });
  }
  function jset(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) {}
    // האחסון מלא (בד"כ מטמון הספרים sn-cache-*) — מפנים מקום ומנסים שוב,
    // אחרת נתונים חשובים (סדרי לימוד, רצפים) נעלמים בשקט
    try {
      var doomed = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && (k.indexOf("sn-cache-") === 0 || k.indexOf("lux_sef_cal_") === 0)) doomed.push(k);
      }
      doomed.slice(0, 80).forEach(function (k) { localStorage.removeItem(k); });
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e2) {
      if (typeof window.showToast === "function") window.showToast("⚠️ האחסון המקומי מלא — לא ניתן לשמור", "error", 3500);
      return false;
    }
  }
  // עוגן לכפתור שמוזרק להגדרות (census א49ג): הכפתור הקרוב בשרשרת שכבר קיים, ואם אף אחד —
  // "סידור כפתורי התפילות". עד 10/2026 כל כפתור נתלה רק בקודם לו, וכפתור אחד שחסר העלים את כל מה שאחריו
  function luxSettingsAnchor(ids) {
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) return el;
    }
    return document.querySelector('#settings-modal button[onclick="openPrayerOrderEditor()"]');
  }
  /* מודאל קלף גנרי — נסגר גם בכפתור "חזור" בטלפון */
  function luxSheet(id, innerHtml) {
    var old = document.getElementById(id);
    if (old) {
      // לחיצה כפולה מהירה (ghost-tap בנייד) — מתעלמים במקום לסגור-ולפתוח,
      // אחרת הפופאפ "מרצד" ונטען פעמיים
      if (Date.now() - (old.__luxOpenedAt || 0) < 600) return null;
      luxModalClose(id);
      return null;
    }
    var overlay = document.createElement("div");
    overlay.id = id;
    overlay.__luxOpenedAt = Date.now();
    overlay.className = "lux-sheet-overlay";
    overlay.innerHTML = '<div class="lux-sheet">' + innerHtml + "</div>";
    overlay.addEventListener("click", function (e) { if (e.target === overlay) luxModalClose(id); });
    // כל יריעה מקבלת X עליון קבוע — מובנה, בלי לחכות לסורק האוניברסלי
    var ux = document.createElement("button");
    ux.type = "button";
    ux.className = "lux-ux";
    ux.setAttribute("aria-label", "סגירת החלון");
    ux.textContent = "✕";
    ux.addEventListener("click", function (e) { e.stopPropagation(); luxModalClose(id); });
    overlay.appendChild(ux);
    document.body.appendChild(overlay);
    luxModalOpen(id);

    return overlay;
  }

  /* ── 24. שם אישי בברכה ─────────────────────────────────────────── */
  safe("personalName", function () {
    // מעטר את שורת הברכה — נקרא מתוך paint() של הברכה אחרי כל ציור מחדש
    window.__luxNameDecorate = function (el) {
      var name = "";
      try { name = localStorage.getItem("lux_user_name") || ""; } catch (e) {}
      // בלי שם — הברכה נשארת נקייה; הגדרת השם נעשית רק דרך ⚙️ ההגדרות
      if (!name) return;
      var html = el.innerHTML;
      var sep = html.indexOf(" · ");
      el.innerHTML = sep !== -1
        ? html.slice(0, sep) + ", <b>" + esc(name) + "</b>" + html.slice(sep)
        : html + ", <b>" + esc(name) + "</b>";
    };
    // אם הברכה כבר צוירה לפני שהוגדרנו — מעטרים עכשיו
    var g0 = document.getElementById("lux-greeting");
    if (g0) window.__luxNameDecorate(g0);
    function askName() {
      var current = "";
      try { current = localStorage.getItem("lux_user_name") || ""; } catch (e) {}
      var ov = luxSheet("lux-name-modal",
        '<h3 class="lux-sheet-title">👋 נעים להכיר</h3>' +
        '<p class="lux-sheet-note">השם נשמר רק במכשיר שלך — לברכה אישית בכניסה</p>' +
        '<input type="text" id="lux-name-input" class="lux-sheet-input" maxlength="20" placeholder="השם שלך..." value="' + esc(current) + '">' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-name-save">שמור</button>' +
          (current ? '<button type="button" class="lux-sheet-secondary" id="lux-name-clear">הסר שם</button>' : "") +
          '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
        "</div>");
      if (!ov) return;
      ov.querySelector("#lux-name-save").addEventListener("click", function () {
        var v = (ov.querySelector("#lux-name-input").value || "").trim().slice(0, 20);
        var isNew = v && !current;
        var saved = true;
        try { if (v) localStorage.setItem("lux_user_name", v); } catch (e) { saved = false; }
        luxModalClose("lux-name-modal");
        // אחסון מלא/חסום — לא "השם נשמר!" שקרי (census א66)
        if (!saved) {
          if (typeof window.showToast === "function") window.showToast("⚠️ האחסון באתר מלא או חסום — השם לא נשמר", "error", 3500);
          return;
        }
        setTimeout(function () { window.dispatchEvent(new Event("lux-name-changed")); }, 150);
        // בפעם הראשונה — מספרים איפה משנים את השם מעכשיו
        if (isNew && typeof window.showToast === "function") {
          setTimeout(function () {
            window.showToast("💾 השם נשמר! אפשר לשנות אותו בכל עת דרך ⚙️ ההגדרות", "success", 4000);
          }, 400);
        }
      });
      var clr = ov.querySelector("#lux-name-clear");
      if (clr) clr.addEventListener("click", function () {
        try { localStorage.removeItem("lux_user_name"); } catch (e) {}
        luxModalClose("lux-name-modal");
        setTimeout(function () { window.dispatchEvent(new Event("lux-name-changed")); }, 150);
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-name-modal"); });
    }
    // כפתור "שינוי שם" בהגדרות — הדרך הקבועה לשנות את השם אחרי הבחירה הראשונה
    function injectNameBtn() {
      var anchor = luxSettingsAnchor(["lux-dt-btn", "lux-tour-btn", "lux-ach-btn", "lux-yz-btn", "lux-nav-edit-btn"]);
      if (!anchor || document.getElementById("lux-name-settings-btn")) return;
      var host = anchor.closest("div");
      var field = document.createElement("div");
      field.innerHTML =
        '<button type="button" id="lux-name-settings-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3" style="margin-top:0.75rem;">' +
          '<span class="font-semibold text-sm">✏️ השם שלי בברכה</span>' +
          '<span class="text-slate-500 dark:text-slate-400" style="font-size:0.8rem;">הוספה / שינוי / הסרה</span>' +
        "</button>";
      host.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-name-settings-btn").addEventListener("click", function () {
        if (typeof window.toggleSettings === "function") window.toggleSettings();
        setTimeout(askName, 250);
      });
    }
    injectNameBtn();
    setTimeout(injectNameBtn, 3000);
    setTimeout(injectNameBtn, 5500);
  });

  /* ── 25. חיפוש-על: תוצאות חכמות מתחת לתיבת החיפוש ──────────────── */
  safe("smartSearch", function () {
    var input = document.getElementById("mainSearch");
    if (!input) return;
    var CATALOG = [
      { t: "תפילת הדרך", i: "🚗", run: function () { window.openPrayer && window.openPrayer("tefillat-haderech", "תפילת הדרך", "Traveler's Prayer"); } },
      { t: "ברכת המזון", i: "🍞", run: function () { window.openPrayer && window.openPrayer("birkat-hamazon", "ברכת המזון", "Birkat Hamazon"); } },
      { t: "תיקון הכללי", i: "🔥", run: function () { window.openPrayer && window.openPrayer("tikkun-haklali", "תיקון הכללי", "Tikkun HaKlali"); } },
      { t: "תפילת שחרית", i: "🌅", run: function () { window.openPrayer && window.openPrayer("shacharit", "תפילת שחרית", "Shacharit"); } },
      { t: "תפילת מנחה", i: "🌤️", run: function () { window.openPrayer && window.openPrayer("mincha", "תפילת מנחה", "Mincha"); } },
      { t: "תפילת ערבית", i: "🌙", run: function () { window.openPrayer && window.openPrayer("maariv", "תפילת ערבית", "Maariv"); } },
      { t: "ברכות השחר", i: "☀️", run: function () { window.openPrayer && window.openPrayer("birchot-hashachar", "ברכות השחר", "Birchot HaShachar"); } },
      { t: "קריאת שמע", i: "✡️", run: function () { window.openPrayer && window.openPrayer("shema", "שמע ישראל", "Shema"); } },
      { t: "ברכת מעין שלוש", i: "🍇", run: function () { window.openPrayer && window.openPrayer("al-hamichya", "ברכת מעין שלוש", "Al HaMichya"); } },
      { t: "תיקון חצות", i: "🕛", run: function () { window.openPrayer && window.openPrayer("tikkun-chatzot", "תיקון חצות", "Tikkun Chatzot"); } },
      { t: "ברכת הלבנה", i: "🌙", run: function () { window.openPrayer && window.openPrayer("kiddush-levana", "ברכת לבנה", "Kiddush Levana"); } },
      { t: "תהילים", i: "📖", run: function () { window.openTehillimPage && window.openTehillimPage(); } },
      { t: "שיר השירים", i: "🌹", run: function () { window.openShirHashirimPage && window.openShirHashirimPage(); } },
      { t: "בן איש חי", i: "📗", run: function () { window.openBenIshHaiPage && window.openBenIshHaiPage(); } },
      { t: "ספרים נוספים", i: "📚", run: function () { window.openSefarimNosafimPage && window.openSefarimNosafimPage(); } },
      { t: "תפילות נוספות", i: "🙏", run: function () { window.openTefilotNosafotPage && window.openTefilotNosafotPage(); } },
      { t: "לוח שנה חודשי", i: "📅", run: function () { window.openCalendar && window.openCalendar(); } },
      { t: "גלגל השנה", i: "🎡", run: function () { var b = document.getElementById("lux-year-wheel-btn"); b && b.click(); } },
      { t: "סדר מוצאי שבת", i: "✨", run: function () { window.openMotzeiShabbatModal && window.openMotzeiShabbatModal(); } },
      { t: "הילולות צדיקים", i: "🕯️", run: function () { window.openHilulotModal && window.openHilulotModal(); } },
      { t: "בתי כנסת ומקוואות", i: "🕍", run: function () { location.href = "synagogues.html"; } },
      { t: "מצפן לירושלים", i: "🧭", run: function () { window.openCompass && window.openCompass(); } },
      { t: "הגדרות", i: "⚙️", run: function () { window.toggleSettings && window.toggleSettings(); } },
      { t: "סליחות", i: "🕊️", run: function () { window.luxOpenSelichot && window.luxOpenSelichot(); } },
      { t: "הסטוריז היומי", i: "✨", run: function () { window.luxOpenStories && window.luxOpenStories(); } },
      { t: "שעון הלכתי", i: "🕰️", run: function () { window.luxOpenHalachicClock && window.luxOpenHalachicClock(); } },
      { t: "כרטיס שנה טובה", i: "💌", run: function () { window.luxOpenShanaTova && window.luxOpenShanaTova(); } },
      { t: "המרת תאריכים", i: "🔄", run: function () { window.luxOpenDateTool && window.luxOpenDateTool(); } },
      { t: "הלכה יומית", i: "📘", run: function () { window.luxOpenTrack && window.luxOpenTrack("halakhah"); } },
      { t: "תניא יומי", i: "📗", run: function () { window.luxOpenTrack && window.luxOpenTrack("tanya"); } },
      { t: "רמב\"ם היומי", i: "📙", run: function () { window.luxOpenTrack && window.luxOpenTrack("rambam"); } },
      { t: "סיור מודרך", i: "🧭", run: function () { window.luxStartTour && window.luxStartTour(); } }
    ];
    var ZLABELS = {
      alotHaShachar: "עלות השחר", misheyakir: "משיכיר", sunrise: "הנץ החמה",
      sofZmanShma: 'סוף זמן ק"ש', sofZmanTfilla: "סוף זמן תפילה", chatzot: "חצות היום",
      minchaGedola: "מנחה גדולה", minchaKetana: "מנחה קטנה", plagHaMincha: "פלג המנחה",
      sunset: "שקיעה", tzeit7083deg: "צאת הכוכבים", chatzotNight: "חצות הלילה"
    };
    // ניקוד, טעמים, גרשיים ומקף — "תנ״ך"/"תנ"ך", "מִשְׁנָה"/"משנה" נמצאים באותו חיפוש
    function norm(s) {
      return String(s || "").replace(/[֑-ׇ]/g, "").replace(/[״׳"'`]/g, "").replace(/[־\-]/g, " ").replace(/\s+/g, " ").trim();
    }
    // האינדקס נבנה פעם אחת, בחיפוש הראשון — openSefarimNosafimPage("__index") בונה את רשימת הספרים בלי חלון
    var _bookIdx = null;
    function bookIdx() {
      if (_bookIdx) return _bookIdx;
      try { _bookIdx = (typeof window.openSefarimNosafimPage === "function" && window.openSefarimNosafimPage("__index")) || []; }
      catch (e) { _bookIdx = []; }
      if (!Array.isArray(_bookIdx)) _bookIdx = [];
      return _bookIdx;
    }
    var panel = document.createElement("div");
    panel.id = "lux-search-panel";
    var wrapEl = input.closest(".relative") || input.parentElement;
    wrapEl.insertAdjacentElement("afterend", panel);

    // איסוף ההתאמות החכמות (תפילות, כלים, ספרים, חלקים, סעיפים וזמנים) — מופרד
    // מהרינדור, כדי שגם חלון החיפוש בספרים (script.js, _snSearchRun) יוכל להציג
    // אותן בראש התוצאות לצד התוצאות מתוך טקסט הספרים (10/2026)
    function collect(q) {
      q = (q || "").trim();
      if (q.length < 1) return [];
      var out = [];
      CATALOG.forEach(function (c) {
        if (c.t.indexOf(q) !== -1) out.push({ i: c.i, t: c.t, sub: "", run: c.run });
      });
      // ספרים, חלקים (חומש/מסכת/חלק) וסעיפים בעלי שם מ"ספרים נוספים" ו"תפילות נוספות" (10/2026)
      var nq = norm(q);
      if (nq.length >= 2) {
        var seen = {};
        out.forEach(function (o) { seen[norm(o.t)] = 1; });
        var hits = [];
        bookIdx().forEach(function (e) {
          var nt = e.nt || (e.nt = norm(e.t));
          var at = nt.indexOf(nq);
          if (at === -1) return;
          hits.push({ e: e, sc: (at === 0 ? 0 : 10) + e.k });
        });
        hits.sort(function (a, b) { return a.sc - b.sc; });
        hits.forEach(function (h) {
          var e = h.e, key = norm(e.t) + "|" + e.sub;
          if (seen[key] || (e.k === 0 && seen[norm(e.t)])) return;
          seen[key] = 1;
          out.push({
            i: e.k === 0 ? (e.mode === "tefilot" ? "🙏" : "📚") : (e.k === 1 ? "📖" : "📑"),
            t: e.t, sub: e.k === 0 ? (e.mode === "tefilot" ? "תפילות נוספות" : "ספרים נוספים") : e.sub,
            run: function () { if (typeof window._snOpenFromSearch === "function") window._snOpenFromSearch(e); }
          });
        });
      }
      // זמנים
      var z = window._lastZData;
      if (z && z.times) {
        Object.keys(ZLABELS).forEach(function (k) {
          if (ZLABELS[k].indexOf(q) !== -1 && z.times[k]) {
            out.push({
              i: "🕐", t: ZLABELS[k], sub: "היום · " + fmtTime(z.times[k]),
              run: function () { var b = document.getElementById("halacha-banner"); b && b.scrollIntoView({ behavior: "smooth", block: "center" }); }
            });
          }
        });
      }
      return out;
    }
    window._luxSmartMatches = collect;

    function search(q) {
      var out = collect(q);
      if (!out.length) { panel.innerHTML = ""; panel.style.display = "none"; return; }
      panel.style.display = "block";
      panel.innerHTML = out.slice(0, 8).map(function (o, i) {
        return '<button type="button" class="lux-sp-item" data-i="' + i + '">' +
          '<span class="lux-sp-ico">' + o.i + "</span>" +
          '<span class="lux-sp-txt">' + esc(o.t) + (o.sub ? ' <small>' + esc(o.sub) + "</small>" : "") + "</span>" +
          '<span class="lux-sp-go">←</span></button>';
      }).join("");
      panel.querySelectorAll(".lux-sp-item").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var o = out[parseInt(btn.dataset.i, 10)];
          panel.innerHTML = "";
          panel.style.display = "none";
          if (o && o.run) o.run();
        });
      });
      // (11/2026, בקשת המשתמש) בטלפון המקלדת הסתירה את ההצעות: גוללים מעט — רק כמה שצריך כדי שייראו מעל המקלדת,
      // ולא יותר ממה שמשאיר את התיבה עצמה מתחת לסרגל העליון
      try {
        var vv = window.visualViewport;
        if (vv && document.activeElement === input) {
          var pr = panel.getBoundingClientRect(), ir = input.getBoundingClientRect();
          var tb = document.getElementById("lux-topbar");
          var need = pr.bottom - (vv.offsetTop + vv.height - 10);
          var room = ir.top - ((tb ? tb.getBoundingClientRect().bottom : 0) + 10);
          var dy = Math.min(need, room);
          if (dy > 4) window.scrollBy({ top: dy, behavior: "smooth" });
        }
      } catch (e) {}
    }
    // מקש החיפוש במקלדת והזכוכית המגדלת שבתיבה — סוגרים את המקלדת, ההצעות נשארות
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); input.blur(); } });
    try {
      var mag = input.parentElement && input.parentElement.querySelector("svg");
      if (mag) { mag.style.pointerEvents = "auto"; mag.style.cursor = "pointer"; mag.addEventListener("click", function () { input.blur(); }); }
    } catch (e) {}
    var deb = null;
    input.addEventListener("input", function () {
      clearTimeout(deb);
      var v = input.value;
      deb = setTimeout(function () { search(v); }, 140);
    });
    input.addEventListener("search", function () { if (!input.value) { panel.innerHTML = ""; panel.style.display = "none"; } });
    // נגיעה מחוץ לתיבה ולפאנל — הפאנל נסגר; חזרה לתיבה עם טקסט — נפתח שוב (census א49א)
    document.addEventListener("pointerdown", function (e) {
      // גם הזכוכית המגדלת שבתיבה היא "בתוך התיבה" — לחיצה עליה סוגרת רק את המקלדת, ההצעות נשארות
      if (panel.style.display === "none" || e.target === input || panel.contains(e.target) || (input.parentElement && input.parentElement.contains(e.target))) return;
      panel.style.display = "none";
    }, { passive: true });
    input.addEventListener("focus", function () { if (input.value && !panel.innerHTML) search(input.value); else if (input.value && panel.innerHTML) panel.style.display = "block"; });
  });

  /* ── 26. תזכורת זמן קריטי (סוף זמן ק"ש / תפילה) ────────────────── */
  safe("criticalZman", function () {
    var CRIT = [
      { k: "sofZmanShmaMGA", l: 'סוף זמן ק"ש (מג"א)' },
      { k: "sofZmanShma", l: 'סוף זמן ק"ש (גר"א)' },
      { k: "sofZmanTfillaMGA", l: 'סוף זמן תפילה (מג"א)' },
      { k: "sofZmanTfilla", l: 'סוף זמן תפילה (גר"א)' }, // census א29
      { k: "sunset", l: "שקיעת החמה" }
    ];
    var critNext = 0; // כמה מילישניות עד שמספר הדקות המוצג מתחלף (0 = אין גלולה)
    function check() {
      critNext = 0;
      var z = window._lastZData;
      if (!z || !z.times) return;
      var now = Date.now();
      var show = null;
      CRIT.forEach(function (c) {
        if (skipByMethod(c.k, z.times)) return;
        var iso = z.times[c.k];
        if (!iso) return;
        var ms = new Date(iso).getTime();
        var left = ms - now;
        if (left > 0 && left <= 30 * 60000 && (!show || ms < show.ms)) show = { ms: ms, l: c.l, k: c.k, iso: iso };
      });
      var el = document.getElementById("lux-crit-pill");
      // באפליקציה, בערב שבת/חג מחצות ועד ההדלקה — בלי תזכורות זמנים (erevShabbatMode → __luxErevQuiet)
      if (show && document.documentElement.classList.contains("jc-app") &&
          typeof window.__luxErevQuiet === "function" && window.__luxErevQuiet()) show = null;
      if (!show) { if (el) el.remove(); return; }
      var dKey = "lux_crit_" + show.k + "_" + luxTodayIso();
      try { if (sessionStorage.getItem(dKey)) return; } catch (e) {}
      var mins = Math.ceil((show.ms - now) / 60000);
      critNext = ((show.ms - now) % 60000) + 250;
      if (!el) {
        el = document.createElement("div");
        el.id = "lux-crit-pill";
        // קורא מסך מקריא את התזכורת כשהיא מופיעה ומתעדכנת (החלטת המשתמש 1/11, M1 — כמו באפליקציה)
        el.setAttribute("role", "status");
        el.innerHTML = '<span class="lux-crit-ico" aria-hidden="true">⏰</span><span class="lux-crit-txt"></span><button type="button" class="lux-crit-x" aria-label="סגור">✕</button>';
        document.body.appendChild(el);
        el.querySelector(".lux-crit-x").addEventListener("click", function () {
          // הזמן שמוצג עכשיו (census א23) — לא זה שהיה ביצירת הגלולה: כששני זמנים קרובים
          // (שעה זמנית קצרה מ-30 דק', בקווי רוחב צפוניים בחורף) ✕ דחה את הקודם והגלולה חזרה
          try { sessionStorage.setItem(el.__luxDKey || dKey, "1"); } catch (e) {}
          el.remove();
        });
      }
      el.__luxDKey = dKey;
      var critTxt = show.l + " בעוד " + mins + " דק' (" + fmtTime(show.iso) + ")";
      var critEl = el.querySelector(".lux-crit-txt");
      // כתיבה רק בשינוי — כתיבה זהה כל דקה מעירה observers ומייצרת עבודה מיותרת
      if (critEl && critEl.textContent !== critTxt) critEl.textContent = critTxt;
    }
    // (11/2026, בקשת המשתמש) הדקות מתעדכנות ברגע שהן מתחלפות: הבדיקה הבאה מתוזמנת לגבול הדקה של הזמן המוצג,
    // ולא כל 60 שנ' משעת הטעינה (אז "בעוד 2 דק'" נשאר עד דקה אחרי שכבר התחלף). טיימרים מושהים כשהלשונית או
    // האפליקציה ברקע — לכן בודקים מיד גם בחזרה אליה.
    var critTimer = null;
    function critLoop() {
      clearTimeout(critTimer);
      try { check(); } catch (e) {}
      critTimer = setTimeout(critLoop, critNext > 0 ? Math.min(critNext, 60000) : 60000);
    }
    setTimeout(critLoop, 6000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) critLoop(); });
    window.addEventListener("pageshow", critLoop);
  });

  /* ── 27. באנר יום מיוחד (ראש חודש / צום / חג) ──────────────────── */
  safe("dayBanner", function () {
    var hero = document.querySelector("#hero-section .relative.z-10") || document.getElementById("hero-section");
    if (!hero) return;
    var todayKey = luxTodayIso();
    try { if (localStorage.getItem("lux_banner_dismiss") === todayKey) return; } catch (e) {}
    var msg = null;
    // ראש חודש לפי התאריך העברי
    try {
      var dNum = parseInt(new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric" }).format(new Date()), 10);
      var mHe = new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" }).format(new Date());
      // א' בתשרי הוא ראש השנה ולא ראש חודש — שורת החג מהאירועים למטה (census א2)
      if (dNum === 1 && mHe !== "תשרי") msg = "🌒 ראש חודש " + mHe + " — אומרים יעלה ויבוא בתפילה";
      else if (dNum === 30) msg = "🌒 א' דראש חודש — אומרים יעלה ויבוא בתפילה";
    } catch (e) {}
    // אירוע של היום מהמטמון (צום / חג)
    if (!msg) {
      var evs = getCachedEvents() || [];
      var today = new Date();
      var tStr = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      for (var i = 0; i < evs.length; i++) {
        if (evs[i].date === tStr) {
          // יום השואה ויום הזיכרון מסווגים "fast" אבל אינם צום (כמו _isMemorialDayEv ב-script.js)
          if (evs[i].type === "fast" && /Shoah|Zikaron|יום השואה|יום הזי?כרון/.test((evs[i].titleStr || "") + " " + (evs[i].name || ""))) { msg = "🕯️ היום: " + evs[i].name; break; }
          if (evs[i].type === "fast") { msg = "🕯️ היום: " + evs[i].name + " — צום קל ומועיל"; break; }
          if (evs[i].type === "major") { msg = "✨ היום: " + evs[i].name + " — חג שמח!"; break; }
        }
      }
    }
    // index.html בונה את הבאנר כבר לפני הציור הראשון כשהמידע זמין (בלי קפיצת כותרת) —
    // כאן מאמצים אותו: מעדכנים טקסט אם צריך ומחברים את כפתור הסגירה
    var existing = document.getElementById("lux-day-banner");
    if (!msg) { if (existing) existing.remove(); return; }
    var el = existing || document.createElement("div");
    if (existing) {
      var sp = existing.querySelector("span");
      if (sp && sp.textContent !== msg) sp.textContent = msg;
    } else {
      el.id = "lux-day-banner";
      el.innerHTML = "<span>" + esc(msg) + '</span><button type="button" aria-label="סגור">✕</button>';
    }
    el.querySelector("button").addEventListener("click", function () {
      try { localStorage.setItem("lux_banner_dismiss", todayKey); } catch (e) {}
      el.remove();
    });
    if (!existing) {
      var greet = document.getElementById("lux-greeting");
      if (greet) greet.insertAdjacentElement("afterend", el);
      else hero.insertAdjacentElement("afterbegin", el);
    }
  });

  /* ── 28. מעקב קריאת תהילים + חגיגת סיום הספר ───────────────────── */
  safe("tehillimTracker", function () {
    var READ_KEY = "lux_tehillim_read";
    var CYCLE_KEY = "lux_tehillim_cycle_done";
    function readSet() { return jget(READ_KEY, []); }
    // מי שכבר סיים לפני שהמפתח נוסף — המחזור שלו כבר נחגג
    if (jget(CYCLE_KEY, null) === null && readSet().length >= 150) jset(CYCLE_KEY, true);
    function isRead(n) { return readSet().indexOf(n) !== -1; }
    function toggle(n) {
      var s = readSet();
      var i = s.indexOf(n);
      if (i === -1) s.push(n); else s.splice(i, 1);
      jset(READ_KEY, s);
      updateProgress();
      // סיום נרשם פעם אחת לכל מחזור — ביטול וסימון מחדש של פרק לא חוגג שוב (census א40).
      // המחזור מתחיל מחדש ב"התחל ספר חדש" או כשכל הסימונים בוטלו
      if (!s.length) jset(CYCLE_KEY, false);
      if (i === -1 && s.length >= 150 && !jget(CYCLE_KEY, false)) celebrate();
      return i === -1;
    }
    function updateProgress() {
      var bar = document.getElementById("lux-th-progress");
      if (!bar) return;
      var n = readSet().length;
      // כתיבה רק אם השתנה — כתיבה עיוורת מפעילה את ה-MutationObserver בלולאה אין-סופית
      var txtEl = bar.querySelector(".lux-thp-txt");
      var newTxt = "📖 נקראו " + n + " מתוך 150 פרקים" + (n ? " · לחיצה לפירוט" : "");
      if (txtEl.textContent !== newTxt) txtEl.textContent = newTxt;
      var fill = bar.querySelector(".lux-thp-fill");
      var newW = Math.min(100, (n / 150) * 100) + "%";
      if (fill.style.width !== newW) fill.style.width = newW;
    }
    function celebrate() {
      luxConfetti();
      var comp = jget("lux_tehillim_completions", 0) + 1;
      jset("lux_tehillim_completions", comp);
      jset(CYCLE_KEY, true);
      var ov = luxSheet("lux-th-siyum",
        '<div style="font-size:2.6rem;margin-bottom:0.4rem;">🎉</div>' +
        '<h3 class="lux-sheet-title">סיימת את ספר התהילים!</h3>' +
        '<p class="lux-sheet-note">מזל טוב! זהו הסיום ה־' + comp + ' שלך.<br>"יְהִי רָצוֹן... שֶׁתְּהֵא אֲמִירַת תְּהִלִּים זוֹ חֲשׁוּבָה וּמְקֻבֶּלֶת לְפָנֶיךָ"</p>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-th-restart">התחל ספר חדש 🌟</button>' +
          '<button type="button" class="lux-sheet-cancel">סגור</button>' +
        "</div>");
      if (!ov) return;
      ov.querySelector("#lux-th-restart").addEventListener("click", function () {
        jset(READ_KEY, []);
        jset(CYCLE_KEY, false);
        luxModalClose("lux-th-siyum");
        setTimeout(function () {
          updateProgress();
          document.querySelectorAll(".lux-th-mark.lux-on").forEach(function (b) {
            b.classList.remove("lux-on");
            b.textContent = "◯ סמן שנקרא";
          });
        }, 150);
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-th-siyum"); });
    }
    function enhance(modal) {
      // פס התקדמות מתחת לכותרת
      if (!modal.querySelector("#lux-th-progress")) {
        var header = modal.firstElementChild;
        if (header) {
          var bar = document.createElement("div");
          bar.id = "lux-th-progress";
          bar.title = "לחיצה מציגה את כל הפרקים שנקראו";
          bar.setAttribute("role", "button");
          // גישה מהמקלדת: role=button בלי tabindex לא היה נגיש, ו"📖 הפרקים שקראתי" לא נפתח
          bar.tabIndex = 0;
          bar.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openReadList(); }
          });
          bar.innerHTML = '<div class="lux-thp-txt"></div><div class="lux-thp-track"><div class="lux-thp-fill"></div></div>';
          header.insertAdjacentElement("afterend", bar);
          updateProgress();
        }
      }
      // כפתור "סמן שנקרא" בסוף כל פרק.
      // הלחיצה מטופלת בהאזנה גלובלית (delegation) ולא בליסנר על הכפתור —
      // כי script.js מחליף את innerHTML של הפרק אחרי טעינת הטקסט מספריא,
      // מה שהיה מוחק את הליסנר והכפתור הפסיק להגיב.
      modal.querySelectorAll('[id^="psalm-chapter-"]').forEach(function (ch) {
        var m = ch.id.match(/psalm-chapter-(\d+)/);
        if (!m) return;
        var n = parseInt(m[1], 10);
        var existing = ch.querySelector(".lux-th-mark");
        if (existing) {
          // סנכרון מצב תצוגה אם הפרק צויר מחדש. כתיבה רק בשינוי! כתיבת textContent
          // זהה מחליפה את צומת הטקסט ומעירה שוב את ה-MutationObserver — לולאה אינסופית שריצדה את הפופאפ
          var on0 = isRead(n);
          existing.classList.toggle("lux-on", on0);
          var want0 = on0 ? "✓ נקרא" : "◯ סמן שנקרא";
          if (existing.textContent !== want0) existing.textContent = want0;
          return;
        }
        // לא מוסיפים כפתור לפרק שעדיין בטעינה — הטקסט יחליף אותו מיד
        if (/טוען\.\.\./.test(ch.textContent || "")) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "lux-th-mark" + (isRead(n) ? " lux-on" : "");
        b.setAttribute("data-lux-ch", String(n));
        b.textContent = isRead(n) ? "✓ נקרא" : "◯ סמן שנקרא";
        ch.appendChild(b);
      });
      // זהב זוהר לפרקים שנקראו — בדף הפרקים הראשי של התהילים (בקשת בעל האתר 09/2026).
      // כתיבת class רק בשינוי — כתיבה עיוורת מעירה את ה-MutationObserver בלולאה
      modal.querySelectorAll('button[onclick^="window._tehillimOpenPsalm("]').forEach(function (btn) {
        var mm = (btn.getAttribute("onclick") || "").match(/_tehillimOpenPsalm\((\d+)\)/);
        if (!mm) return;
        var want = isRead(parseInt(mm[1], 10));
        if (btn.classList.contains("lux-th-goldread") !== want) btn.classList.toggle("lux-th-goldread", want);
      });
    }
    // איפוס כל הפרקים שסומנו — עם אישור לפני (בקשת בעל האתר 09/2026)
    function openClearConfirm() {
      var n = readSet().length;
      var ov = luxSheet("lux-th-clear-confirm",
        '<div style="font-size:2.2rem;margin-bottom:0.3rem;">🔄</div>' +
        '<h3 class="lux-sheet-title">איפוס ההתקדמות</h3>' +
        '<p class="lux-sheet-note">למחוק את הסימון של <b>' + n + '</b> הפרקים שנקראו ולהתחיל ספר חדש?<br>הפעולה אינה ניתנת לביטול.</p>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-danger" id="lux-th-clear-yes">כן, אפס הכל</button>' +
          '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
        "</div>");
      if (!ov) return;
      ov.querySelector("#lux-th-clear-yes").addEventListener("click", function () {
        jset(READ_KEY, []);
        jset(CYCLE_KEY, false);
        luxModalClose("lux-th-clear-confirm");
        luxModalClose("lux-th-readlist");
        setTimeout(function () {
          updateProgress();
          document.querySelectorAll(".lux-th-mark.lux-on").forEach(function (b) {
            b.classList.remove("lux-on");
            b.textContent = "◯ סמן שנקרא";
          });
          document.querySelectorAll("#tehillim-modal .lux-th-goldread").forEach(function (b) {
            b.classList.remove("lux-th-goldread");
          });
          if (typeof window.showToast === "function") window.showToast("🔄 ההתקדמות אופסה — בהצלחה בספר החדש! 🌟", "success", 2800);
        }, 150);
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-th-clear-confirm"); });
    }
    // לחיצה על פס ההתקדמות — רשימת כל הפרקים שנקראו
    function openReadList() {
      var s = readSet().slice().sort(function (a, b) { return a - b; });
      var toHe = typeof window.toHebrewPsalmNumber === "function"
        ? window.toHebrewPsalmNumber
        : function (n) { return n; };
      var body;
      if (!s.length) {
        body = '<p class="lux-sheet-note">עדיין לא סימנת פרקים כנקראו.<br>בסוף כל פרק מחכה כפתור "◯ סמן שנקרא".</p>';
      } else {
        body =
          '<p class="lux-sheet-note">נקראו <b>' + s.length + "</b> מתוך 150 · נותרו " + (150 - s.length) +
          "<br>לחיצה על פרק פותחת אותו לקריאה</p>" +
          '<div class="lux-th-readgrid">' +
          s.map(function (n) {
            return '<button type="button" class="lux-th-readchip" data-ch="' + n + '">' + toHe(n) + "</button>";
          }).join("") +
          "</div>";
      }
      var ov = luxSheet("lux-th-readlist",
        '<h3 class="lux-sheet-title">📖 הפרקים שקראתי</h3>' +
        body +
        '<div class="lux-sheet-actions">' +
          (s.length ? '<button type="button" class="lux-sheet-danger" id="lux-th-clearread">🔄 אפס הכל והתחל מחדש</button>' : "") +
          '<button type="button" class="lux-sheet-cancel">סגור</button>' +
        "</div>");
      if (!ov) return;
      var clearBtn = ov.querySelector("#lux-th-clearread");
      if (clearBtn) clearBtn.addEventListener("click", openClearConfirm);
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-th-readlist"); });
      ov.querySelectorAll(".lux-th-readchip").forEach(function (b) {
        b.addEventListener("click", function () {
          var n = parseInt(b.dataset.ch, 10);
          luxModalClose("lux-th-readlist");
          setTimeout(function () {
            if (typeof window._tehillimOpenPsalm === "function") window._tehillimOpenPsalm(n);
          }, 160);
        });
      });
    }
    document.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("#lux-th-progress")) openReadList();
    });

    // האזנה גלובלית אחת לכל כפתורי הסימון — שורדת כל ציור-מחדש של התוכן
    document.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest(".lux-th-mark");
      if (!b) return;
      var n = parseInt(b.getAttribute("data-lux-ch") || "0", 10);
      if (!n) return;
      var on = toggle(n);
      b.classList.toggle("lux-on", on);
      b.textContent = on ? "✓ נקרא" : "◯ סמן שנקרא";
      if (on && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
      if (on && typeof window.showToast === "function") {
        window.showToast("📖 הפרק סומן כנקרא (" + readSet().length + "/150)", "success", 2000);
      }
    });
    // חלון התהילים הפתוח — בלי getElementById: הוא מסיים מיד חלון שבאמצע יציאה, וההצצה
    // התקופתית כאן הייתה קוטעת את אנימציית הסגירה באמצע
    function liveModal() {
      var m = document.querySelector("body > #tehillim-modal");
      return m && !m.__uxClosing ? m : null;
    }
    // פס ההתקדמות וסימוני הזהב נכנסים *לפני הציור הראשון*: בפתיחה (וו של script.js, לפני
    // מדידת אנימציית הפתיחה) ובהחלפת יום (innerHTML חדש ⇒ המוטציה כאן, באותה משימה). עד
    // 09/2026 הם חיכו לטיימר של 200ms — הפס נכנס אחרי שהחלון כבר צויר ודחף את כל הרשימה מטה
    function enhanceNow() {
      var m = liveModal();
      if (m && !m.querySelector("#lux-th-progress")) enhance(m);
    }
    (window.__uxPreEnter = window.__uxPreEnter || []).push(enhanceNow);
    // debounce — שאר ההעשרה (כפתורי "סמן שנקרא" בסוף פרק שנטען) לכל היותר פעם ב-200ms
    var pendingEnh = null;
    new MutationObserver(function () {
      enhanceNow();
      if (pendingEnh) return;
      pendingEnh = setTimeout(function () {
        pendingEnh = null;
        var modal = liveModal();
        if (modal) enhance(modal);
      }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  });

  /* ── 29. שמות לתפילה ───────────────────────────────────────────── */
  safe("prayerNames", function () {
    var KEY = "lux_prayer_names";
    var CKEY = "lux_prayer_custom_purposes";
    var PURPOSES = ["לרפואה שלמה", "לזיווג הגון", "לפרנסה טובה", "להצלחה", 'לעילוי נשמת', "לזרע של קיימא"];
    function names() { return jget(KEY, []); }
    function customPurposes() { return jget(CKEY, []); }
    // המטרות שנבחרו לשם הבא שיתווסף (רב-בחירה); נשמר בין פתיחות היריעה
    var selPurposes = [PURPOSES[0]];
    function allPurposes() { return PURPOSES.concat(customPurposes()); }
    function purposeLabel() {
      if (!selPurposes.length) return "בחרו מטרות לתפילה…";
      if (selPurposes.length === 1) return selPurposes[0];
      return selPurposes[0] + " +" + (selPurposes.length - 1);
    }
    function syncTrigger() {
      var t = document.querySelector("#lux-names-editor .lux-pp-trigger span:first-child");
      if (t) t.textContent = purposeLabel();
    }
    // ── בורר המטרות — פופאפ מעוצב רב-בחירה + מטרה חופשית (בקשת בעל האתר 09/2026).
    // luxSheet = אותה חוקיות כמו כל הפופאפים: היסטוריה (חזור בנייד), לחיצה ברקע ו-X סוגרים.
    function openPurposePicker() {
      var ov = luxSheet("lux-names-purposes",
        '<button type="button" class="lux-pp-close" aria-label="סגירת החלון">✕</button>' +
        '<h3 class="lux-sheet-title">💫 מטרות התפילה</h3>' +
        '<p class="lux-sheet-note">אפשר לבחור כמה מטרות יחד — או להוסיף מטרה משלכם</p>' +
        '<div id="lux-pp-grid" class="lux-pp-grid"></div>' +
        '<div class="lux-pp-custom-row">' +
          '<input type="text" id="lux-pp-custom" class="lux-sheet-input" maxlength="30" aria-label="מטרה אחרת" placeholder="מטרה אחרת — כתבו בעצמכם…">' +
          '<button type="button" class="lux-sheet-secondary" id="lux-pp-custom-add">➕</button>' +
        "</div>" +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-pp-done">✓ אישור</button>' +
        "</div>");
      if (!ov) return;
      function drawChips() {
        var grid = ov.querySelector("#lux-pp-grid");
        var customs = customPurposes();
        grid.innerHTML = allPurposes().map(function (p) {
          var on = selPurposes.indexOf(p) >= 0;
          var isCustom = customs.indexOf(p) >= 0;
          var chip = '<button type="button" class="lux-pp-chip' + (on ? " lux-on" : "") + (isCustom ? " lux-pp-has-x" : "") + '" data-p="' + esc(p) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
            (on ? "✓ " : "") + esc(p) + "</button>";
          // ה-✕ של מטרה מותאמת — כפתור אח שיושב בתוך הצ'יפ (לא span בתוך ה-button: שם לא היה נגיש מהמקלדת)
          return isCustom
            ? '<span class="lux-pp-item">' + chip + '<button type="button" class="lux-pp-x" data-del="' + esc(p) + '" title="הסרת המטרה מהרשימה" aria-label="הסרת המטרה ' + esc(p) + '">✕</button></span>'
            : chip;
        }).join("");
        grid.querySelectorAll(".lux-pp-x").forEach(function (x) {
          x.addEventListener("click", function () {
            // הסרת מטרה מותאמת-אישית מהרשימה (וגם מהבחירה הנוכחית)
            var del = x.getAttribute("data-del");
            jset(CKEY, customPurposes().filter(function (v) { return v !== del; }));
            selPurposes = selPurposes.filter(function (v) { return v !== del; });
            drawChips(); syncTrigger();
          });
        });
        grid.querySelectorAll(".lux-pp-chip").forEach(function (chip) {
          chip.addEventListener("click", function () {
            var p = chip.getAttribute("data-p");
            var i = selPurposes.indexOf(p);
            if (i >= 0) selPurposes.splice(i, 1); else selPurposes.push(p);
            drawChips(); syncTrigger();
          });
        });
      }
      drawChips();
      function addCustom() {
        var inp = ov.querySelector("#lux-pp-custom");
        var v = (inp.value || "").trim().slice(0, 30);
        if (!v) return;
        var customs = customPurposes();
        if (PURPOSES.indexOf(v) < 0 && customs.indexOf(v) < 0) {
          customs.push(v);
          jset(CKEY, customs);
        }
        if (selPurposes.indexOf(v) < 0) selPurposes.push(v);
        inp.value = "";
        drawChips(); syncTrigger();
      }
      ov.querySelector("#lux-pp-custom-add").addEventListener("click", addCustom);
      ov.querySelector("#lux-pp-custom").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); addCustom(); } });
      ov.querySelector("#lux-pp-done").addEventListener("click", function () { luxModalClose("lux-names-purposes"); });
      ov.querySelector(".lux-pp-close").addEventListener("click", function () { luxModalClose("lux-names-purposes"); });
    }
    // ── אישור לפני מחיקת שם (בקשת בעל האתר 09/2026) ──
    function openDeleteConfirm(idx, onDone) {
      var item = names()[idx];
      if (!item) return;
      var ov = luxSheet("lux-names-del-confirm",
        '<div style="font-size:2.2rem;margin-bottom:0.3rem;">🗑️</div>' +
        '<h3 class="lux-sheet-title">מחיקת שם מהרשימה</h3>' +
        '<p class="lux-sheet-note">האם למחוק את <b>' + esc(item.n) + '</b> (' + esc(item.p) + ')?</p>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-danger" id="lux-nm-del-yes">כן, מחק</button>' +
          '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
        "</div>");
      if (!ov) return;
      ov.querySelector("#lux-nm-del-yes").addEventListener("click", function () {
        var arr2 = names();
        arr2.splice(idx, 1);
        jset(KEY, arr2);
        luxModalClose("lux-names-del-confirm");
        if (typeof onDone === "function") onDone();
        if (typeof window.showToast === "function") window.showToast("🗑️ השם הוסר מהרשימה", "info", 2200);
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-names-del-confirm"); });
    }
    function openEditor() {
      var ov = luxSheet("lux-names-editor",
        '<h3 class="lux-sheet-title">🙏 שמות לתפילה</h3>' +
        '<p class="lux-sheet-note">השמות מוצגים בפתיחת התהילים — נשמרים רק במכשיר שלך</p>' +
        '<div id="lux-names-list"></div>' +
        '<div class="lux-names-add">' +
          '<input type="text" id="lux-nm-name" class="lux-sheet-input" maxlength="40" aria-label="שם לתפילה" placeholder="לדוגמה: רחל בת לאה">' +
          '<button type="button" id="lux-nm-purpose-btn" class="lux-sheet-input lux-pp-trigger" aria-haspopup="dialog" aria-label="בחירת מטרות התפילה">' +
            "<span>" + esc(purposeLabel()) + '</span><span class="lux-pp-arrow">▾</span>' +
          "</button>" +
          '<button type="button" class="lux-sheet-primary" id="lux-nm-add">➕ הוסף</button>' +
        "</div>" +
        '<div class="lux-sheet-actions"><button type="button" class="lux-sheet-cancel">סגור</button></div>');
      if (!ov) return;
      function drawList() {
        var list = ov.querySelector("#lux-names-list");
        var arr = names();
        list.innerHTML = arr.length
          ? arr.map(function (x, i) {
              return '<div class="lux-nm-row"><span>' + esc(x.n) + ' <small>(' + esc(x.p) + ')</small></span><button type="button" data-i="' + i + '" aria-label="מחק">🗑️</button></div>';
            }).join("")
          : '<p class="lux-sheet-note" style="opacity:0.7;">אין עדיין שמות ברשימה</p>';
        list.querySelectorAll("button").forEach(function (b) {
          b.addEventListener("click", function () {
            openDeleteConfirm(parseInt(b.dataset.i, 10), function () { drawList(); renderBanner(); });
          });
        });
      }
      drawList();
      ov.querySelector("#lux-nm-purpose-btn").addEventListener("click", openPurposePicker);
      ov.querySelector("#lux-nm-add").addEventListener("click", function () {
        var n = (ov.querySelector("#lux-nm-name").value || "").trim().slice(0, 40);
        if (!n) return;
        if (!selPurposes.length) {
          if (typeof window.showToast === "function") window.showToast("💫 בחרו לפחות מטרה אחת לתפילה", "info", 2600);
          openPurposePicker();
          return;
        }
        var arr = names();
        arr.push({ n: n, p: selPurposes.join(", ") });
        jset(KEY, arr);
        ov.querySelector("#lux-nm-name").value = "";
        drawList();
        renderBanner();
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-names-editor"); });
    }
    function renderBanner() {
      var modal = document.querySelector("body > #tehillim-modal");
      if (!modal || modal.__uxClosing) return;
      var old = modal.querySelector("#lux-names-banner");
      var arr = names();
      if (!arr.length) { if (old) old.remove(); return; }
      var txt = "🙏 מתפלל עבור: " + arr.map(function (x) { return esc(x.n) + " (" + esc(x.p) + ")"; }).join(" · ");
      // כתיבה רק אם השתנה — אחרת ה-observer נכנס ללולאה אין-סופית
      if (old) { if (old.innerHTML !== txt) old.innerHTML = txt; return; }
      var el = document.createElement("div");
      el.id = "lux-names-banner";
      el.innerHTML = txt;
      var prog = modal.querySelector("#lux-th-progress");
      if (prog) prog.insertAdjacentElement("afterend", el);
      else if (modal.firstElementChild) modal.firstElementChild.insertAdjacentElement("afterend", el);
    }
    // כפתור 🙏 בכותרת התהילים + באנר השמות. נכנסים לפני הציור הראשון (בפתיחה ובהחלפת יום)
    // — עד 09/2026 חיכו לטיימר של 200ms: הכפתור הזיז את כותרת החלון והבאנר דחף את הרשימה
    // אחרי שהחלון כבר צויר. בדיקה בלבד על כל מוטציה (זול); ההזרקה רק כשהכפתור חסר
    function namesInject() {
      var modal = document.querySelector("body > #tehillim-modal");
      if (!modal || modal.__uxClosing) return;
      var bmBtn = modal.querySelector("#th-bm-toggle-btn");
      if (bmBtn && !modal.querySelector("#lux-names-btn")) {
        var b = document.createElement("button");
        b.id = "lux-names-btn";
        b.type = "button";
        b.title = "שמות לתפילה";
        b.setAttribute("style", bmBtn.getAttribute("style") || "");
        b.textContent = "🙏";
        b.addEventListener("click", openEditor);
        bmBtn.insertAdjacentElement("beforebegin", b);
        renderBanner();
      }
    }
    (window.__uxPreEnter = window.__uxPreEnter || []).push(namesInject);
    // debounce נגד לולאות — עדכון הבאנר אחרי שינויים אחרים
    var pendingNames = null;
    new MutationObserver(function () {
      namesInject();
      if (pendingNames) return;
      pendingNames = setTimeout(function () {
        pendingNames = null;
        namesInject();
        renderBanner();
      }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  });

  /* ── 30. יארצייטים ואזכרות ─────────────────────────────────────── */
  safe("yahrzeits", function () {
    var KEY = "lux_yahrzeits";
    var MONTHS = ["תשרי", "חשוון", "כסלו", "טבת", "שבט", "אדר", "אדר א׳", "אדר ב׳", "ניסן", "אייר", "סיוון", "תמוז", "אב", "אלול"];
    function normM(s) {
      return String(s || "").replace(/[׳״'"]/g, "").replace("מרחשוון", "חשוון").replace("מר חשוון", "חשוון").replace("סיון", "סיוון").trim();
    }
    function hebDayNum(date) {
      try { return parseInt(new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric" }).format(date), 10); } catch (e) { return 0; }
    }
    function hebMonthName(date) {
      try { return new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" }).format(date); } catch (e) { return ""; }
    }
    function toHebDayStr(n) {
      var tbl = ["", "א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ז'", "ח'", "ט'", "י'", 'י"א', 'י"ב', 'י"ג', 'י"ד', 'ט"ו', 'ט"ז', 'י"ז', 'י"ח', 'י"ט', "כ'", 'כ"א', 'כ"ב', 'כ"ג', 'כ"ד', 'כ"ה', 'כ"ו', 'כ"ז', 'כ"ח', 'כ"ט', "ל'"];
      return tbl[n] || n;
    }
    // היום שממנו סופרים: היום האזרחי, ואחרי צאת הכוכבים (7.083°) — מחר; בצהריים. אותו כלל כמו הברכה בראש הדף
    function yzBaseDate() {
      var b = new Date();
      try {
        var tz0 = typeof window._prayerZman === "function" ? window._prayerZman(new Date(), "tzeit7083deg") : null;
        var z = window._lastZData;
        var tzeit = tz0 ? tz0.getTime() : (z && z.times && z.times.tzeit7083deg ? new Date(z.times.tzeit7083deg).getTime() : null);
        // היום האזרחי הבא (setDate) — לא ‎+24 שעות: בערב המעבר לשעון קיץ, 23:00–24:00, זה יצא מחרתיים
        if (tzeit !== null ? Date.now() > tzeit : b.getHours() >= 20) b.setDate(b.getDate() + 1);
      } catch (e) {}
      b.setHours(12, 0, 0, 0);
      return b;
    }
    // מציאת התאריך הלועזי הקרוב של יארצייט (סריקת 400 יום קדימה)
    // census א35: "אדר א'/ב'" בשנה פשוטה — אדר של השנה הזו (לא קפיצה לאדר ב' של שנה הבאה); ל' בחודש שהשנה יש
    // בו כ"ט ימים — כ"ט באותו חודש עם הערה (missing30), ולא בלי תאריך ובלי תזכורת
    function nextDate(item) {
      var target = normM(item.m);
      function scan(day) {
        var exact = null, adarFallback = null;
        // לפי ימים אזרחיים (setDate) בצהריים — צעדים של 24 שעות בלילה סמוך למעבר שעון
        // דילגו על יום או ספרו אותו פעמיים. מצאת הכוכבים — מהיום של מחר (היום העברי מתחלף בצאת,
        // כמו התאריך בראש הדף; עד 11/2026 לפי התאריך הלועזי — בערב היארצייט הוצג "מחר")
        var base = yzBaseDate();
        for (var i = 0; i < 400; i++) {
          var d = new Date(base.getTime());
          d.setDate(base.getDate() + i);
          if (hebDayNum(d) !== day) continue;
          var m = normM(hebMonthName(d));
          if (m === target && !exact) { exact = { date: d, days: i }; break; }
          // שנה פשוטה ("אדר" בלי א'/ב') — כל יארצייט של אדר נופל בו
          if (m === "אדר" && target.indexOf("אדר") === 0) { exact = { date: d, days: i }; break; }
          if (target.indexOf("אדר") === 0 && m.indexOf("אדר") === 0 && !adarFallback) adarFallback = { date: d, days: i };
        }
        return exact || adarFallback;
      }
      var r = scan(item.d);
      if (!r && item.d === 30) {
        r = scan(29);
        if (r) r.missing30 = true;
      }
      return r;
    }
    function items() { return jget(KEY, []); }
    function openEditor() {
      var ov = luxSheet("lux-yz-editor",
        '<h3 class="lux-sheet-title">🕯️ יארצייטים ואזכרות</h3>' +
        '<p class="lux-sheet-note">תזכורת תוצג בדף הראשי בשבוע שלפני התאריך</p>' +
        '<div id="lux-yz-list"></div>' +
        '<div class="lux-names-add">' +
          '<input type="text" id="lux-yz-name" class="lux-sheet-input" maxlength="40" placeholder=\'לדוגמה: סבא יוסף ז"ל\'>' +
          '<div style="display:flex;gap:0.4rem;">' +
            '<select id="lux-yz-day" class="lux-sheet-input" aria-label="יום בחודש העברי" style="flex:1;">' +
              Array.apply(null, Array(30)).map(function (_, i) { return '<option value="' + (i + 1) + '">' + toHebDayStr(i + 1) + "</option>"; }).join("") +
            "</select>" +
            '<select id="lux-yz-month" class="lux-sheet-input" aria-label="חודש עברי" style="flex:1.4;">' + MONTHS.map(function (m) { return "<option>" + m + "</option>"; }).join("") + "</select>" +
          "</div>" +
          '<button type="button" class="lux-sheet-primary" id="lux-yz-add">➕ הוסף</button>' +
        "</div>" +
        '<div class="lux-sheet-actions"><button type="button" class="lux-sheet-cancel">סגור</button></div>');
      if (!ov) return;
      function drawList() {
        var list = ov.querySelector("#lux-yz-list");
        var arr = items();
        list.innerHTML = arr.length
          ? arr.map(function (x, i) {
              var nd = nextDate(x);
              // "היום"/"מחר" — לא "בעוד 0/1 ימים" (census א30)
              var when = nd ? nd.date.toLocaleDateString("he-IL", { day: "numeric", month: "long" }) + (nd.days === 0 ? " (היום)" : nd.days === 1 ? " (מחר)" : " (בעוד " + nd.days + " ימים)") + (nd.missing30 ? ' — השנה אין ל׳ בחודש; יש נוהגים בכ״ט ויש בא׳ בחודש הבא' : "") : "";
              return '<div class="lux-nm-row"><span>' + esc(x.n) + " — " + toHebDayStr(x.d) + " ב" + esc(x.m) + (when ? " <small>" + when + "</small>" : "") + '</span><button type="button" data-i="' + i + '" aria-label="מחק">🗑️</button></div>';
            }).join("")
          : '<p class="lux-sheet-note" style="opacity:0.7;">אין עדיין תאריכים שמורים</p>';
        list.querySelectorAll("button").forEach(function (b) {
          b.addEventListener("click", function () {
            var arr2 = items();
            arr2.splice(parseInt(b.dataset.i, 10), 1);
            jset(KEY, arr2);
            drawList();
            renderBanner();
          });
        });
      }
      drawList();
      ov.querySelector("#lux-yz-add").addEventListener("click", function () {
        var n = (ov.querySelector("#lux-yz-name").value || "").trim().slice(0, 40);
        if (!n) return;
        var arr = items();
        arr.push({ n: n, d: parseInt(ov.querySelector("#lux-yz-day").value, 10), m: ov.querySelector("#lux-yz-month").value });
        jset(KEY, arr);
        ov.querySelector("#lux-yz-name").value = "";
        drawList();
        renderBanner();
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-yz-editor"); });
    }
    function renderBanner() {
      var old = document.getElementById("lux-yz-banner");
      if (old) old.remove();
      var soon = [];
      items().forEach(function (x) {
        var nd = nextDate(x);
        if (nd && nd.days <= 7) soon.push({ x: x, nd: nd });
      });
      if (!soon.length) return;
      var el = document.createElement("div");
      el.id = "lux-yz-banner";
      el.innerHTML = soon.map(function (s) {
        var when = s.nd.days === 0 ? "היום" : s.nd.days === 1 ? "מחר" : "בעוד " + s.nd.days + " ימים";
        return "🕯️ יארצייט: <b>" + esc(s.x.n) + "</b> — " + toHebDayStr(s.x.d) + " ב" + esc(s.x.m) + " (" + when + ")";
      }).join("<br>");
      var banner = document.getElementById("lux-day-banner");
      var greet = document.getElementById("lux-greeting");
      if (banner) banner.insertAdjacentElement("afterend", el);
      else if (greet) greet.insertAdjacentElement("afterend", el);
    }
    // כפתור בהגדרות
    var anchor = luxSettingsAnchor(["lux-nav-edit-btn"]);
    if (anchor && anchor.parentElement && !document.getElementById("lux-yz-btn")) {
      var field = document.createElement("div");
      field.innerHTML =
        '<label class="block text-sm font-bold text-slate-500 dark:text-slate-400 mb-2">תזכורות אישיות</label>' +
        '<button type="button" id="lux-yz-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3">' +
          '<span class="font-semibold text-sm">🕯️ יארצייטים ואזכרות</span>' +
          '<span class="text-slate-500 dark:text-slate-400 text-xs">תזכורת אוטומטית</span>' +
        "</button>";
      anchor.parentElement.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-yz-btn").addEventListener("click", openEditor);
    }
    setTimeout(renderBanner, 2500);
    // הבאנר מתחלף בדף פתוח כשהיום העברי מתחלף (צאת הכוכבים) — בלי לחכות לטעינה מחדש
    var yzLastBase = null;
    setInterval(function () {
      var k = yzBaseDate().toDateString();
      if (yzLastBase !== null && k !== yzLastBase && items().length) renderBanner();
      yzLastBase = k;
    }, 60000);
  });

  /* ── 31. הישגים ────────────────────────────────────────────────── */
  safe("achievements", function () {
    // מונה ימי ביקור
    var v = jget("lux_visits", { count: 0, last: null });
    var todayStr = luxTodayIso();
    if (v.last !== todayStr) { v.count++; v.last = todayStr; jset("lux_visits", v); }
    // סימון ברכת לבנה (להישג)
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".levana-blessed-btn")) jset("lux_levana_done", 1);
    }, { passive: true });

    function badges() {
      var streak = jget("lux_streak", { count: 0 }).count || 0;
      var read = jget("lux_tehillim_read", []).length;
      var comps = jget("lux_tehillim_completions", 0);
      var visits = jget("lux_visits", { count: 0 }).count;
      var levana = !!jget("lux_levana_done", 0);
      var namesCnt = jget("lux_prayer_names", []).length;
      return [
        { i: "🔥", t: "3 ימי לימוד ברצף", on: streak >= 3 },
        { i: "🔥", t: "שבוע לימוד ברצף", on: streak >= 7 },
        { i: "👑", t: "חודש לימוד ברצף", on: streak >= 30 },
        { i: "📖", t: "10 פרקי תהילים", on: read >= 10 || comps > 0 },
        { i: "📖", t: "50 פרקי תהילים", on: read >= 50 || comps > 0 },
        { i: "🏆", t: "סיום ספר תהילים", on: comps >= 1 },
        { i: "🌙", t: "ברכת הלבנה", on: levana },
        { i: "🙏", t: "מתפלל למען אחרים", on: namesCnt > 0 },
        { i: "⭐", t: "שבוע של ביקורים", on: visits >= 7 },
        { i: "💎", t: "30 ימי ביקור", on: visits >= 30 },
        { i: "✡️", t: "100 ימי ביקור", on: visits >= 100 }
      ].concat(window._luxStudyBadges ? window._luxStudyBadges() : []);
    }
    function openScreen() {
      var list = badges();
      var unlocked = list.filter(function (b) { return b.on; }).length;
      var ov = luxSheet("lux-achievements",
        '<h3 class="lux-sheet-title">🏆 ההישגים שלי</h3>' +
        '<p class="lux-sheet-note">נפתחו ' + unlocked + " מתוך " + list.length + " הישגים</p>" +
        '<div class="lux-ach-grid">' +
          list.map(function (b) {
            return '<div class="lux-ach' + (b.on ? " lux-ach-on" : "") + '"><span class="lux-ach-ico">' + b.i + '</span><span class="lux-ach-txt">' + b.t + "</span></div>";
          }).join("") +
        "</div>" +
        '<div class="lux-sheet-actions"><button type="button" class="lux-sheet-cancel">סגור</button></div>');
      if (!ov) return;
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-achievements"); });
    }
    // כפתור בהגדרות + לחיצה על תג הרצף
    var anchor = luxSettingsAnchor(["lux-yz-btn", "lux-nav-edit-btn"]);
    if (anchor && !document.getElementById("lux-ach-btn")) {
      var host = anchor.closest("div");
      var field = document.createElement("div");
      field.innerHTML =
        '<button type="button" id="lux-ach-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3" style="margin-top:0.75rem;">' +
          '<span class="font-semibold text-sm">🏆 ההישגים שלי</span>' +
          '<span class="text-slate-500 dark:text-slate-400 text-xs">תגי זהב</span>' +
        "</button>";
      host.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-ach-btn").addEventListener("click", openScreen);
    }
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("#lux-streak")) openScreen();
    }, { passive: true });
  });

  /* ═══════════════════════════════════════════════════════════════
     LUX 5 — זכירת מיקום, מצפן, החלקות מגע, סיור מודרך, סליחות
     ═══════════════════════════════════════════════════════════════ */

  /* ── 33. זכירת מיקום GPS — בלי לבקש אישור מחדש בכל כניסה ───────── */
  safe("geoMemory", function () {
    if (!navigator.geolocation || !navigator.geolocation.getCurrentPosition) return;
    var KEY = "lux_last_geo";
    var FRESH_MS = 30 * 24 * 60 * 60 * 1000; // אחרי חודש מנסים רענון אמיתי
    function readCache() {
      var c = jget(KEY, null);
      if (c && typeof c.lat === "number" && typeof c.lon === "number") return c;
      try {
        var g = JSON.parse(localStorage.getItem("moadim_gps") || "null");
        if (g && typeof g.lat === "number" && typeof g.lon === "number")
          return { lat: g.lat, lon: g.lon, ts: 0 };
      } catch (e) {}
      return null;
    }
    function fakePos(c) {
      return {
        coords: {
          latitude: c.lat, longitude: c.lon, accuracy: 300,
          altitude: null, altitudeAccuracy: null, heading: null, speed: null
        },
        timestamp: c.ts || Date.now()
      };
    }
    var orig = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    // העטיפה כאן מחזירה מיקום שמור בלי לשאול — לקוראים כלליים. מיקום האתר עצמו
    // (script.js: כפתור ה-GPS והרענון האוטומטי בכל כניסה, דגל moadim_geo_auto)
    // צריך מיקום ושגיאות אמיתיים ולכן קורא לפונקציה המקורית, ומעדכן את KEY בעצמו.
    window.__luxGeoNativeGetPos = orig;
    function realCall(success, error, opts) {
      orig(function (pos) {
        try {
          jset(KEY, { lat: pos.coords.latitude, lon: pos.coords.longitude, ts: Date.now() });
        } catch (e) {}
        if (success) success(pos);
      }, error, opts);
    }
    navigator.geolocation.getCurrentPosition = function (success, error, opts) {
      var cached = readCache();
      if (!cached) { realCall(success, error, opts); return; }
      var useCached = function () { if (success) success(fakePos(cached)); };
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: "geolocation" }).then(function (st) {
          if (st.state === "granted") {
            // ההרשאה קבועה — אין חלון; מרעננים באמת ונופלים למטמון בשגיאה
            realCall(success, function () { useCached(); }, opts);
          } else if (st.state === "prompt" && cached.ts && (Date.now() - cached.ts) > FRESH_MS) {
            // המיקום השמור ישן מאוד — שווה רענון אמיתי; בביטול חוזרים למטמון
            realCall(success, function () { useCached(); }, opts);
          } else {
            // משתמשים במיקום השמור מיד — בלי חלון אישור
            useCached();
          }
        }).catch(useCached);
      } else {
        useCached();
      }
    };

    // מצפן (iOS): דילוג אוטומטי על שלב "אישור חיישנים" אם אושר בעבר
    var CFLAG = "lux_compass_perm";
    if (typeof window.openCompass === "function" &&
        typeof DeviceOrientationEvent !== "undefined" &&
        typeof DeviceOrientationEvent.requestPermission === "function") {
      var origCompass = window.openCompass;
      window.openCompass = function () {
        var out = origCompass.apply(this, arguments);
        try {
          if (localStorage.getItem(CFLAG) === "1") {
            DeviceOrientationEvent.requestPermission().then(function (res) {
              if (res === "granted") {
                var btn = document.getElementById("btn-compass-permission");
                if (btn) btn.classList.add("hidden");
                if (typeof window.bindCompass === "function") window.bindCompass();
              }
            }).catch(function () {});
          }
        } catch (e) {}
        return out;
      };
      document.addEventListener("click", function (ev) {
        if (!ev.target.closest || !ev.target.closest("#btn-compass-permission")) return;
        setTimeout(function () {
          var btn = document.getElementById("btn-compass-permission");
          if (btn && btn.classList.contains("hidden")) {
            try { localStorage.setItem(CFLAG, "1"); } catch (e) {}
          }
        }, 1200);
      }, { passive: true });
    }
  });

  /* ── 34. החלקת אצבע בקרוסלות (דברי תורה, הילולות, לוח שנה) ─────── */
  safe("swipeCarousels", function () {
    if (!("ontouchstart" in window)) return;
    // RTL: החלקה ימינה = קדימה (כמו דפדוף בספר עברי), החלקה שמאלה = אחורה
    var MAP = [
      { root: "#moad-torah-modal", next: "#moad-next", prev: "#moad-prev" },
      { root: "#hilulot-modal", next: "#hil-next", prev: "#hil-prev" },
      {
        root: "#calendar-modal",
        nextFn: function () { if (typeof window.changeMonth === "function") window.changeMonth(1); },
        prevFn: function () { if (typeof window.changeMonth === "function") window.changeMonth(-1); }
      },
      {
        root: "#hilulot-cal-modal",
        nextFn: function () { if (typeof window._hilCalNav === "function") window._hilCalNav(1); },
        prevFn: function () { if (typeof window._hilCalNav === "function") window._hilCalNav(-1); }
      },
      { root: "#lux-stories", next: ".lux-st-tap-next", prev: ".lux-st-tap-prev" },
      { root: "#lux-tour-overlay", next: ".lux-tour-next", prev: ".lux-tour-prev" }
    ];
    var sx = null, sy = null, entry = null;
    document.addEventListener("touchstart", function (e) {
      entry = null; sx = null; sy = null;
      for (var i = 0; i < MAP.length; i++) {
        var rootEl = document.querySelector(MAP[i].root);
        if (rootEl && !rootEl.classList.contains("hidden") && rootEl.contains(e.target)) {
          entry = MAP[i];
          break;
        }
      }
      if (!entry) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener("touchend", function (e) {
      if (!entry || sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      var en = entry;
      entry = null; sx = null; sy = null;
      // תנועה אופקית מובהקת בלבד — לא מפריעים לגלילה אנכית
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      var fwd = dx > 0; // ימינה = הבא
      function clickBtn(sel) {
        var b = document.querySelector(sel);
        if (b && !b.disabled) b.click();
      }
      if (fwd) { if (en.nextFn) en.nextFn(); else clickBtn(en.next); }
      else { if (en.prevFn) en.prevFn(); else clickBtn(en.prev); }
      if (navigator.vibrate) { try { navigator.vibrate(6); } catch (err) {} }
    }, { passive: true });
  });

  /* ── 35. סיור מודרך בכל האתר ───────────────────────────────────── */
  // כל שלב: sel (האלמנט הגלוי הראשון שתואם) או els() (כמה אלמנטים — מודגש המלבן המשותף),
  // ו-ctx אופציונלי — מה שהשלב צריך פתוח: "grid" (הגריד המורחב של התפילות), "hilulot"
  // (חלון ההילולות), "settings" (ההגדרות). מעבר להקשר אחר סוגר את הקודם (חלונות — דרך
  // history, כמו ה-X) ופותח את הבא; סוף הסיור מחזיר הכול למצב שלפניו.
  // 10/2026: נוספו הגריד המורחב, הלימוד היומי, לוח ההילולות, המצפן וסדר הכפתורים בהגדרות;
  // הוסרו הברכה האישית, גלגל השנה והפנינה היומית; "ניווט מהיר" אוחד לשלב ההגדרות.
  safe("siteTour", function () {
    function prayerBtn(fn) {
      return document.querySelector('#prayer-grid-wrap button[onclick^="' + fn + '("]');
    }
    var STEPS = [
      { sel: "#lux-moon", t: "הירח החי 🌙", d: "כך נראה הירח בשמים ממש עכשיו. לחיצה מציגה את יום המולד — וממשיכה לברכת הלבנה." },
      { sel: "#btn-shul-mikve", t: "בתי כנסת ומקוואות 🕍", d: "מציאת בתי כנסת, מקוואות וציוני צדיקים הקרובים אליכם — עם ניווט ישיר בוויז." },
      { sel: 'button[onclick="openCompass()"]', t: "מצפן התפילה 🧭", d: "לאן פונים בתפילה? המצפן מראה את הכיוון המדויק לירושלים ולמקום המקדש מכל מקום שבו אתם נמצאים (בטלפון עם חיישן מצפן). הוא מחכה לכם גם בראש תפילות שחרית, מנחה וערבית." },
      { sel: "#btn-open-calendar", t: "לוח שנה חודשי 📅", d: "לוח שנה עברי-לועזי מלא עם כל החגים, ראשי החודשים והפרשות. אפשר לדפדף בין חודשים גם בהחלקת אצבע." },
      { sel: "#shabbat-countdown-wrap", t: "ספירה לאחור לשבת 🕯️", d: "כמה זמן נשאר עד כניסת השבת או החג. לחיצה מציגה את כל פרטי השבת: הדלקת נרות, הבדלה ופרשת השבוע." },
      { sel: "#prayer-grid-wrap", ctx: "grid", t: "תפילות בלחיצה 🙏", d: "שחרית, מנחה וערבית, ברכות השחר, ברכת המזון, תפילת הדרך, תהילים ועוד — לחיצה אחת פותחת את הנוסח המלא לפי הנוסח שלכם, וכל תוספת של היום (יעלה ויבוא, על הניסים, עננו…) כבר בפנים ומסומנת בצבע." },
      { els: function () { return [prayerBtn("openTefilotNosafotPage"), prayerBtn("openSefarimNosafimPage")]; }, ctx: "grid", t: "תפילות נוספות וספרייה תורנית 📚", d: "ב\"תפילות נוספות\" — פרק שירה, תיקון היסוד, סדר ברית מילה ושבע ברכות, חנוכת הבית, תפילות בציוני צדיקים, התרת נדרים ועוד. ב\"ספרים נוספים\" — ספרייה רחבה לקריאה: תנ\"ך, משנה, תלמוד בבלי וירושלמי עם מפרשים, זוהר, שולחן ערוך ומשנה ברורה, ספרי מוסר וחסידות." },
      { sel: "#dashboard-state", t: "המבט היומי ✨", d: "התאריך העברי, השבת הקרובה ופרשת השבוע, ברכת הלבנה והמועד הבא — הכל במבט אחד. לחיצה על כרטיס פותחת את הפרטים." },
      { sel: "#hilulot-inner", ctx: "hilulot", t: "לוח ההילולות 🕯️", d: "הצדיקים שיום ההילולא שלהם חל היום — ולרבים מהם גם דבר תורה. בחיצים עוברים ליום אחר, ולמטה — לוח הילולות לחודש שלם. נפתח בלחיצה על כרטיס \"התאריך היום\"." },
      { sel: "#study-links", t: "הלימוד היומי 📜", d: "ארבעה לימודים קבועים שמתעדכנים מעצמם בכל יום: שניים מקרא ואחד תרגום על פרשת השבוע, חוק לישראל, הדף היומי ודבר תורה לחודש העברי. לחיצה פותחת את הלימוד של היום." },
      { els: function () { var z = document.getElementById("zmanim-details"); return [z && z.parentElement]; }, t: "זמני היום 🕰️", d: "כל זמני ההלכה לפי המיקום שלכם: עלות השחר, זמני ק\"ש, שקיעה וצאת הכוכבים. אפשר גם לשתף כתמונה מעוצבת או להדפיס." },
      { sel: "#lux-plan-row", t: "סדר לימוד אישי 🎯", d: "בוחרים ספר — תהילים, משנה, בן איש חי ועוד — קובעים קצב, והאתר מחלק את הלימוד לימים, מציג בכל יום את המנה, עוקב אחרי ההתקדמות ומעניק תגי התמדה." },
      { sel: "#mainSearch", t: "חיפוש חכם 🔍", d: "הקלידו כל דבר — תפילה, ספר, זמן או חג — ותקבלו קפיצה ישירה אליו." },
      { sel: "#resultsGrid .event-card", t: "החגים הקרובים 🗓️", d: "כל המועדים הקרובים עם זמני כניסה ויציאה. בכל כרטיס: סנכרון ליומן, דבר תורה מיוחד ושיתוף בוואטסאפ." },
      { els: function () {
          var po = document.querySelector('#settings-modal button[onclick="openPrayerOrderEditor()"]');
          var ne = document.getElementById("lux-nav-edit-btn");
          return [po && po.parentElement, ne && ne.parentElement];
        }, ctx: "settings", t: "ההגדרות — הכל לפי הטעם שלכם ⚙️", d: "כאן קובעים את נוסח התפילה, שיטת הזמנים, גודל הכיתוב, העיצוב וההתראות. ואפשר לשנות את סדר הכפתורים באתר: לגרור את כפתורי התפילות לסדר שנוח לכם (שלושת הראשונים בשורה הראשית), ולבחור אילו קיצורים יופיעו בסרגל הניווט התחתון. זהו — אתם מוכנים! 🙌" }
    ];
    var PAD = 8, GAP = 14;
    var idx = 0, overlay = null, hi = null, tip = null;
    var curCtx = null, gridOpenedByTour = false, busy = false, seq = 0;

    var CTX = {
      grid: {
        isOpen: function () { var g = document.getElementById("prayer-more-grid"); return !!g && !g.classList.contains("hidden"); },
        open: function () {
          if (this.isOpen() || typeof window.toggleMorePrayers !== "function") return;
          window.toggleMorePrayers();
          gridOpenedByTour = true;
        },
        // הגריד חוזר למצב שהיה לפני הסיור — נסגר רק אם הסיור פתח אותו
        close: function () {
          if (gridOpenedByTour && this.isOpen()) window.toggleMorePrayers();
          gridOpenedByTour = false;
        }
      },
      hilulot: {
        isOpen: function () { return !!document.getElementById("hilulot-modal"); },
        open: function () { if (!this.isOpen() && typeof window.openHilulotModal === "function") window.openHilulotModal(0); },
        close: function () { if (this.isOpen()) window._closePopupViaBack("hilulot-modal"); }
      },
      settings: {
        isOpen: function () { var m = document.getElementById("settings-modal"); return !!m && !m.classList.contains("hidden"); },
        open: function () { if (!this.isOpen() && typeof window.toggleSettings === "function") window.toggleSettings(); },
        close: function () { if (this.isOpen()) window._closePopupViaBack("settings-modal"); }
      }
    };

    function visible(el) {
      if (!el) return false;
      if (el.getClientRects().length === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    }
    function pick(sel) {
      var all = document.querySelectorAll(sel);
      for (var i = 0; i < all.length; i++) if (visible(all[i])) return all[i];
      return null;
    }
    function stepEls(s) {
      return (s.els ? s.els() : [pick(s.sel)]).filter(visible);
    }
    function unionRect(list) {
      var t = Infinity, l = Infinity, b = -Infinity, r = -Infinity;
      list.forEach(function (el) {
        var q = el.getBoundingClientRect();
        t = Math.min(t, q.top); l = Math.min(l, q.left); b = Math.max(b, q.bottom); r = Math.max(r, q.right);
      });
      return { top: t, left: l, bottom: b, right: r, width: r - l, height: b - t };
    }
    function inFixed(el) {
      for (var n = el; n && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).position === "fixed") return true;
      }
      return false;
    }
    // גבול עליון לשלב בדף — מתחת לסרגל העליון הקבוע (בחלון פתוח הסרגל מוסתר מאחוריו)
    function topSafe() {
      if (curCtx === "hilulot" || curCtx === "settings") return 12;
      var tb = document.getElementById("lux-topbar");
      if (tb && visible(tb) && getComputedStyle(tb).position === "fixed") return Math.max(12, tb.getBoundingClientRect().bottom + 6);
      return 12;
    }

    // בזמן הסיור לחיצות מחוץ לכרטיס לא מפעילות את הדף (חלון שנפתח מתחת לסיור שבר אותו);
    // הגלילה נשארת חופשית. ה-X האוניברסלי (§46) של שכבת הסיור = יציאה מסודרת מהסיור
    function blockClick(e) {
      if (tip && tip.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      var x = e.target.closest && e.target.closest(".lux-ux");
      if (x && x.__luxFor === overlay) endTour();
    }
    function endTour() {
      seq++;
      busy = false;
      if (overlay) overlay.remove();
      overlay = hi = tip = null;
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", placeSoon, true);
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("click", blockClick, true);
      var c = curCtx;
      curCtx = null;
      if (c) CTX[c].close();
    }
    // "חזרה" (כפתור הטלפון / Esc) סגרה את החלון של השלב — יוצאים מהסיור
    function onPop() {
      setTimeout(function () {
        if (!overlay || busy) return;
        if (curCtx && curCtx !== "grid" && !CTX[curCtx].isOpen()) { curCtx = null; endTour(); }
      }, 60);
    }
    var placeT = null;
    function placeSoon() {
      if (placeT) return;
      placeT = setTimeout(function () { placeT = null; place(); }, 60);
    }
    function place() {
      if (!overlay) return;
      var s = STEPS[idx];
      var list = s ? stepEls(s) : [];
      if (!list.length) return;
      var r = unionRect(list);
      var vh = window.innerHeight;
      var tipH = tip.offsetHeight || 190;
      var top = r.top - PAD, bottom = r.bottom + PAD;
      var maxBottom = vh - 12 - GAP - tipH;
      var tipTop;
      if (bottom <= maxBottom) tipTop = bottom + GAP;
      else if (top - GAP - tipH >= 12) tipTop = top - GAP - tipH;
      else {
        // אלמנט גבוה מהמסך (זמני היום, חלון ההילולות): מודגש החלק העליון והכרטיס יושב מתחתיו
        bottom = Math.max(top + 40, maxBottom);
        tipTop = bottom + GAP;
      }
      hi.style.top = top + "px";
      hi.style.left = (r.left - PAD) + "px";
      hi.style.width = (r.width + PAD * 2) + "px";
      hi.style.height = (bottom - top) + "px";
      tip.style.top = Math.max(12, Math.min(tipTop, vh - tipH - 12)) + "px";
    }
    // גלילה כך שהאלמנט והכרטיס שמתחתיו נכנסים יחד למסך (גבוה מדי — ראש האלמנט בראש המסך)
    function scrollToStep(list) {
      var first = list[0];
      if (inFixed(first)) {
        // בתוך חלון פתוח — גוללים את החלון עצמו; בסרגל קבוע אין מה לגלול
        if (curCtx === "hilulot" || curCtx === "settings") first.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      var r = unionRect(list);
      var ts = topSafe();
      var tipH = tip.offsetHeight || 190;
      var need = r.height + PAD * 2 + GAP + tipH;
      var avail = window.innerHeight - ts - 12;
      var targetTop = need <= avail ? ts + (avail - need) / 2 + PAD : ts + PAD;
      window.scrollTo({ top: Math.max(0, window.scrollY + r.top - targetTop), behavior: "smooth" });
    }
    function waitClosed(c, cb) {
      var t0 = Date.now();
      (function poll() {
        if (!CTX[c].isOpen() || Date.now() - t0 > 1500) return cb();
        setTimeout(poll, 50);
      })();
    }
    function switchCtx(next, cb) {
      if (curCtx === next) return cb();
      var prev = curCtx;
      curCtx = next;
      function openNext() {
        if (!next) return cb();
        CTX[next].open();
        // החלון צריך רגע להיפרס לפני המדידה (המיקום מתעדכן שוב בסוף אנימציית הפתיחה)
        setTimeout(cb, 160);
      }
      if (prev) { CTX[prev].close(); waitClosed(prev, openNext); }
      else openNext();
    }
    function render() {
      var s = STEPS[idx];
      tip.innerHTML =
        '<div class="lux-tour-title">' + s.t + "</div>" +
        '<div class="lux-tour-desc">' + s.d + "</div>" +
        '<div class="lux-tour-dots" role="img" aria-label="שלב ' + (idx + 1) + " מתוך " + STEPS.length + '">' + STEPS.map(function (_, i) {
          return '<span aria-hidden="true" class="' + (i === idx ? "lux-td-on" : "") + '"></span>';
        }).join("") + "</div>" +
        '<div class="lux-tour-btns">' +
          '<button type="button" class="lux-tour-skip">דלג</button>' +
          (idx > 0 ? '<button type="button" class="lux-tour-prev">→ הקודם</button>' : "") +
          '<button type="button" class="lux-tour-next">' + (idx === STEPS.length - 1 ? "סיום 🎉" : "הבא ←") + "</button>" +
        "</div>";
      tip.querySelector(".lux-tour-next").addEventListener("click", function () { if (!busy) go(idx + 1, 1); });
      var pv = tip.querySelector(".lux-tour-prev");
      if (pv) pv.addEventListener("click", function () { if (!busy) go(idx - 1, -1); });
      tip.querySelector(".lux-tour-skip").addEventListener("click", endTour);
      // הכרזה ופוקוס לשלב החדש (בודק jc-screens, 30/10/2026): עד כאן הכרטיס נכתב מחדש בשקט והפוקוס נשאר מאחור
      tip.setAttribute("aria-live", "polite");
      try { tip.querySelector(".lux-tour-next").focus({ preventScroll: true }); } catch (e) {}
    }
    // מעבר לשלב i בכיוון dir — שלב שהאלמנט שלו לא קיים/מוסתר (גם אחרי פתיחת ההקשר) מדולג
    function go(i, dir) {
      if (!overlay) return;
      if (i < 0) { i = 0; dir = 1; }
      if (i >= STEPS.length) { endTour(); luxConfetti(); return; }
      var token = ++seq;
      busy = true;
      switchCtx(STEPS[i].ctx || null, function () {
        if (token !== seq || !overlay) return;
        var list = stepEls(STEPS[i]);
        if (!list.length) { busy = false; go(i + dir, dir); return; }
        busy = false;
        idx = i;
        render();
        scrollToStep(list);
        place();
        overlay.style.visibility = "";
        // ממתינים לגלילה/לאנימציית הפתיחה ואז ממקמים שוב
        setTimeout(place, 350);
        setTimeout(place, 750);
      });
    }
    function startTour() {
      // סיור קודם שעדיין פתוח — סוגרים קודם (מונע שכבות כפולות)
      endTour();
      document.querySelectorAll("#lux-tour-overlay").forEach(function (o) { o.remove(); });
      // הסיור נפתח בדרך כלל מההגדרות — סוגרים אותן ומחכים שייסגרו לפני השלב הראשון
      CTX.settings.close();
      overlay = document.createElement("div");
      overlay.id = "lux-tour-overlay";
      // (11/2026) השלב הראשון מגיע רק אחרי שההגדרות נסגרות — עד אז השכבה מוסתרת ובלי אנימציית
      // הכניסה של _uxEnter, אחרת כרטיס ריק עולה בראש המסך והמסך מוחשך בלי הסבר
      overlay.setAttribute("data-ux-instant", "");
      overlay.style.visibility = "hidden";
      overlay.innerHTML = '<div id="lux-tour-hi"></div><div id="lux-tour-tip"></div>';
      document.body.appendChild(overlay);
      hi = overlay.querySelector("#lux-tour-hi");
      tip = overlay.querySelector("#lux-tour-tip");
      window.addEventListener("resize", place);
      window.addEventListener("scroll", placeSoon, true);
      window.addEventListener("popstate", onPop);
      document.addEventListener("click", blockClick, true);
      busy = true;
      waitClosed("settings", function () { setTimeout(function () { go(0, 1); }, 150); });
    }
    window.luxStartTour = startTour;

    // כפתור בהגדרות — מעל כפתור ההישגים
    function inject() {
      var anchor = luxSettingsAnchor(["lux-ach-btn", "lux-yz-btn", "lux-nav-edit-btn"]);
      if (!anchor || document.getElementById("lux-tour-btn")) return;
      var host = anchor.closest("div");
      var field = document.createElement("div");
      field.innerHTML =
        '<button type="button" id="lux-tour-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3" style="margin-top:0.75rem;">' +
          '<span class="font-semibold text-sm">🧭 סיור מודרך באתר</span>' +
          '<span class="text-slate-500 dark:text-slate-400 text-xs">הכירו את כל הפיצ\'רים</span>' +
        "</button>";
      host.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-tour-btn").addEventListener("click", startTour);
    }
    inject();
    setTimeout(inject, 2000);
  });

  /* ── 36. סליחות — כרטיס עונתי + קורא מלא לפי נוסח ──────────────── */
  safe("selichot", function () {
    function hebDayNum(d) {
      try { return parseInt(new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric" }).format(d), 10) || 0; } catch (e) { return 0; }
    }
    function hebMonthName(d) {
      try {
        return new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" }).format(d)
          .replace("מרחשוון", "חשוון").replace("סיון", "סיוון");
      } catch (e) { return ""; }
    }
    // עונת הסליחות: מא' באלול (מנהג עדות המזרח) ועד ערב יום כיפור (ט' תשרי)
    function seasonInfo() {
      var d = new Date();
      var m = hebMonthName(d), day = hebDayNum(d);
      if (m === "אלול") return { active: true, month: "אלול", day: day };
      if (m === "תשרי" && day <= 9) return { active: true, month: "תשרי", day: day };
      return { active: false };
    }
    var season = seasonInfo();
    // הקורא עצמו זמין כל השנה (10/2026 — "תפילות המועדים" בתפילות נוספות); הכרטיס בדף הראשי — רק בעונה

    var NUSACH_MAP = {
      mizrahi: { label: "עדות המזרח", index: "Selichot Edot HaMizrach", byDay: false },
      sfard: { label: "ספרד", index: "Selichot Nusach Polin", byDay: true },
      ashkenaz: { label: "אשכנז (ליטא)", index: "Selichot Nusach Ashkenaz Lita", byDay: true }
    };
    var DAY_NODES = [
      { en: "First Day", he: "יום ראשון" },
      { en: "Second Day", he: "יום שני" },
      { en: "Third Day", he: "יום שלישי" },
      { en: "Fourth Day", he: "יום רביעי" },
      { en: "Fifth Day", he: "יום חמישי" },
      { en: "Sixth Day", he: "יום שישי" },
      { en: "Seventh Day", he: "יום שביעי" },
      { en: "Erev Rosh Hashana", he: "ערב ראש השנה" },
      { en: "Fast of Gedaliah", he: "צום גדליה" },
      { en: "Second Day of the Ten Days of Penitence", he: "ב' דעשי\"ת" },
      { en: "Third Day of the Ten Days of Penitence", he: "ג' דעשי\"ת" },
      { en: "Fourth Day of the Ten Days of Penitence", he: "ד' דעשי\"ת" },
      { en: "Fifth Day of the Ten Days of Penitence", he: "ה' דעשי\"ת" },
      { en: "Yom Kippur Eve", he: "ערב יום כיפור" }
    ];
    function currentNusach() {
      var n = "";
      try { n = localStorage.getItem("moadim_nusach") || "mizrahi"; } catch (e) {}
      return NUSACH_MAP[n] || NUSACH_MAP.mizrahi;
    }
    // מציאת התאריך הלועזי של ר"ה הקרוב (א' תשרי) — סריקה קדימה
    function nextRoshHashana() {
      for (var i = 0; i <= 60; i++) {
        var d = new Date(Date.now() + i * 86400000);
        if (hebMonthName(d) === "תשרי" && hebDayNum(d) === 1) {
          d.setHours(0, 0, 0, 0);
          return d;
        }
      }
      return null;
    }
    // אינדקס ברירת המחדל של "יום הסליחות" לנוסח אשכנז/פולין
    function defaultDayIdx() {
      if (season.month === "תשרי") {
        var t = season.day;
        if (t === 3) return 8;         // צום גדליה
        if (t === 4) return 9;
        if (t === 5) return 10;
        if (t === 6) return 11;
        if (t === 7 || t === 8) return 12;
        if (t === 9) return 13;        // ערב יום כיפור
        return 8;
      }
      // אלול: ימי הסליחות של אשכנז מתחילים ביום ראשון שלפני ר"ה (לפחות 4 ימים)
      var rh = nextRoshHashana();
      if (!rh) return 0;
      var today = new Date(); today.setHours(0, 0, 0, 0);
      if (Math.round((rh - today) / 86400000) === 1) return 7; // ערב ר"ה
      var start = new Date(rh);
      var back = rh.getDay() === 0 ? 7 : rh.getDay(); // יום ראשון אחרון לפני ר"ה
      start.setDate(start.getDate() - back);
      if ((rh - start) / 86400000 < 4) start.setDate(start.getDate() - 7);
      var i = Math.round((today - start) / 86400000);
      if (i < 0) return 0;              // עוד לא התחילו — מציגים את יום ראשון
      return Math.max(0, Math.min(6, i));
    }

    /* ── טעינת טקסט מספריא עם מטמון מקומי ── */
    function fetchRef(ref, cb) {
      var ck = "lux_sel_cache_" + ref;
      var cached = jget(ck, null);
      if (cached && cached.length) { cb(cached); return; }
      // API v3 מחזיר את כל הפרקים של היום בבת אחת (הישן החזיר רק פרק ראשון)
      var url = "https://www.sefaria.org/api/v3/texts/" + encodeURIComponent(ref) + "?version=hebrew";
      luxSefJson(url)
        .then(function (data) {
          var flat = [];
          var src = data && data.versions && data.versions[0] ? data.versions[0].text : null;
          (function walk(x) {
            if (x == null) return;
            if (typeof x === "string") { if (x.trim()) flat.push(x); return; }
            if (Array.isArray(x)) x.forEach(walk);
          })(src);
          if (flat.length) { try { jset(ck, flat); } catch (e) {} cb(flat); }
          else cb(null);
        })
        .catch(function () { cb(null); });
    }

    function renderText(area, paras, retry) {
      if (!paras) {
        area.innerHTML = '<p style="text-align:center;color:#b45309;padding:2rem 1rem;">לא הצלחנו לטעון את הטקסט כעת.<br>בדקו את חיבור האינטרנט ונסו שוב.</p>' +
          (retry ? '<p style="text-align:center;"><button type="button" class="lux-sheet-primary lux-sel-retry">🔄 נסו שוב</button></p>' : "");
        // ניסיון חוזר (census א43)
        var rb = retry && area.querySelector(".lux-sel-retry");
        if (rb) rb.addEventListener("click", retry);
        return;
      }
      area.innerHTML = paras.map(function (p) {
        return '<p class="lux-sel-para">' + p + "</p>";
      }).join("") +
      // שורת סיום — אחרי סיום הקריאה (בלי קרדיט; הקרדיטים בדף הקרדיטים בלבד)
      '<div class="lux-sel-credit">✦<br>תזכו למצוות 🙏</div>';
      area.scrollTop = 0;
    }

    function openReader() {
      var old = document.getElementById("lux-selichot-reader");
      if (old) {
        // ghost-tap בנייד: נגיעה כפולה מיד אחרי הפתיחה נסגרה מיידית ונראתה כהבהוב
        if (Date.now() - (old.__luxOpenedAt || 0) < 600) return;
        luxModalClose("lux-selichot-reader");
        return;
      }
      var nus = currentNusach();
      var ov = document.createElement("div");
      ov.id = "lux-selichot-reader";
      ov.__luxOpenedAt = Date.now();
      var chipsHtml = "";
      if (nus.byDay) {
        chipsHtml = '<div class="lux-sel-chips">' + DAY_NODES.map(function (n, i) {
          return '<button type="button" data-i="' + i + '" class="lux-sel-chip">' + n.he + "</button>";
        }).join("") + "</div>";
      }
      ov.innerHTML =
        '<div class="lux-sel-head">' +
          '<div class="lux-sel-titles">' +
            '<h2>🕊️ סליחות</h2>' +
            '<p>נוסח ' + esc(nus.label) + "</p>" +
          "</div>" +
          '<button type="button" class="lux-sel-close" aria-label="סגור">✕</button>' +
        "</div>" +
        chipsHtml +
        '<div id="lux-sel-area" class="lux-sel-area holy-text-style"><p style="text-align:center;color:#94a3b8;padding:2rem;">טוען את הסליחות...</p></div>' +
        '<div class="lux-sel-foot">' +
          '<button type="button" id="lux-sel-fminus" class="lux-sel-fbtn" aria-label="הקטן כתב">−</button>' +
          '<button type="button" id="lux-sel-fplus" class="lux-sel-fbtn" aria-label="הגדל כתב">+</button>' +
          '<button type="button" class="rf-btn" onclick="if(window._openReaderFontPopup)window._openReaderFontPopup()" aria-label="בחירת פונט קריאה" title="בחירת פונט">א</button>' +
          '<span class="lux-sel-foot-sep"></span>' +
          '<button type="button" class="lux-sel-scroll-btn" onclick="window._toggleAutoScroll(\'#lux-sel-area\', this)" aria-label="התחל גלילה אוטומטית">▶</button>' +
          '<button type="button" class="auto-scroll-speed-btn lux-sel-speed" onclick="window._cycleAutoScrollSpeed(this)" aria-label="מהירות גלילה">1x</button>' +
        "</div>";
      document.body.appendChild(ov);
      luxModalOpen("lux-selichot-reader");

      var area = ov.querySelector(".lux-sel-area");
      // גודל גופן
      // גודל אחיד לכל האתר — אותו מפתח ואותו בסיס (25px ב-100%) כמו בכל הקוראים
      var fs = parseInt(jget("moadim_prayer_font_size", 100), 10) || 100; // jget — באחסון חסום getItem זורק והקורא נתקע על "טוען" (census א66)
      if (fs < 60 || fs > 200) fs = 100;
      function applyFs() { var _fsAnc = (applyFs._user && window._fontScrollAnchorCapture) ? window._fontScrollAnchorCapture(area) : null; area.style.setProperty("font-size", (fs / 100) * 25 + "px", "important"); if (_fsAnc && window._fontScrollAnchorRestore) window._fontScrollAnchorRestore(_fsAnc); try { localStorage.setItem("moadim_prayer_font_size", fs); } catch (_) {} if (window._btnToastVal && applyFs._user) window._btnToastVal("גודל כתב: " + fs + "%"); applyFs._user = false; }
      applyFs();
      ov.querySelector("#lux-sel-fplus").addEventListener("click", function () { fs = Math.min(200, luxFsNow(fs) + 10); applyFs._user = true; applyFs(); });
      ov.querySelector("#lux-sel-fminus").addEventListener("click", function () { fs = Math.max(60, luxFsNow(fs) - 10); applyFs._user = true; applyFs(); });
      ov.querySelector(".lux-sel-close").addEventListener("click", function () { luxModalClose("lux-selichot-reader"); });

      if (nus.byDay) {
        var chips = ov.querySelectorAll(".lux-sel-chip");
        var sel = defaultDayIdx();
        // אסימון בקשה — תשובה מאוחרת של יום קודם לא דורסת את היום שנבחר אחריו (census א43)
        var reqTok = 0;
        function pick(i) {
          chips.forEach(function (c, j) { c.classList.toggle("lux-sel-chip-on", j === i); });
          var chip = chips[i];
          if (chip && chip.scrollIntoView) { try { chip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } catch (e) {} }
          area.innerHTML = '<p style="text-align:center;color:#94a3b8;padding:2rem;">טוען את הסליחות...</p>';
          var tok = ++reqTok;
          fetchRef(nus.index + ", " + DAY_NODES[i].en, function (paras) {
            if (tok !== reqTok) return;
            renderText(area, paras, function () { pick(i); });
          });
        }
        chips.forEach(function (c) {
          c.addEventListener("click", function () { pick(parseInt(c.dataset.i, 10)); });
        });
        pick(sel);
      } else {
        (function load() {
          area.innerHTML = '<p style="text-align:center;color:#94a3b8;padding:2rem;">טוען את הסליחות...</p>';
          fetchRef(nus.index, function (paras) { renderText(area, paras, load); });
        })();
      }
    }
    window.luxOpenSelichot = openReader;
    if (!season.active) return;

    /* ── הכרטיס בדף הראשי — מוצג רק בעונת הסליחות ── */
    function injectCard() {
      if (document.getElementById("lux-selichot-card")) return;
      var main = document.getElementById("main-content");
      var nav = main ? main.querySelector("nav") : null;
      if (!main || !nav) return;
      var nus = currentNusach();
      var hebToday = "";
      try { hebToday = luxHebDateStr(); } catch (e) {}
      var dayStr = season.month === "אלול"
        ? "היום: " + (hebToday || season.day + " באלול")
        : "עשרת ימי תשובה" + (hebToday ? " · " + hebToday : "");
      var el = document.createElement("section");
      el.id = "lux-selichot-card";
      el.innerHTML =
        '<div class="lux-selc-glow" aria-hidden="true"></div>' +
        '<div class="lux-selc-icon" aria-hidden="true">🕊️</div>' +
        '<div class="lux-selc-txt">' +
          "<h3>ימי הסליחות והרחמים</h3>" +
          "<p>נוסח " + esc(nus.label) + " · מא' באלול עד ערב יום כיפור</p>" +
          '<p class="lux-selc-day">' + esc(dayStr) + "</p>" +
        "</div>" +
        '<button type="button" id="lux-selc-open">לאמירת הסליחות ←</button>';
      nav.insertAdjacentElement("beforebegin", el);
      el.querySelector("#lux-selc-open").addEventListener("click", openReader);
      // לחיצה על כל הכרטיס פותחת גם היא
      el.addEventListener("click", function (e) {
        if (e.target.id !== "lux-selc-open") openReader();
      });
    }
    injectCard();
    setTimeout(injectCard, 2500);
  });

  /* ═══════════════════════════════════════════════════════════════
     LUX 6 — עיצוב עונתי, מצב שבת, סטוריז, שעון הלכתי, שנה טובה,
     המרת תאריכים, מסלולי לימוד יומיים
     ═══════════════════════════════════════════════════════════════ */

  /* עזרים עבריים משותפים — הפורמטרים נשמרים (יצירת Intl.DateTimeFormat יקרה בסריקות ארוכות) */
  var _luxHebFmtM = null, _luxHebFmtD = null, _luxHebFmtY = null;
  function luxHebMonth(d) {
    try {
      if (!_luxHebFmtM) _luxHebFmtM = new Intl.DateTimeFormat("he-u-ca-hebrew", { month: "long" });
      return _luxHebFmtM.format(d).replace("מרחשוון", "חשוון").replace("סיון", "סיוון");
    } catch (e) { return ""; }
  }
  function luxHebDay(d) {
    try {
      if (!_luxHebFmtD) _luxHebFmtD = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric" });
      return parseInt(_luxHebFmtD.format(d), 10) || 0;
    } catch (e) { return 0; }
  }
  function luxHebYear(d) {
    try {
      if (!_luxHebFmtY) _luxHebFmtY = new Intl.DateTimeFormat("en-u-ca-hebrew", { year: "numeric" });
      return parseInt(_luxHebFmtY.format(d), 10) || 0;
    } catch (e) { return 0; }
  }

  /* ── 37. (הוסר) הסמלים העונתיים הצפים נמחקו לבקשת המשתמש ─────────── */

  /* ── 38. מצב שבת מלא — סצנת נרות חיה + הספירה לאחור נשארת ──────── */
  safe("shabbatScene", function () {
    function buildScene(isChag) {
      if (document.getElementById("lux-shabbat-scene")) return;
      var wrap = document.getElementById("shabbat-countdown-wrap");
      if (!wrap) return;
      try { if (sessionStorage.getItem("lux_sbs_dismiss")) return; } catch (e) {}
      var parsha = ((document.getElementById("stat-parasha") || {}).textContent || "").trim();
      var enter = ((document.getElementById("shabbat-enter") || {}).textContent || "").trim();
      var exit = ((document.getElementById("shabbat-exit") || {}).textContent || "").trim();
      var scene = document.createElement("div");
      scene.id = "lux-shabbat-scene";
      var candle =
        '<div class="lux-sbs-candle">' +
          '<div class="lux-sbs-glow"></div>' +
          '<div class="lux-sbs-flame"></div>' +
          '<div class="lux-sbs-wick"></div>' +
          '<div class="lux-sbs-body"></div>' +
        "</div>";
      scene.innerHTML =
        '<button type="button" class="lux-sbs-x" aria-label="הסתר">✕</button>' +
        '<div class="lux-sbs-dust" aria-hidden="true">' +
          Array.apply(null, Array(10)).map(function (_, i) {
            return '<i style="left:' + (5 + Math.random() * 90) + "%;animation-delay:" + (Math.random() * 5) + "s;animation-duration:" + (5 + Math.random() * 5) + 's;"></i>';
          }).join("") +
        "</div>" +
        '<div class="lux-sbs-candles">' + candle + candle + "</div>" +
        '<div class="lux-sbs-title">' + (isChag ? "חג שמח" : "שבת שלום") + "</div>" +
        (parsha && parsha !== "--" ? '<div class="lux-sbs-parsha">' + esc(parsha) + "</div>" : "") +
        ((enter && enter !== "--:--") ?
          '<div class="lux-sbs-times">🕯️ הדלקת נרות: <b>' + esc(enter) + "</b>" +
          ((exit && exit !== "--:--") ? ' · ✨ הבדלה: <b>' + esc(exit) + "</b>" : "") + "</div>" : "");
      wrap.insertAdjacentElement("beforebegin", scene);
      scene.querySelector(".lux-sbs-x").addEventListener("click", function () {
        try { sessionStorage.setItem("lux_sbs_dismiss", "1"); } catch (e) {}
        scene.remove();
        document.body.classList.remove("lux-shabbat-scene-on");
      });
      document.body.classList.add("lux-shabbat-scene-on");
    }
    function check() {
      var disp = document.getElementById("countdown-display");
      var type = document.getElementById("countdown-event-type");
      if (!disp || !type) return;
      var txt = (disp.textContent || "").trim();
      var mm = txt.match(/^(\d+):(\d{2}):(\d{2})$/);
      var typeTxt = type.textContent || "";
      var isEntry = /כניסת/.test(typeTxt);
      var isExit = /יציאת|צאת/.test(typeTxt);
      var mins = mm ? parseInt(mm[1], 10) * 60 + parseInt(mm[2], 10) : null;
      var isChag = /חג/.test(typeTxt);
      var d = new Date().getDay();
      var on = (isEntry && mins !== null && mins < 45) || (isExit && (d === 5 || d === 6));
      var scene = document.getElementById("lux-shabbat-scene");
      if (on && !scene) buildScene(isChag);
      else if (!on && scene) { scene.remove(); document.body.classList.remove("lux-shabbat-scene-on"); }
    }
    setInterval(check, 20000);
    setTimeout(check, 4500);
  });

  /* ── 39. סטוריז יומיים ─────────────────────────────────────────── */
  safe("stories", function () {
    // 10/2026: המתג "סטוריז אוטומטי בכניסה" והפתיחה האוטומטית הוסרו (בקשת המשתמש) — הסטוריז נפתח
    // רק מהכפתור בסרגל העליון; המפתח הישן נמחק
    try { localStorage.removeItem("lux_stories_auto"); } catch (e) {}
    var SEEN_KEY = "lux_stories_last";
    var TH_MONTHLY = {
      1: "א-ט", 2: "י-יז", 3: "יח-כב", 4: "כג-כח", 5: "כט-לד", 6: "לה-לח",
      7: "לט-מג", 8: "מד-מח", 9: "מט-נד", 10: "נה-נט", 11: "ס-סה", 12: "סו-סח",
      13: "סט-עא", 14: "עב-עו", 15: "עז-עח", 16: "עט-פב", 17: "פג-פז", 18: "פח-פט",
      19: "צ-צו", 20: "צז-קג", 21: "קד-קה", 22: "קו-קז", 23: "קח-קיב", 24: "קיג-קיח",
      25: 'קיט (עד צ"ו)', 26: 'קיט (מצ"ז)', 27: "קכ-קלד", 28: "קלה-קלט", 29: "קמ-קמד", 30: "קמה-קנ"
    };

    // יום השואה ויום הזיכרון (type "fast") — כמו _isMemorialDayEv ב-script.js
    function isMemorialEv(e) {
      return /Shoah|Zikaron|יום השואה|יום הזי?כרון/.test((e.titleStr || "") + " " + (e.name || ""));
    }
    function buildSlides() {
      var slides = [];
      var h = new Date().getHours();
      var greet = h >= 5 && h < 12 ? "בוקר טוב" : h >= 12 && h < 17 ? "צהריים טובים" : h >= 17 && h < 21 ? "ערב טוב" : "לילה טוב";
      var name = "";
      try { name = localStorage.getItem("lux_user_name") || ""; } catch (e) {}
      var heb = luxHebDateStr();
      var greg = new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" });
      slides.push({
        cls: "lux-st-cover",
        html: '<div class="lux-st-big">' + (h >= 21 || h < 5 ? "🌙" : "☀️") + "</div>" +
              '<h2>' + greet + (name ? ", " + esc(name) : "") + "</h2>" +
              (heb ? '<p class="lux-st-heb">' + esc(heb) + "</p>" : "") +
              '<p class="lux-st-sub">' + esc(greg) + "</p>"
      });
      // התאריך ההלכתי הנוכחי — אחרי צאת הכוכבים עוברים ליום הבא, בדיוק כמו
      // בשאר האתר (dateForHebcal). בלי זה הסטוריז הציגו חג/צום/ר"ח לא נכונים
      // בלילה. הערה: toISOString הישן היה גם UTC — הזיז את התאריך בשעות הלילה.
      var effDate = (function () {
        var d = new Date();
        try {
          var z = window._lastZData;
          var tzeit = z && z.times && z.times.tzeit7083deg ? new Date(z.times.tzeit7083deg).getTime() : null;
          if (tzeit !== null) {
            if (Date.now() > tzeit) d = new Date(Date.now() + 86400000);
          } else if (d.getHours() >= 20) {
            d = new Date(Date.now() + 86400000);
          }
        } catch (e) {}
        return d;
      })();
      var todayIso = effDate.getFullYear() + "-" +
        String(effDate.getMonth() + 1).padStart(2, "0") + "-" +
        String(effDate.getDate()).padStart(2, "0");
      var day = effDate.getDay();
      var wallDay = new Date().getDay();
      var hd0 = luxHebDay(effDate);
      var todayEvents = (getCachedEvents() || []).filter(function (e) { return e.date === todayIso; });
      // חג או צום היום
      todayEvents.forEach(function (e) {
        if (e.type === "major") {
          slides.push({
            cls: "lux-st-holiday",
            html: '<div class="lux-st-big">' + (e.icon || "✨") + "</div><h2>" + esc(e.name) + "</h2>" +
                  '<p class="lux-st-line">היום! חג שמח ומבורך 🎉</p>'
          });
        } else if (e.type === "fast" && isMemorialEv(e)) {
          // יום השואה ויום הזיכרון מסווגים "fast" אבל אינם צום
          slides.push({
            cls: "lux-st-selichot",
            html: '<div class="lux-st-big">' + (e.icon || "🕯️") + "</div><h2>" + esc(e.name) + "</h2>" +
                  '<p class="lux-st-line">יהי זכרם ברוך 🕯️</p>'
          });
        } else if (e.type === "fast") {
          slides.push({
            cls: "lux-st-selichot",
            html: '<div class="lux-st-big">⚖️</div><h2>' + esc(e.name) + "</h2>" +
                  '<p class="lux-st-line">היום יום צום —<br>שיהיה צום קל ומועיל 🙏</p>'
          });
        }
      });
      // ראש חודש
      if (hd0 === 1 || hd0 === 30) {
        var rcMonth = luxHebMonth(hd0 === 30 ? new Date(effDate.getTime() + 86400000) : effDate);
        slides.push({
          cls: "lux-st-zman",
          html: '<div class="lux-st-big">🌒</div><h2>ראש חודש ' + esc(rcMonth) + "</h2>" +
                '<p class="lux-st-line">חודש טוב ומבורך!<br>זוכרים לומר <b>יעלה ויבוא</b> בתפילה</p>'
        });
      }
      // ערב שבת / ערב חג — כניסה; שבת/חג — יציאה
      var enter = ((document.getElementById("shabbat-enter") || {}).textContent || "").trim();
      var exit = ((document.getElementById("shabbat-exit") || {}).textContent || "").trim();
      var parsha0 = ((document.getElementById("stat-parasha") || {}).textContent || "").trim();
      if (wallDay === 5 && day === 6) {
        // ליל שבת (שישי אחרי צאת הכוכבים) — שבת כבר נכנסה
        slides.push({
          cls: "lux-st-cover",
          html: '<div class="lux-st-big">🕯️</div><h2>שבת שלום</h2>' +
                (parsha0 && parsha0 !== "--" ? '<p class="lux-st-line">פרשת השבוע: <b>' + esc(parsha0) + "</b></p>" : "") +
                (exit && exit !== "--:--" ? '<p class="lux-st-sub">צאת השבת מחר: ' + esc(exit) + "</p>" : "") +
                '<p class="lux-st-sub">שבת שלום ומבורך! ✨</p>'
        });
      } else if (wallDay === 5 && enter && enter !== "--:--") {
        slides.push({
          cls: "lux-st-cover",
          html: '<div class="lux-st-big">🕯️</div><h2>שבת מתקרבת</h2>' +
                '<p class="lux-st-line">הדלקת נרות: <b>' + esc(enter) + "</b></p>" +
                (parsha0 && parsha0 !== "--" ? '<p class="lux-st-sub">פרשת השבוע: ' + esc(parsha0) + "</p>" : "") +
                '<p class="lux-st-sub">שבת שלום ומבורך! ✨</p>'
        });
      } else if (wallDay === 6 && day === 6 && exit && exit !== "--:--") {
        // יום שבת (לפני צאת הכוכבים)
        slides.push({
          cls: "lux-st-cover",
          html: '<div class="lux-st-big">✨</div><h2>מוצאי שבת הערב</h2>' +
                '<p class="lux-st-line">צאת השבת: <b>' + esc(exit) + "</b></p>" +
                '<p class="lux-st-sub">שבוע טוב ומבורך!</p>'
        });
      } else if (wallDay === 6 && day === 0) {
        // מוצאי שבת (אחרי צאת הכוכבים)
        slides.push({
          cls: "lux-st-cover",
          html: '<div class="lux-st-big">✨</div><h2>שבוע טוב!</h2>' +
                '<p class="lux-st-line">שבוע טוב ומבורך 🕊️</p>' +
                '<p class="lux-st-sub">לא לשכוח הבדלה 🍷</p>'
        });
      }
      // ערב חג (הדלקת נרות של חג מחושבת ע"י האתר)
      if (window.HOLIDAY_CANDLES_STR && window.HOLIDAY_NAME_HE && wallDay !== 5 && wallDay !== 6) {
        var hcd = window.HOLIDAY_CANDLES_TIME ? new Date(window.HOLIDAY_CANDLES_TIME) : null;
        if (hcd && (hcd - new Date()) > 0 && (hcd - new Date()) < 36 * 3600000) {
          slides.push({
            cls: "lux-st-holiday",
            html: '<div class="lux-st-big">🕯️</div><h2>' + esc(window.HOLIDAY_NAME_HE) + " בפתח</h2>" +
                  '<p class="lux-st-line">הדלקת נרות: <b>' + esc(window.HOLIDAY_CANDLES_STR) + "</b></p>" +
                  (window.HOLIDAY_HAVDALAH_STR ? '<p class="lux-st-sub">צאת החג: ' + esc(window.HOLIDAY_HAVDALAH_STR) + "</p>" : "") +
                  '<p class="lux-st-sub">חג שמח! 🎉</p>'
          });
        }
      }
      // ספירת העומר — CURRENT_OMER_DAY הוא let גלובלי ב-script.js ולא נמצא על window, ולכן
      // window.CURRENT_OMER_DAY היה תמיד undefined והשקופית לא נבנתה אף פעם (בודק jc-screens, 30/10/2026)
      var omerDay = typeof CURRENT_OMER_DAY !== "undefined" ? CURRENT_OMER_DAY : window.CURRENT_OMER_DAY;
      if (omerDay && omerDay > 0 && omerDay <= 49) {
        slides.push({
          cls: "lux-st-zman",
          html: '<div class="lux-st-big">🌾</div><h2>ספירת העומר</h2>' +
                '<p class="lux-st-line">היום <b class="lux-st-range">' + (omerDay === 1 ? "יום אחד" : omerDay + "</b> ימים") + (omerDay === 1 ? "</b>" : "") + ' לעומר</p>' + // census א30
                '<p class="lux-st-sub">לא לשכוח לספור הערב! 🌙</p>'
        });
      }
      // זמנים
      var z = window._lastZData;
      if (z && z.times) {
        var nz = document.getElementById("lux-next-zman");
        var nextTxt = nz ? nz.textContent.replace(/^⏳\s*/, "") : "";
        var chips = [
          // סוף זמן ק"ש לפי השיטה שבהגדרות (ברירת המחדל מג"א) — עד 10/2026 תמיד הגר"א (census א31)
          { k: "sunrise", l: "הנץ" }, { k: (isGraMethod() || !z.times.sofZmanShmaMGA) ? "sofZmanShma" : "sofZmanShmaMGA", l: 'סו"ז ק"ש' },
          { k: "chatzot", l: "חצות" }, { k: "sunset", l: "שקיעה" }, { k: "tzeit7083deg", l: "צאת" }
        ].filter(function (c) { return z.times[c.k]; }).map(function (c) {
          return '<span class="lux-st-chip">' + c.l + " · <b>" + fmtTime(z.times[c.k]) + "</b></span>";
        }).join("");
        slides.push({
          cls: "lux-st-zman",
          html: '<div class="lux-st-big">🕰️</div><h2>זמני היום</h2>' +
                (nextTxt ? '<p class="lux-st-next">⏳ ' + esc(nextTxt) + "</p>" : "") +
                '<div class="lux-st-chips">' + chips + "</div>"
        });
      }
      // פרשה ודף יומי — עם כפתורים ישירים ללימוד
      // בלי ערכי הטעינה ("פרשת...", "מחשב...", "--") — לא נתון אמיתי (census א46)
      var _real = function (s) { return s && !/^(פרשת\.\.\.|מחשב\.\.\.|--|--:--)$/.test(s) && !/\.\.\.$/.test(s) ? s : ""; };
      var parsha = _real(((document.getElementById("stat-parasha") || {}).textContent || "").trim());
      var daf = _real(((document.getElementById("daf-yomi-text") || {}).textContent || "").trim());
      if (parsha || daf) {
        slides.push({
          cls: "lux-st-torah",
          html: '<div class="lux-st-big">📖</div><h2>הלימוד היומי</h2>' +
                (parsha ? '<p class="lux-st-line">פרשת השבוע: <b>' + esc(parsha) + "</b></p>" : "") +
                (daf ? '<p class="lux-st-line">דף יומי: <b>' + esc(daf) + "</b></p>" : ""),
          ctas: [
            { label: "📖 לדף היומי של היום", run: function () {
                var el = document.getElementById("daf-yomi-link");
                if (el) el.click();
              } },
            { label: "📜 שניים מקרא ואחד תרגום", run: function () {
                var el = document.getElementById("shnayim-mikra-link");
                if (el) el.click();
              } },
            { label: "📚 חוק לישראל היומי", run: function () {
                if (typeof window.openChokLeIsraelModal === "function") window.openChokLeIsraelModal();
              } }
          ]
        });
      }
      // תהילים יומי
      var hd = luxHebDay(new Date()) || 1;
      var range = TH_MONTHLY[Math.min(hd, 30)] || "";
      // חודש חסר (כ"ט ימים): ביום כ"ט קוראים גם את של יום ל' — עד סוף הספר
      if (hd === 29) {
        var tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        if (luxHebDay(tomorrow) === 1) range = "קמ-קנ";
      }
      var read = jget("lux_tehillim_read", []).length;
      slides.push({
        cls: "lux-st-tehillim",
        html: '<div class="lux-st-big">📖</div><h2>תהילים היומי</h2>' +
              '<p class="lux-st-line">החלוקה החודשית להיום:<br><b class="lux-st-range">פרקים ' + esc(range) + "</b></p>" +
              (read ? '<p class="lux-st-sub">סימנת עד כה ' + read + " פרקים מתוך 150 🌟</p>" : ""),
        cta: { label: "לקריאת התהילים ←", run: function () { if (typeof window.openTehillimPage === "function") window.openTehillimPage(); } }
      });
      // פנינה יומית
      var pearl = document.getElementById("lux-pearl");
      if (pearl) {
        var pt = pearl.querySelector(".lux-pearl-text"), ps = pearl.querySelector(".lux-pearl-src");
        slides.push({
          cls: "lux-st-pearl",
          html: '<div class="lux-st-big">💎</div><h2>פנינה יומית</h2>' +
                '<p class="lux-st-quote">' + (pt ? pt.innerHTML : "") + "</p>" +
                '<p class="lux-st-src">' + (ps ? ps.textContent : "") + "</p>"
        });
      }
      // סליחות בעונה — לפי היום העברי האפקטיבי (מתחלף בצאת) כמו שאר השקופיות: אחרי צאת ט' בתשרי כבר לא
      // (census א33). התהילים נשארים לפי היום האזרחי — כמו בדף התהילים (_TEHILLIM_DAY_RANGE)
      var hm = luxHebMonth(effDate), hdEff = luxHebDay(effDate) || hd;
      if (hm === "אלול" || (hm === "תשרי" && hdEff <= 9)) {
        slides.push({
          cls: "lux-st-selichot",
          html: '<div class="lux-st-big">🕊️</div><h2>ימי הסליחות</h2>' +
                '<p class="lux-st-line">אנחנו בימי הרחמים והסליחות —<br>זמן מיוחד של קרבה ותשובה</p>',
          cta: { label: "לאמירת הסליחות ←", run: function () { if (window.luxOpenSelichot) window.luxOpenSelichot(); } }
        });
      }
      // החג הקרוב
      var evs = (getCachedEvents() || []).filter(function (e) {
        if (e.type !== "major" && e.type !== "fast") return false;
        // לפי ימים קלנדריים: החג של היום נשאר "היום" כל היום — עד 10/2026 הוא נעלם ב-12:00 (census א32)
        var _t0 = new Date(); _t0.setHours(0, 0, 0, 0);
        var diff = Math.round((luxParseDate(e.date) - _t0) / 86400000);
        return diff >= 0 && diff < 90;
      });
      if (evs.length) {
        var ev = evs[0];
        var _t1 = new Date(); _t1.setHours(0, 0, 0, 0);
        var days = Math.max(0, Math.round((luxParseDate(ev.date) - _t1) / 86400000));
        slides.push({
          cls: "lux-st-holiday",
          html: '<div class="lux-st-big">' + (ev.icon || "✨") + "</div><h2>" + esc(ev.name) + "</h2>" +
                // צום (גם יום כיפור) ויום זיכרון — "היום" בלי 🎉
                '<p class="lux-st-line">' + (days === 0 ? (ev.type === "fast" ? "היום" : "היום! 🎉") : days === 1 ? "<b>מחר</b>" : "בעוד <b>" + days + "</b> ימים") + "</p>" + // census א30
                '<p class="lux-st-sub">' + luxParseDate(ev.date).toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" }) + "</p>"
        });
      }
      return slides;
    }

    var stIdx = 0, stTimer = null, stPaused = false;
    var DUR = 6000;

    function closeStories() {
      clearTimeout(stTimer);
      stTimer = null;
      var ov = document.getElementById("lux-stories");
      if (ov) ov.remove();
    }
    function openStories() {
      closeStories();
      try { localStorage.setItem(SEEN_KEY, luxTodayIso()); } catch (e) {}
      var slides = buildSlides();
      if (!slides.length) return;
      stIdx = 0;
      var ov = document.createElement("div");
      ov.id = "lux-stories";
      ov.innerHTML =
        '<div class="lux-st-bars">' + slides.map(function () {
          return '<span class="lux-st-bar"><i></i></span>';
        }).join("") + "</div>" +
        '<button type="button" class="lux-st-x" aria-label="סגור">✕</button>' +
        '<div class="lux-st-slide"></div>' +
        '<div class="lux-st-tap lux-st-tap-next" aria-hidden="true"></div>' +
        '<div class="lux-st-tap lux-st-tap-prev" aria-hidden="true"></div>';
      document.body.appendChild(ov);
      luxModalOpen("lux-stories");

      ov.querySelector(".lux-st-x").addEventListener("click", function () { luxModalClose("lux-stories"); clearTimeout(stTimer); });

      function paint() {
        var s = slides[stIdx];
        var slideEl = ov.querySelector(".lux-st-slide");
        slideEl.className = "lux-st-slide " + s.cls;
        var ctas = s.ctas || (s.cta ? [s.cta] : []);
        slideEl.innerHTML = s.html +
          (ctas.length
            ? '<div class="lux-st-ctas">' + ctas.map(function (c, ci) {
                return '<button type="button" class="lux-st-cta" data-ci="' + ci + '">' + c.label + "</button>";
              }).join("") + "</div>"
            : "");
        slideEl.querySelectorAll(".lux-st-cta").forEach(function (btn) {
          btn.addEventListener("click", function (e) {
            e.stopPropagation();
            var c = ctas[parseInt(btn.dataset.ci, 10)];
            if (!c) return;
            luxModalClose("lux-stories");
            clearTimeout(stTimer);
            setTimeout(c.run, 200);
          });
        });
        // פסי התקדמות
        ov.querySelectorAll(".lux-st-bar").forEach(function (b, i) {
          b.className = "lux-st-bar" + (i < stIdx ? " lux-st-done" : i === stIdx ? " lux-st-active" : "");
          var fill = b.firstChild;
          fill.style.animation = "none";
          void fill.offsetWidth;
          if (i === stIdx) fill.style.animation = "lux-st-fill " + (DUR / 1000) + "s linear forwards";
        });
        clearTimeout(stTimer);
        stLeft = DUR;
        stStart = Date.now();
        stTimer = setTimeout(next, DUR);
      }
      // הזמן שנשאר לשקופית, וחסימת ה-click שאחרי החזקה (census א42)
      var stLeft = DUR, stStart = 0, heldUntil = 0;
      function next() {
        if (stIdx >= slides.length - 1) { luxModalClose("lux-stories"); clearTimeout(stTimer); return; }
        stIdx++;
        paint();
      }
      function prev() {
        if (stIdx > 0) stIdx--;
        paint();
      }
      // אזורי מגע: שמאל = הבא (כיוון קריאה עברי), ימין = הקודם
      // ה-click שהדפדפן שולח אחרי שחרור ההחזקה לא מעביר שקופית
      ov.querySelector(".lux-st-tap-next").addEventListener("click", function () { if (Date.now() < heldUntil) return; next(); });
      ov.querySelector(".lux-st-tap-prev").addEventListener("click", function () { if (Date.now() < heldUntil) return; prev(); });
      // החזקה משהה את ההתקדמות
      var holdT = null;
      ov.addEventListener("touchstart", function () {
        holdT = setTimeout(function () {
          stPaused = true;
          clearTimeout(stTimer);
          stLeft = Math.max(0, stLeft - (Date.now() - stStart));
          ov.querySelectorAll(".lux-st-bar i").forEach(function (f) { f.style.animationPlayState = "paused"; });
        }, 220);
      }, { passive: true });
      function resume() {
        clearTimeout(holdT);
        if (stPaused) {
          stPaused = false;
          heldUntil = Date.now() + 500;
          // ממשיכים מהנקודה שבה עצרו (עד 10/2026 השקופית התחילה מההתחלה)
          ov.querySelectorAll(".lux-st-bar i").forEach(function (f) { f.style.animationPlayState = "running"; });
          stStart = Date.now();
          clearTimeout(stTimer);
          stTimer = setTimeout(next, stLeft);
        }
      }
      ov.addEventListener("touchend", resume, { passive: true });
      ov.addEventListener("touchcancel", resume, { passive: true });
      // החלקה למטה סוגרת
      var sy = null;
      ov.addEventListener("touchstart", function (e) { sy = e.touches[0].clientY; }, { passive: true });
      ov.addEventListener("touchend", function (e) {
        if (sy !== null && e.changedTouches[0].clientY - sy > 90) { luxModalClose("lux-stories"); clearTimeout(stTimer); }
        sy = null;
      }, { passive: true });
      paint();
    }
    window.luxOpenStories = openStories;

    // כפתור בסרגל העליון — ליד השיתוף והמצפן (מובייל + מחשב)
    function injectRing() {
      if (document.getElementById("lux-story-ring")) return;
      var shareBtn = document.querySelector('button[onclick="shareApp()"]');
      var b = document.createElement("button");
      b.type = "button";
      b.id = "lux-story-ring";
      b.title = "הסטוריז היומי";
      b.setAttribute("aria-label", "הסטוריז היומי");
      b.innerHTML = '<span class="lux-sr-ring"><span class="lux-sr-inner">✨</span></span>';
      b.addEventListener("click", openStories);
      if (shareBtn && shareBtn.parentElement) {
        shareBtn.insertAdjacentElement("afterend", b);
      } else {
        var greet = document.getElementById("lux-greeting");
        if (greet) greet.insertAdjacentElement("beforebegin", b);
      }
    }
    injectRing();
    setTimeout(injectRing, 2500);
  });

  /* ── 40. שעון הלכתי — שעון רגיל עם זמני ההלכה בשעתם ─────────────── */
  // 10/2026 (בקשת המשתמש): פני השעון הם שעון קיר רגיל של 12 שעות — המחוגים בשעה האמיתית,
  // ועליו מסומנים זמני ההלכה של 12 השעות הקרובות בשעה שלהם (בלי חפיפות של יום/לילה).
  // "הזמן הבא" מחושב מטבלת הזמנים עצמה (פלג המנחה — הגר"א, ק"ש/תפילה — לפי השיטה שבהגדרות).
  // ההסבר על שעה זמנית נשאר בתחתית, כמידע בלבד.
  safe("halachicClock", function () {
    var tickT = null;
    var H12 = 12 * 3600000;
    function calc() {
      // שעה זמנית כדעת הבן איש חי (מעמוד השחר עד צאת הכוכבים) — למידע ולצבעי יום/לילה בלבד
      var z = window._lastZData;
      if (!z || !z.times || !z.times.sunrise || !z.times.sunset) return null;
      var now = Date.now();
      var dayStart = new Date(z.times.alotHaShachar || z.times.sunrise).getTime();
      var dayEnd = new Date(z.times.tzeit7083deg || z.times.sunset).getTime();
      var isDay = now >= dayStart && now < dayEnd;
      var start, end;
      if (isDay) { start = dayStart; end = dayEnd; }
      else if (now >= dayEnd) { start = dayEnd; end = dayStart + 86400000; }
      else { start = dayEnd - 86400000; end = dayStart; }
      var hourMs = (end - start) / 12;
      var pos = (now - start) / hourMs;
      return { isDay: isDay, hourMs: hourMs, pos: pos, start: start, end: end, now: now };
    }
    function methodKey() {
      try { if (typeof getZmanimMethodKey === "function") return getZmanimMethodKey(); } catch (e) {}
      return "MGA";
    }
    // [מפתח, תווית קצרה לשעון, תווית מלאה לטבלה, אמוג'י]
    function zmanList() {
      var mga = methodKey() !== "GRA";
      return [
        ["alotHaShachar", "עלות השחר", "עלות השחר", "🌌"],
        ["misheyakir", "משיכיר", "משיכיר (טלית ותפילין)", "🌄"],
        ["sunrise", "הנץ החמה", "הנץ החמה", "🌅"],
        [mga ? "sofZmanShmaMGA" : "sofZmanShma", 'סו"ז ק"ש', 'סוף זמן ק"ש — ' + (mga ? 'מג"א' : 'גר"א'), "📖"],
        [mga ? "sofZmanTfillaMGA" : "sofZmanTfilla", 'סו"ז תפילה', "סוף זמן תפילה — " + (mga ? 'מג"א' : 'גר"א'), "🙏"],
        ["chatzot", "חצות", "חצות היום", "☀️"],
        ["minchaGedola", "מנחה גדולה", "מנחה גדולה", "🕓"],
        ["minchaKetana", "מנחה קטנה", "מנחה קטנה", "🕔"],
        ["plagHaMincha", "פלג המנחה", "פלג המנחה", "🌇"],
        ["sunset", "שקיעה", "שקיעה", "🌆"],
        ["tzeit7083deg", "צאת הכוכבים", "צאת הכוכבים", "✨"],
        ["chatzotNight", "חצות הלילה", "חצות הלילה", "🌃"]
      ];
    }
    // זמני ההלכה ב-12 השעות הקרובות — מהיום וממחר, ממוינים לפי השעה
    function upcomingMarks(now) {
      var z = window._lastZData, out = [], seen = {};
      var days = [z, z && z._nextDay];
      zmanList().forEach(function (it) {
        days.forEach(function (d) {
          var iso = d && d.times && d.times[it[0]];
          if (!iso) return;
          var t = new Date(iso).getTime();
          if (!(t > now && t <= now + H12)) return;
          var id = it[0] + "|" + Math.round(t / 60000);
          if (seen[id]) return;
          seen[id] = 1;
          out.push({ k: it[0], l: it[1], full: it[2], e: it[3], t: t });
        });
      });
      out.sort(function (a, b) { return a.t - b.t; });
      return out;
    }
    function hm(t) {
      var d = new Date(t);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }
    function leftStr(ms) {
      var m = Math.max(0, Math.round(ms / 60000));
      return m >= 60 ? Math.floor(m / 60) + " שע' ו-" + (m % 60) + " דק'" : m + " דק'";
    }
    // זווית על פני שעון 12 שעות (12 למעלה, עם כיוון השעון)
    function clockAng(t) {
      var d = new Date(t);
      var h = (d.getHours() % 12) + d.getMinutes() / 60 + d.getSeconds() / 3600;
      return (h / 12) * 2 * Math.PI - Math.PI / 2;
    }
    function schedHtml() {
      var z = window._lastZData;
      if (!z || !z.times) return "";
      var now = Date.now();
      var rows = [], nextKey = null, nextDiff = Infinity;
      zmanList().forEach(function (it) {
        var iso = z.times[it[0]];
        if (!iso) return;
        var t = new Date(iso).getTime();
        var diff = t - now;
        if (diff > 0 && diff < nextDiff) { nextDiff = diff; nextKey = it[0]; }
        rows.push({ k: it[0], l: it[2], e: it[3], t: t });
      });
      if (!rows.length) return "";
      return '<div class="lux-hc-sched">' +
        '<h4 class="lux-hc-sched-title">📋 כל זמני היום</h4>' +
        '<div class="lux-hc-grid">' +
        rows.map(function (r) {
          var past = r.t <= now;
          var isNext = r.k === nextKey;
          var chip = isNext ? '<span class="lux-hc-zin">בעוד ' + leftStr(r.t - now) + "</span>" : "";
          return '<div class="lux-hc-zrow' + (past ? " lux-hc-zpast" : "") + (isNext ? " lux-hc-znext" : "") + '">' +
            '<span class="lux-hc-zname"><span class="lux-hc-zemo">' + r.e + "</span> " + r.l + "</span>" +
            chip +
            '<span class="lux-hc-ztime">' + (past ? "✓ " : "") + hm(r.t) + "</span>" +
          "</div>";
        }).join("") +
        "</div></div>";
    }
    // ── בנייה סטטית של פני השעון — נבנית מחדש רק כשרשימת הזמנים הקרובים משתנה ──
    // (בנייה מחדש כל שנייה מאתחלת את אנימציות ה-SVG וגורמת לריצוד בנייד)
    var faceSig = null, infoSig = null;
    // טלפון/טאבלט (09/2026, סבב 6): בלי אנימציות SMIL — הן מציירות מחדש את השעון בכל פריים
    // (נמדד: ~64 ציורים בשנייה כל עוד החלון פתוח). הטבעת המסתובבת — סטטית בנייד (style.css)
    var HC_LITE = false;
    try { HC_LITE = window.matchMedia("(max-width: 768px), (pointer: coarse)").matches; } catch (e) {}
    var NIGHT_STARS = null;
    function buildFace(svg, c, marks) {
      var CX = 170, CY = 170, TWO = 2 * Math.PI;
      var isDay = c.isDay;
      var parts = [];
      parts.push('<defs>' +
        '<radialGradient id="lux-hcf">' +
          (isDay
            ? '<stop offset="0" stop-color="#fff8e6"/><stop offset="0.7" stop-color="#f7e9c4"/><stop offset="1" stop-color="#e7d093"/>'
            : '<stop offset="0" stop-color="#1a2a4f"/><stop offset="0.7" stop-color="#0c1530"/><stop offset="1" stop-color="#060c1d"/>') +
        "</radialGradient>" +
        '<linearGradient id="lux-hch" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f2d98a"/><stop offset="1" stop-color="#c9993a"/>' +
        "</linearGradient>" +
        '<filter id="lux-hcg" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      "</defs>");
      parts.push('<g class="lux-hc-spin" style="transform-origin:170px 170px;"><circle cx="170" cy="170" r="160" fill="none" stroke="rgba(224,183,79,0.4)" stroke-width="1.6" stroke-dasharray="3 8"/></g>');
      parts.push('<circle cx="170" cy="170" r="148" fill="url(#lux-hcf)" stroke="#c9993a" stroke-width="3.5"/>');
      if (!isDay) {
        if (!NIGHT_STARS) {
          NIGHT_STARS = [];
          for (var st = 0; st < 24; st++) {
            var a0 = Math.random() * TWO, rr = 34 + Math.random() * 96;
            NIGHT_STARS.push([
              170 + rr * Math.cos(a0), 170 + rr * Math.sin(a0),
              (0.5 + Math.random() * 1.3).toFixed(1), (1.8 + Math.random() * 3).toFixed(1)
            ]);
          }
        }
        NIGHT_STARS.forEach(function (s, si) {
          var at = '<circle cx="' + s[0].toFixed(1) + '" cy="' + s[1].toFixed(1) + '" r="' + s[2] + '" fill="#dbe7ff"';
          parts.push(HC_LITE
            ? at + ' opacity="' + (0.3 + ((si * 37) % 50) / 100).toFixed(2) + '"/>'
            : at + '><animate attributeName="opacity" values="0.12;0.9;0.12" dur="' + s[3] + 's" repeatCount="indefinite"/></circle>');
        });
      }
      // קשת מהשעה הנוכחית עד הזמן הבא — מתעדכנת כל שנייה ב-updateDynamic
      var CIRC = TWO * 140;
      parts.push('<circle cx="170" cy="170" r="140" fill="none" stroke="rgba(224,183,79,0.16)" stroke-width="7"/>');
      parts.push('<circle id="lux-hcd-arc" cx="170" cy="170" r="140" fill="none" stroke="url(#lux-hch)" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.01 ' + CIRC.toFixed(1) + '" transform="rotate(-90 170 170)" filter="url(#lux-hcg)"/>');
      // ספרות ושנתות של שעון רגיל
      for (var h = 1; h <= 12; h++) {
        var ang = (h / 12) * TWO - Math.PI / 2;
        var tx = CX + 112 * Math.cos(ang), ty = CY + 112 * Math.sin(ang);
        parts.push('<text x="' + tx.toFixed(1) + '" y="' + (ty + 5.5).toFixed(1) + '" text-anchor="middle" class="lux-hc-num' + (isDay ? "" : " lux-hc-num-n") + '">' + h + "</text>");
        parts.push('<line x1="' + (CX + 125 * Math.cos(ang)).toFixed(1) + '" y1="' + (CY + 125 * Math.sin(ang)).toFixed(1) + '" x2="' + (CX + 133 * Math.cos(ang)).toFixed(1) + '" y2="' + (CY + 133 * Math.sin(ang)).toFixed(1) + '" class="lux-hc-tick"/>');
      }
      for (var q = 0; q < 60; q++) {
        if (q % 5 === 0) continue;
        var qa = (q / 60) * TWO - Math.PI / 2;
        parts.push('<line x1="' + (CX + 129 * Math.cos(qa)).toFixed(1) + '" y1="' + (CY + 129 * Math.sin(qa)).toFixed(1) + '" x2="' + (CX + 133 * Math.cos(qa)).toFixed(1) + '" y2="' + (CY + 133 * Math.sin(qa)).toFixed(1) + '" class="lux-hc-tick" style="opacity:0.4;stroke-width:1;"/>');
      }
      // זמני ההלכה בשעתם — תוויות קרובות משובצות לסירוגין בשני רדיוסים, עם קו מוביל
      var CLOSE = (TWO / 12) * 1.1; // זמנים בהפרש של פחות מ~שעה — מדורגים
      var LBL_R = [74, 54];
      var nowAng = clockAng(c.now);
      var placed = [], lastAng = null, lastLvl = 0;
      marks.forEach(function (mk) {
        // זווית מונוטונית מהשעה הנוכחית (עד סיבוב אחד), לבדיקת קרבה בין תוויות
        var ang3 = nowAng + ((mk.t - c.now) / H12) * TWO;
        var lvl = 0;
        if (lastAng !== null && ang3 - lastAng < CLOSE) lvl = lastLvl === 0 ? 1 : 0;
        placed.push({ mk: mk, ang: ang3, lvl: lvl });
        lastAng = ang3; lastLvl = lvl;
      });
      placed.forEach(function (pm) {
        var mk = pm.mk, ang3 = pm.ang;
        var mx = CX + 93 * Math.cos(ang3), my = CY + 93 * Math.sin(ang3);
        parts.push('<circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="3.6" class="lux-hc-mark" filter="url(#lux-hcg)"/>');
        var lr = LBL_R[pm.lvl];
        if (pm.lvl === 1) {
          parts.push('<line x1="' + (CX + 88 * Math.cos(ang3)).toFixed(1) + '" y1="' + (CY + 88 * Math.sin(ang3)).toFixed(1) + '" x2="' + (CX + (lr + 8) * Math.cos(ang3)).toFixed(1) + '" y2="' + (CY + (lr + 8) * Math.sin(ang3)).toFixed(1) + '" class="lux-hc-leader"/>');
        }
        var lx = CX + lr * Math.cos(ang3), ly = CY + lr * Math.sin(ang3);
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + (ly - 1).toFixed(1) + '" text-anchor="middle" class="lux-hc-mklbl' + (isDay ? "" : " lux-hc-mklbl-n") + '">' + mk.l + "</text>");
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + (ly + 8.5).toFixed(1) + '" text-anchor="middle" class="lux-hc-mklbl lux-hc-mktime' + (isDay ? "" : " lux-hc-mklbl-n") + '">' + hm(mk.t) + "</text>");
      });
      // מחוגי הדקות והשעות (המיקום מתעדכן כל שנייה ב-updateDynamic)
      parts.push('<line id="lux-hcd-min" x1="170" y1="170" x2="170" y2="66" class="lux-hc-hand lux-hc-hand-min"/>');
      parts.push('<line id="lux-hcd-hand" x1="170" y1="170" x2="170" y2="104" class="lux-hc-hand" filter="url(#lux-hcg)"/>');
      // מרכז: שעון דיגיטלי חי
      parts.push('<circle cx="170" cy="170" r="37" fill="' + (isDay ? "rgba(255,252,240,0.92)" : "rgba(6,12,29,0.88)") + '" stroke="rgba(201,153,58,0.7)" stroke-width="1.6"/>');
      parts.push('<text id="lux-hcd-dig" x="170" y="166" text-anchor="middle" class="lux-hc-dig' + (isDay ? "" : " lux-hc-dig-n") + '"></text>');
      parts.push('<text id="lux-hcd-hour" x="170" y="185" text-anchor="middle" font-size="13">' + (isDay ? "☀️" : "🌙") + "</text>");
      svg.innerHTML = parts.join("");
    }
    // ── עדכון דינמי כל שנייה — נגיעה נקודתית במאפיינים, בלי לבנות DOM ──
    function updateDynamic(ov, c, marks) {
      var CX = 170, CY = 170, TWO = 2 * Math.PI;
      var CIRC = TWO * 140;
      var now = new Date();
      var nowAng = clockAng(now.getTime());
      var arc = ov.querySelector("#lux-hcd-arc");
      if (arc) {
        var next = marks[0];
        var frac = next ? Math.max(0, Math.min(1, (next.t - now.getTime()) / H12)) : 0;
        arc.setAttribute("stroke-dasharray", (frac > 0.003 ? (CIRC * frac).toFixed(1) : "0.01") + " " + CIRC.toFixed(1));
        arc.setAttribute("transform", "rotate(" + (nowAng * 180 / Math.PI).toFixed(2) + " 170 170)");
      }
      var hand = ov.querySelector("#lux-hcd-hand");
      if (hand) {
        hand.setAttribute("x2", (CX + 66 * Math.cos(nowAng)).toFixed(1));
        hand.setAttribute("y2", (CY + 66 * Math.sin(nowAng)).toFixed(1));
      }
      var minAng = ((now.getMinutes() + now.getSeconds() / 60) / 60) * TWO - Math.PI / 2;
      var mh = ov.querySelector("#lux-hcd-min");
      if (mh) {
        mh.setAttribute("x2", (CX + 104 * Math.cos(minAng)).toFixed(1));
        mh.setAttribute("y2", (CY + 104 * Math.sin(minAng)).toFixed(1));
      }
      var dig = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0") + ":" + String(now.getSeconds()).padStart(2, "0");
      var digEl = ov.querySelector("#lux-hcd-dig");
      if (digEl && digEl.textContent !== dig) digEl.textContent = dig;
    }
    // ── פאנל המידע — נבנה מחדש רק כשהדקה מתחלפת ──
    function buildInfo(info, c, marks) {
      var isDay = c.isDay;
      var frac = Math.max(0, Math.min(1, c.pos / 12));
      var mins = Math.round(c.hourMs / 60000);
      var next = marks[0];
      var nextHtml = next
        ? '<div class="lux-hc-next">⏳ <b>' + next.full + "</b> בשעה " + hm(next.t) + " · בעוד " + leftStr(next.t - Date.now()) + "</div>"
        : "";
      var pct = Math.round(frac * 100);
      info.innerHTML =
        nextHtml +
        '<div class="lux-hc-pbar"><div class="lux-hc-pfill" style="width:' + pct + '%;"></div></div>' +
        '<div class="lux-hc-pct">עברו ' + pct + "% מ" + (isDay ? "היום" : "הלילה") + " ההלכתי</div>" +
        schedHtml() +
        '<div class="lux-hc-row"><span>אורך שעה זמנית ' + (isDay ? "ביום" : "בלילה") + ":</span><b>" + mins + " דקות</b></div>" +
        '<div class="lux-hc-note">שעה זמנית — כדעת <b>הבן איש חי</b>: חלוקת ' + (isDay ? "היום (מעמוד השחר עד צאת הכוכבים)" : "הלילה (מצאת הכוכבים עד עמוד השחר)") + ' ל-12 חלקים שווים. כך נקבעים זמני ההלכה: סוף זמן ק"ש בסוף השעה השלישית, מנחה גדולה מחצי שעה אחר חצות, ועוד.</div>';
    }
    function render(ov) {
      var c = calc();
      var svg = ov.querySelector("#lux-hc-svg");
      var info = ov.querySelector("#lux-hc-info");
      if (!c) {
        info.innerHTML = '<p style="color:#b45309;">זמני היום עדיין נטענים — נסו שוב בעוד רגע.</p>';
        return;
      }
      var marks = upcomingMarks(c.now);
      // פני השעון נבנים מחדש רק כשרשימת הזמנים הקרובים משתנה או במעבר יום/לילה
      var fSig = (c.isDay ? "D" : "N") + "|" + marks.map(function (m) { return m.k + m.t; }).join(",");
      if (fSig !== faceSig) {
        faceSig = fSig;
        buildFace(svg, c, marks);
        var badge = ov.querySelector("#lux-hc-mode-badge");
        if (badge) {
          badge.textContent = c.isDay ? "☀️ היום ההלכתי" : "🌙 הלילה ההלכתי";
          badge.className = "lux-hc-badge" + (c.isDay ? "" : " lux-hc-badge-n");
        }
      }
      updateDynamic(ov, c, marks);
      var iSig = fSig + "|" + Math.floor(Date.now() / 60000);
      if (iSig !== infoSig) {
        infoSig = iSig;
        buildInfo(info, c, marks);
      }
    }
    function openClock() {
      var ov = luxSheet("lux-hc-modal",
        '<h3 class="lux-sheet-title">🕰️ השעון ההלכתי</h3>' +
        '<div id="lux-hc-mode-badge" class="lux-hc-badge"></div>' +
        '<svg id="lux-hc-svg" viewBox="0 0 340 340" role="img" aria-label="השעון ההלכתי — שעון של 12 שעות עם זמני היום בשעתם; הפירוט מתחת לשעון" style="width:min(78vw,300px);height:auto;display:block;margin:0 auto;"></svg>' +
        '<div id="lux-hc-info"></div>' +
        '<div class="lux-sheet-actions"><button type="button" class="lux-sheet-cancel">סגור</button></div>');
      if (!ov) return;
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () {
        clearInterval(tickT);
        luxModalClose("lux-hc-modal");
      });
      faceSig = infoSig = null; // המודאל נבנה מחדש — פני השעון חייבים בנייה ראשונה
      render(ov);
      clearInterval(tickT);
      // שעון חי — מתעדכן כל שנייה (שניות רצות + מחוג + קשת ההתקדמות)
      tickT = setInterval(function () {
        // querySelector ולא getElementById — האחרון מסיים מיד חלון שבאמצע סגירה, והטיק הזה
        // (פעם בשנייה) היה קוטע את אנימציית הסגירה באמצע
        var el = document.querySelector("body > #lux-hc-modal");
        if (!el || el.__uxClosing) { clearInterval(tickT); return; }
        render(el);
      }, 1000);
    }
    window.luxOpenHalachicClock = openClock;
    // כפתור ליד שיתוף/הדפסה של הזמנים
    function inject() {
      try { if (typeof window.__luxEnsureZmanimTools === "function") window.__luxEnsureZmanimTools(); } catch (e) {}
      var tools = document.querySelector(".lux-zmanim-tools");
      if (!tools || document.getElementById("lux-hc-btn")) return;
      var b = document.createElement("button");
      b.type = "button";
      b.id = "lux-hc-btn";
      b.textContent = "🕰️ שעון הלכתי";
      b.addEventListener("click", function (ev) { ev.stopPropagation(); openClock(); });
      tools.insertAdjacentElement("afterbegin", b);
    }
    inject();
    setTimeout(inject, 2500);
    setInterval(inject, 3000); // ריפוי-עצמי — אם הכפתור נותק אי-פעם, הוא חוזר
  });

  /* ── 41. מחולל כרטיסי שנה טובה ─────────────────────────────────── */
  safe("shanaTova", function () {
    var DESIGNS = [
      { id: "royal", l: "מלכותי", bg: ["#050b1a", "#0c1530", "#16233f"], ink: "#f2d98a", sub: "#dbe7ff", deco: "✡", emo: "🍎🍯" },
      { id: "pomegranate", l: "רימונים", bg: ["#fdf6e3", "#f8ecd0", "#f3e2b8"], ink: "#7c2d12", sub: "#a16207", deco: "❦", emo: "🍎🍯🍇" },
      { id: "sunset", l: "שקיעה", bg: ["#1e1b4b", "#7c2d5a", "#c2703d"], ink: "#fff7e0", sub: "#fde68a", deco: "🕊", emo: "🕊️✨" },
      { id: "minimal", l: "מינימלי", bg: ["#ffffff", "#faf7f0", "#f5f0e2"], ink: "#1a1408", sub: "#a1762a", deco: "─", emo: "🌿" },
      { id: "marble", l: "שיש וזהב", bg: ["#f8fafc", "#eef2f7", "#dde5ee"], ink: "#0f172a", sub: "#a1762a", deco: "✦", emo: "🕊️" },
      { id: "wine", l: "יין מלכות", bg: ["#2a0710", "#4a0d1f", "#6b1330"], ink: "#f8e7b3", sub: "#e8a0b4", deco: "❧", emo: "🍷" }
    ];
    /* פונטים עבריים מיוחדים לכרטיס — נטענים מ-Google Fonts בפתיחת המחולל */
    var CARD_FONTS = [
      { id: "frank", l: "קלאסי", fam: "'Frank Ruhl Libre', serif" },
      { id: "david", l: "דוד", fam: "'David Libre', serif" },
      { id: "suez", l: "שועז", fam: "'Suez One', serif" },
      { id: "secular", l: "מודרני", fam: "'Secular One', sans-serif" },
      { id: "amatic", l: "כתב יד", fam: "'Amatic SC', cursive" }
    ];
    var fontsInjected = false, cardFontsLoaded = false, cardFontsPromise = null;
    function injectCardFonts() {
      if (fontsInjected) return cardFontsPromise;
      fontsInjected = true;
      // טלפון כשר — בלי Google Fonts (דומיין חיצוני); הכרטיס בגופני האתר
      if (window.__jcWebView) { cardFontsLoaded = true; cardFontsPromise = Promise.resolve(); return cardFontsPromise; }
      cardFontsPromise = new Promise(function (resolve) {
        var done = function () { cardFontsLoaded = true; resolve(); };
        try {
          var link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = "https://fonts.googleapis.com/css2?family=David+Libre:wght@500;700&family=Suez+One&family=Secular+One&family=Amatic+SC:wght@700&display=swap";
          // מחכים שהגופנים באמת ייטענו (ה-link ואז הפונטים עצמם) — כדי לצייר מחדש פעם אחת בלבד
          link.onload = function () {
            try {
              Promise.all([
                document.fonts.load('700 56px "David Libre"'),
                document.fonts.load('56px "Suez One"'),
                document.fonts.load('56px "Secular One"'),
                document.fonts.load('700 56px "Amatic SC"'),
              ]).then(done, done);
            } catch (e) { done(); }
          };
          link.onerror = function () { resolve(); };
          document.head.appendChild(link);
          setTimeout(resolve, 4000); // רשת איטית — לא מחכים לנצח
        } catch (e) { resolve(); }
      });
      return cardFontsPromise;
    }
    /* מספרים "אקראיים" יציבים — כדי שהנצנוצים לא יקפצו בכל ציור מחדש */
    function seededRand(seed) {
      var s = seed % 2147483647;
      if (s <= 0) s += 2147483646;
      return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    }
    /* ערכות ברכה לכל חג — הכרטיס מופיע חודש לפני החג ועד סופו.
       ברכה היא מחרוזת (זהה לכל נוסח) או אובייקט {m,f,p} — זכר/נקבה/רבים */
    var THEMES = [
      { match: /ראש השנה/, dur: 2, title: "שנה טובה", yearLine: true, emo: "🍎🍯", entry: "כרטיס שנה טובה מעוצב", entrySub: "צרו ושתפו ברכה אישית לשנה החדשה",
        blessings: ["שנה טובה ומתוקה 🍎🍯", "כתיבה וחתימה טובה",
          { m: "תיכתב ותיחתם לשנה טובה ומתוקה", f: "תיכתבי ותיחתמי לשנה טובה ומתוקה", p: "תיכתבו ותיחתמו לשנה טובה ומתוקה" },
          "שנת בריאות, שמחה ופרנסה טובה", "תכלה שנה וקללותיה, תחל שנה וברכותיה"] },
      { match: /יום כיפור|יום הכיפורים/, dur: 1, title: "גמר חתימה טובה", emo: "🕊️", entry: "כרטיס גמר חתימה טובה", entrySub: "ברכה מעוצבת ליום הקדוש",
        blessings: ["גמר חתימה טובה!", "צום קל ומועיל וגמר חתימה טובה",
          { m: "שתיחתם בספר החיים, הבריאות והשמחה", f: "שתיחתמי בספר החיים, הבריאות והשמחה", p: "שתיחתמו בספר החיים, הבריאות והשמחה" }] },
      { match: /סוכות/, dur: 8, title: "חג סוכות שמח", emo: "🌿🍋", entry: "כרטיס ברכה לחג הסוכות", entrySub: "ברכה מעוצבת לחג",
        blessings: ["חג סוכות שמח!", "מועדים לשמחה!", "ישיבה נעימה בסוכה וחג שמח",
          { m: "שתזכה לשבת בצל האמונה — חג שמח", f: "שתזכי לשבת בצל האמונה — חג שמח", p: "שתזכו לשבת בצל האמונה — חג שמח" }] },
      { match: /שמחת תורה|שמיני עצרת/, dur: 1, title: "חג שמח", emo: "📜🎶", entry: "כרטיס ברכה לשמחת תורה", entrySub: "ברכה מעוצבת לחג",
        blessings: ["חג שמחת תורה שמח!", "מועדים לשמחה!", "שמחה גדולה עם התורה הקדושה",
          { m: "שתזכה לשמוח בתורה כל השנה", f: "שתזכי לשמוח בתורה כל השנה", p: "שתזכו לשמוח בתורה כל השנה" }] },
      { match: /חנוכה/, dur: 8, title: "חנוכה שמח", emo: "🕎✨", entry: "כרטיס ברכה לחנוכה", entrySub: "ברכה מעוצבת לחג האורים",
        blessings: ["חג אורים שמח!", "חנוכה שמח ומואר!", "נסים גדולים ואור גדול בכל הבית",
          { m: "שתזכה לנסים גדולים ואור גדול", f: "שתזכי לנסים גדולים ואור גדול", p: "שתזכו לנסים גדולים ואור גדול" }] },
      { match: /ט"ו בשבט|טו בשבט/, dur: 1, title: 'ט"ו בשבט שמח', emo: "🌳🌸", entry: 'כרטיס ברכה לט"ו בשבט', entrySub: "ברכה מעוצבת לראש השנה לאילנות",
        blessings: ['חג ט"ו בשבט שמח!', "שנה של צמיחה ופריחה",
          { m: "שתצמח ותפרח כמו אילן רענן", f: "שתצמחי ותפרחי כמו אילן רענן", p: "שתצמחו ותפרחו כמו אילן רענן" }] },
      { match: /פורים/, dur: 2, title: "פורים שמח", emo: "🎭🎉", entry: "כרטיס ברכה לפורים", entrySub: "ברכה מעוצבת ומשמחת",
        blessings: ["פורים שמח!", "ליהודים הייתה אורה ושמחה וששון ויקר", "פורים שמח ומשלוח מנות מתוק",
          { m: "שתהיה תמיד בשמחה — פורים שמח", f: "שתהיי תמיד בשמחה — פורים שמח", p: "שתהיו תמיד בשמחה — פורים שמח" }] },
      { match: /פסח/, dur: 7, title: "חג פסח שמח", emo: "🍷🌸", entry: "כרטיס ברכה לפסח", entrySub: "ברכה מעוצבת לחג החירות",
        blessings: ["חג פסח כשר ושמח!", "מועדים לשמחה!", "חג של חירות, משפחה ושמחה",
          { m: "שתזכה לחירות אמיתית — חג שמח", f: "שתזכי לחירות אמיתית — חג שמח", p: "שתזכו לחירות אמיתית — חג שמח" }] },
      { match: /ל"ג בעומר|לג בעומר/, dur: 1, title: 'ל"ג בעומר שמח', emo: "🔥🏹", entry: 'כרטיס ברכה לל"ג בעומר', entrySub: 'ברכה מעוצבת להילולת רשב"י',
        blessings: ['ל"ג בעומר שמח!', 'אור ההילולא של רבי שמעון בר יוחאי יאיר לכל השנה',
          { m: 'שתזכה לאורו הגדול של רשב"י', f: 'שתזכי לאורו הגדול של רשב"י', p: 'שתזכו לאורו הגדול של רשב"י' }] },
      { match: /שבועות/, dur: 2, title: "חג שבועות שמח", emo: "🌾📜", entry: "כרטיס ברכה לשבועות", entrySub: "ברכה מעוצבת לחג מתן תורה",
        blessings: ["חג שבועות שמח!", "חג מתן תורה שמח ומבורך", "מועדים לשמחה!",
          { m: "שתזכה לקבל את התורה בשמחה", f: "שתזכי לקבל את התורה בשמחה", p: "שתזכו לקבל את התורה בשמחה" }] }
    ];
    /* טקסט ברכה לפי נוסח נבחר */
    function blessTxt(b, form) {
      return typeof b === "string" ? b : (b[form] || b.p);
    }
    /* כל החגים שבחלון (חודש לפני ועד סוף החג) — ממוינים מהקרוב לרחוק */
    function activeThemes() {
      var evs = getCachedEvents() || [];
      var found = [];
      evs.forEach(function (e) {
        if (e.type !== "major" && e.type !== "minor" && e.type !== "fast") return;
        // Hebcal כותב גרשיים טיפוגרפיים (ל״ג) — מנרמלים כדי שההתאמות יתפסו
        var nm = String(e.name || "").replace(/[״]/g, '"').replace(/[׳’]/g, "'");
        // "ראש השנה למעשר בהמה" נתפס ברגקס של ראש השנה — לא חג לכרטיס
        if (nm.indexOf("למעשר") !== -1) return;
        var th = null;
        for (var i = 0; i < THEMES.length; i++) {
          if (THEMES[i].match.test(nm)) { th = THEMES[i]; break; }
        }
        if (!th) return;
        var days = Math.floor((luxParseDate(e.date) - new Date()) / 86400000) + 1;
        if (days > 30 || days <= -(th.dur || 1)) return;
        var ex = null;
        for (var j = 0; j < found.length; j++) { if (found[j].theme === th) { ex = found[j]; break; } }
        if (!ex) found.push({ theme: th, days: days });
        else if (Math.abs(days) < Math.abs(ex.days)) ex.days = days;
      });
      found.sort(function (a, b) { return Math.abs(a.days) - Math.abs(b.days); });
      var list = found.map(function (x) { return x.theme; });
      // אלול — כרטיס שנה טובה זמין תמיד, גם אם מטמון האירועים ריק
      var m = luxHebMonth(new Date()), d = luxHebDay(new Date());
      if ((m === "אלול" || (m === "תשרי" && d <= 2)) && list.indexOf(THEMES[0]) === -1) list.unshift(THEMES[0]);
      return list;
    }
    function activeTheme() { return activeThemes()[0] || null; }
    var sel = 0;
    function hebNewYear() {
      // שנת היעד: השנה העברית הבאה (בגימטריה, בלי האלפים) — ומא' בתשרי השנה שכבר נכנסה (census א34)
      var _now = new Date(), y = luxHebYear(_now) + 1;
      try { if (/^Tishri$/.test(new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long" }).format(_now))) y -= 1; } catch (e) {}
      var n = y % 1000;
      var tbl = [[400, "ת"], [300, "ש"], [200, "ר"], [100, "ק"], [90, "צ"], [80, "פ"], [70, "ע"], [60, "ס"], [50, "נ"], [40, "מ"], [30, "ל"], [20, "כ"], [19, "יט"], [18, "יח"], [17, "יז"], [16, "טז"], [15, "טו"], [10, "י"], [9, "ט"], [8, "ח"], [7, "ז"], [6, "ו"], [5, "ה"], [4, "ד"], [3, "ג"], [2, "ב"], [1, "א"]];
      var out = "";
      tbl.forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
      return out.length > 1 ? out.slice(0, -1) + '"' + out.slice(-1) : out;
    }
    /* ציור פינה מעוטרת — קשתות זהב עדינות בכל פינת המסגרת */
    function drawCorner(ctx, x, y, sx, sy, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 58);
      ctx.quadraticCurveTo(0, 0, 58, 0);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, 78);
      ctx.quadraticCurveTo(14, 14, 78, 14);
      ctx.stroke();
      // יהלום קטן בפינה
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(30, 22); ctx.lineTo(38, 30); ctx.lineTo(30, 38); ctx.lineTo(22, 30);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    function draw(cv, design, blessing, from, theme, fontFam, toName, dIdx, form) {
      var W = 1080, H = 1350;
      cv.width = W; cv.height = H;
      var ctx = cv.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, design.bg[0]); g.addColorStop(0.55, design.bg[1]); g.addColorStop(1, design.bg[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // זוהר עדין
      var rg = ctx.createRadialGradient(W / 2, 140, 40, W / 2, 140, 720);
      rg.addColorStop(0, "rgba(232,193,90,0.20)"); rg.addColorStop(1, "rgba(232,193,90,0)");
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      // נצנוצי זהב מפוזרים — יציבים בין ציורים (seed לפי העיצוב)
      var rnd = seededRand(97 + (dIdx || 0) * 13);
      for (var sp = 0; sp < 26; sp++) {
        var px = 90 + rnd() * (W - 180), py = 90 + rnd() * (H - 180), pr = 1.5 + rnd() * 3;
        ctx.globalAlpha = 0.10 + rnd() * 0.22;
        ctx.fillStyle = design.sub;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // אימוג'י דקורטיביים עדינים בשוליים — לפי אווירת החג
      var decoEmo = (theme.emo || design.emo || "✨").replace(/️/g, "");
      var decoChars = Array.from(decoEmo);
      var spots = [[130, 320, -0.35], [W - 130, 340, 0.3], [150, H - 320, 0.25], [W - 150, H - 300, -0.3]];
      spots.forEach(function (s, si) {
        var ch = decoChars[si % decoChars.length];
        if (!ch) return;
        ctx.save();
        ctx.translate(s[0], s[1]);
        ctx.rotate(s[2]);
        ctx.globalAlpha = 0.18;
        ctx.font = "64px serif";
        ctx.textAlign = "center";
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });
      // מסגרות כפולות + פינות מעוטרות
      ctx.strokeStyle = design.sub; ctx.lineWidth = 5;
      ctx.strokeRect(46, 46, W - 92, H - 92);
      ctx.strokeStyle = design.sub; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5;
      ctx.strokeRect(64, 64, W - 128, H - 128);
      ctx.globalAlpha = 1;
      drawCorner(ctx, 82, 82, 1, 1, design.sub);
      drawCorner(ctx, W - 82, 82, -1, 1, design.sub);
      drawCorner(ctx, 82, H - 82, 1, -1, design.sub);
      drawCorner(ctx, W - 82, H - 82, -1, -1, design.sub);
      ctx.textAlign = "center"; ctx.direction = "rtl";
      var FONT = fontFam || "'Frank Ruhl Libre', serif";
      // כתב-יד (Amatic) קטן פיזית — מקדם הגדלה לגדלים אחידים
      var fScale = FONT.indexOf("Amatic") !== -1 ? 1.35 : 1;
      // אימוג'י עליון — לפי החג
      ctx.font = "90px serif";
      ctx.fillText(theme.emo || design.emo, W / 2, 235);
      // כותרת — שם הברכה של החג, בהתאמת גודל לרוחב
      ctx.fillStyle = design.ink;
      var tSize = Math.round(118 * fScale);
      ctx.font = "900 " + tSize + "px " + FONT;
      while (ctx.measureText(theme.title).width > W - 200 && tSize > 56) {
        tSize -= 6;
        ctx.font = "900 " + tSize + "px " + FONT;
      }
      // צל עדין לכותרת
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillText(theme.title, W / 2, 420);
      ctx.restore();
      if (theme.yearLine) {
        ctx.font = "900 " + Math.round(74 * fScale) + "px " + FONT;
        ctx.fillStyle = design.sub;
        ctx.fillText("לשנת ה'" + hebNewYear(), W / 2, 530);
      }
      // קו מפריד עם יהלום מרכזי
      ctx.strokeStyle = design.sub; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(280, 590); ctx.lineTo(W / 2 - 28, 590); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 + 28, 590); ctx.lineTo(W - 280, 590); ctx.stroke();
      ctx.fillStyle = design.sub;
      ctx.save();
      ctx.translate(W / 2, 590);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-9, -9, 18, 18);
      ctx.restore();
      var y = 690;
      // לכבוד — שם המקבל
      if (toName) {
        ctx.font = "700 " + Math.round(46 * fScale) + "px " + FONT;
        ctx.fillStyle = design.sub;
        var hon = form === "m" ? "היקר" : form === "f" ? "היקרה" : "היקרים";
        ctx.fillText("לכבוד " + toName + " " + hon + " ✨", W / 2, y);
        y += 85;
      }
      // ברכה — שבירת שורות
      ctx.fillStyle = design.ink;
      var bSize = Math.round(52 * fScale);
      ctx.font = "700 " + bSize + "px " + FONT;
      var words = String(blessing || "").split(" ");
      var lines = [], line = "";
      words.forEach(function (w) {
        var t = line ? line + " " + w : w;
        if (ctx.measureText(t).width > W - 260) { lines.push(line); line = w; }
        else line = t;
      });
      if (line) lines.push(line);
      var lh = Math.round(78 * fScale);
      lines.forEach(function (l, i) { ctx.fillText(l, W / 2, y + 10 + i * lh); });
      y = y + 10 + lines.length * lh + 55;
      // מאחל/ת
      if (from) {
        ctx.font = "600 40px Assistant, sans-serif";
        ctx.fillStyle = design.sub;
        ctx.fillText("באהבה,", W / 2, y);
        ctx.font = "800 " + Math.round(56 * fScale) + "px " + FONT;
        ctx.fillStyle = design.ink;
        ctx.fillText(from, W / 2, y + 75);
      }
      // פוטר
      ctx.font = "700 30px Assistant, sans-serif";
      ctx.fillStyle = design.sub;
      ctx.fillText("✡ הלוח היהודי · jewishcalendar.co.il", W / 2, H - 105);
    }
    var selFont = 0;
    function openMaker() {
      var fontsP = injectCardFonts();
      var actives = activeThemes();
      if (!actives.length) actives = [THEMES[0]];
      var theme = actives[0];
      var selForm = "p"; // נוסח ברירת מחדל — משפחה/רבים
      // העיצוב והגופן נשמרים בין פתיחות (sel/selFont) — השבבים מסומנים לפיהם, כך שמה שמסומן הוא מה שמצויר
      // (עד 11/2026 השבבים חזרו ל"מלכותי"/"קלאסי" והכרטיס צויר בבחירה הקודמת)
      if (!(sel >= 0 && sel < DESIGNS.length)) sel = 0;
      if (!(selFont >= 0 && selFont < CARD_FONTS.length)) selFont = 0;
      var name = "";
      try { name = localStorage.getItem("lux_user_name") || ""; } catch (e) {}
      var ov = luxSheet("lux-shana-maker",
        '<h3 class="lux-sheet-title" id="lux-sn-title">💌 ' + esc(theme.entry) + "</h3>" +
        '<p class="lux-sheet-note">בחרו עיצוב ופונט, הוסיפו שמות וברכה — ושתפו עם מי שאוהבים</p>' +
        (actives.length > 1
          ? '<div class="lux-sn-lbl">🎉 כמה חגים קרובים — למי מהם הכרטיס?</div>' +
            '<div class="lux-sn-fonts">' + actives.map(function (t, i) {
              var em = Array.from(String(t.emo || "✨").replace(/️/g, ""))[0] || "✨";
              return '<button type="button" class="lux-sn-h' + (i === 0 ? " lux-sn-f-on" : "") + '" data-i="' + i + '">' + em + " " + esc(t.title) + "</button>";
            }).join("") + "</div>"
          : "") +
        '<div class="lux-sn-lbl">🎨 עיצוב ורקע הכרטיס</div>' +
        '<div class="lux-sn-designs">' + DESIGNS.map(function (d, i) {
          return '<button type="button" class="lux-sn-d' + (i === sel ? " lux-sn-d-on" : "") + '" data-i="' + i + '" style="background:linear-gradient(160deg,' + d.bg[0] + "," + d.bg[2] + ');color:' + d.ink + ';">' + d.l + "</button>";
        }).join("") + "</div>" +
        '<div class="lux-sn-lbl">🖋️ סגנון הכתב (פונט)</div>' +
        '<div class="lux-sn-fonts">' + CARD_FONTS.map(function (f, i) {
          return '<button type="button" class="lux-sn-f' + (i === selFont ? " lux-sn-f-on" : "") + '" data-i="' + i + '" style="font-family:' + f.fam + ';">' + f.l + "</button>";
        }).join("") + "</div>" +
        '<div class="lux-sn-lbl">✍️ נוסח הברכה — למי היא מיועדת?</div>' +
        '<div class="lux-sn-fonts">' +
          '<button type="button" class="lux-sn-g lux-sn-f-on" data-g="p">👨‍👩‍👧 משפחה / רבים</button>' +
          '<button type="button" class="lux-sn-g" data-g="m">👨 לגבר</button>' +
          '<button type="button" class="lux-sn-g" data-g="f">👩 לאישה</button>' +
        "</div>" +
        '<div class="lux-sn-lbl">💌 השמות והברכה שיופיעו בכרטיס</div>' +
        '<input type="text" id="lux-sn-to" class="lux-sheet-input" maxlength="30" aria-label="לכבוד מי הכרטיס" placeholder="לכבוד... (למשל: משפחת לוי — אופציונלי)">' +
        '<input type="text" id="lux-sn-from" class="lux-sheet-input" maxlength="30" aria-label="השם שלכם" placeholder="השם שלכם (יופיע בכרטיס)" value="' + esc(name) + '">' +
        '<select id="lux-sn-bless" class="lux-sheet-input" aria-label="בחירת ברכה">' + theme.blessings.map(function (b) { return "<option>" + esc(blessTxt(b, selForm)) + "</option>"; }).join("") + "</select>" +
        '<input type="text" id="lux-sn-custom" class="lux-sheet-input" maxlength="120" aria-label="ברכה אישית" placeholder="✍️ או כתבו ברכה אישית משלכם...">' +
        '<canvas id="lux-sn-canvas" style="width:100%;border-radius:1rem;box-shadow:0 10px 30px rgba(0,0,0,0.35);margin:0.6rem 0;"></canvas>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-sn-share">📤 שיתוף</button>' +
          '<button type="button" class="lux-sheet-secondary" id="lux-sn-dl">⬇️ הורדה</button>' +
          '<button type="button" class="lux-sheet-secondary" id="lux-sn-copy">📋 העתקה</button>' +
          '<button type="button" class="lux-sheet-cancel">סגור</button>' +
        "</div>");
      if (!ov) return;
      var cv = ov.querySelector("#lux-sn-canvas");
      var blessSel = ov.querySelector("#lux-sn-bless");
      function currentBlessing() {
        var custom = (ov.querySelector("#lux-sn-custom").value || "").trim();
        return custom || blessSel.value;
      }
      function repaint() {
        draw(cv, DESIGNS[sel],
          currentBlessing(),
          (ov.querySelector("#lux-sn-from").value || "").trim().slice(0, 30),
          theme,
          CARD_FONTS[selFont].fam,
          (ov.querySelector("#lux-sn-to").value || "").trim().slice(0, 30),
          sel,
          selForm);
      }
      // בניית רשימת הברכות מחדש — אחרי החלפת חג או נוסח (שומר על הבחירה)
      function fillBless() {
        var idx = blessSel.selectedIndex;
        blessSel.innerHTML = theme.blessings.map(function (b) { return "<option>" + esc(blessTxt(b, selForm)) + "</option>"; }).join("");
        if (idx > 0 && idx < blessSel.options.length) blessSel.selectedIndex = idx;
      }
      ov.querySelectorAll(".lux-sn-h").forEach(function (b) {
        b.addEventListener("click", function () {
          var i = parseInt(b.dataset.i, 10);
          theme = actives[i] || theme;
          ov.querySelectorAll(".lux-sn-h").forEach(function (x, j) { x.classList.toggle("lux-sn-f-on", j === i); });
          var ti = ov.querySelector("#lux-sn-title");
          if (ti) ti.innerHTML = "💌 " + esc(theme.entry);
          fillBless();
          repaint();
        });
      });
      ov.querySelectorAll(".lux-sn-g").forEach(function (b) {
        b.addEventListener("click", function () {
          selForm = b.dataset.g || "p";
          ov.querySelectorAll(".lux-sn-g").forEach(function (x) { x.classList.toggle("lux-sn-f-on", x === b); });
          fillBless();
          repaint();
        });
      });
      ov.querySelectorAll(".lux-sn-d").forEach(function (b) {
        b.addEventListener("click", function () {
          sel = parseInt(b.dataset.i, 10);
          ov.querySelectorAll(".lux-sn-d").forEach(function (x, j) { x.classList.toggle("lux-sn-d-on", j === sel); });
          repaint();
        });
      });
      ov.querySelectorAll(".lux-sn-f").forEach(function (b) {
        b.addEventListener("click", function () {
          selFont = parseInt(b.dataset.i, 10);
          ov.querySelectorAll(".lux-sn-f").forEach(function (x, j) { x.classList.toggle("lux-sn-f-on", j === selFont); });
          repaint();
        });
      });
      ["#lux-sn-from", "#lux-sn-to", "#lux-sn-custom"].forEach(function (s) {
        ov.querySelector(s).addEventListener("input", repaint);
      });
      ov.querySelector("#lux-sn-bless").addEventListener("change", repaint);
      ov.querySelector("#lux-sn-share").addEventListener("click", function () {
        cv.toBlob(function (blob) {
          if (!blob) return;
          var file = new File([blob], "greeting-card.png", { type: "image/png" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({
              files: [file],
              title: theme.title,
              text: theme.title + " 💌 נוצר באתר הלוח היהודי — https://jewishcalendar.co.il"
            }).catch(function () {});
          } else {
            var a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "greeting-card.png";
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
          }
        }, "image/png");
      });
      ov.querySelector("#lux-sn-dl").addEventListener("click", function () {
        var a = document.createElement("a");
        a.href = cv.toDataURL("image/png");
        a.download = "greeting-card.png";
        a.click();
      });
      ov.querySelector("#lux-sn-copy").addEventListener("click", function () {
        cv.toBlob(function (blob) {
          if (!blob || !navigator.clipboard || !window.ClipboardItem) {
            if (typeof window.showToast === "function") window.showToast("ההעתקה אינה נתמכת בדפדפן זה — השתמשו בהורדה", "info", 2600);
            return;
          }
          navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function () {
            if (typeof window.showToast === "function") window.showToast("📋 הכרטיס הועתק — אפשר להדביק בכל מקום", "success", 2400);
          }).catch(function () {
            if (typeof window.showToast === "function") window.showToast("ההעתקה נכשלה — השתמשו בהורדה", "info", 2400);
          });
        }, "image/png");
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-shana-maker"); });
      // ציור ראשון מיד; ציור נוסף יחיד רק אם הגופנים נטענו אחרי הציור הראשון.
      // (ארבעה ציורי-קנבס בכל פתיחה — מיידי, fonts.ready ושני טיימרים — נראו כהבהוב בנייד)
      repaint();
      if (!cardFontsLoaded && fontsP) {
        fontsP.then(function () {
          if (document.getElementById("lux-shana-maker")) repaint();
        });
      }
    }
    window.luxOpenShanaTova = openMaker;
    // כניסה עונתית בדף הראשי — חודש לפני כל חג ועד סופו, בעיצוב של אותו החג
    function injectEntry() {
      if (document.getElementById("lux-shana-entry")) return;
      var theme = activeTheme();
      if (!theme) return;
      var anchor = document.getElementById("lux-selichot-card");
      var main = document.getElementById("main-content");
      var nav = main ? main.querySelector("nav") : null;
      var b = document.createElement("button");
      b.type = "button";
      b.id = "lux-shana-entry";
      b.innerHTML = '<span class="lux-se-emo">💌</span><span class="lux-se-txt"><b>' + esc(theme.entry) + "</b><small>" + esc(theme.entrySub || "צרו ושתפו ברכה מעוצבת") + "</small></span><span class='lux-se-go'>←</span>";
      b.addEventListener("click", openMaker);
      // מקום קבוע בראש התוכן — אחרי כרטיס הסליחות, אחרת מעל "הלימוד היומי שלי"; כך המיקום
      // לא תלוי בסדר ההזרקה (במטמון ריק הכניסה נוספת רק בניסיון החוזר, אחרי שורות הלימוד).
      // כשהיא ראשונה ב-main היא יורדת אל מתחת לגל של ההירו — ראו #lux-shana-entry:first-child ב-CSS
      var tracks = document.getElementById("lux-tracks-row");
      if (anchor) anchor.insertAdjacentElement("afterend", b);
      else if (tracks && tracks.parentElement === main) tracks.insertAdjacentElement("beforebegin", b);
      else if (nav) nav.insertAdjacentElement("beforebegin", b);
    }
    // כרטיסים עונתיים בעיצוב כרטיס הסליחות ובמיקומו (ראש התוכן, מעל כרטיס הברכה לחג):
    // "סדר האושפיזין" בחול המועד סוכות (יום 2–7) ו"נרות חנוכה" מערב חנוכה עד זאת חנוכה.
    // היום/הלילה — window._ushpizinDay / window._chanukahNight (script.js); התוכן נבנה בפתיחה
    // לפי היום והנוסח (openUshpizinPage / openChanukahPage — פתיחה ישירה, סגירה חוזרת לדף הראשי).
    var USH_NAMES = ["אברהם אבינו", "יצחק אבינו", "יעקב אבינו", "משה רבנו", "אהרן הכהן", "יוסף הצדיק", "דוד המלך"];
    var USH_ORD = ["הראשון", "השני", "השלישי", "הרביעי", "החמישי", "השישי", "השביעי"];
    var CH_ORD = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שביעי", "שמיני"];
    function seasNusLabel() {
      var nus = "";
      try { nus = (typeof CURRENT_NUSACH !== "undefined" && CURRENT_NUSACH) || localStorage.getItem("moadim_nusach") || ""; } catch (e) {}
      return { sfard: "ספרד", ashkenaz: "אשכנז" }[nus] || "עדות המזרח";
    }
    function placeSeasCard(id, cfg) {
      var el = document.getElementById(id);
      if (!cfg) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement("section");
        el.id = id;
        el.className = "lux-seas-card " + cfg.cls;
        // לחיצה על כל הכרטיס (כולל הכפתור שבתוכו) פותחת — כמו כרטיס הסליחות
        el.addEventListener("click", function () {
          var f = window[cfg.open];
          if (typeof f === "function") f();
        });
      }
      if (el.__seasKey !== cfg.key) {
        el.__seasKey = cfg.key;
        el.innerHTML =
          '<div class="lux-selc-glow" aria-hidden="true"></div>' +
          '<div class="lux-selc-icon" aria-hidden="true">' + cfg.icon + "</div>" +
          '<div class="lux-selc-txt"><h3>' + esc(cfg.title) + "</h3><p>" + esc(cfg.sub) + '</p><p class="lux-selc-day">' + esc(cfg.day) + "</p></div>" +
          '<button type="button" class="lux-seas-open">' + esc(cfg.btn) + "</button>";
      }
      // המיקום של כרטיס הסליחות: ראשון בתוכן — מיד מעל כרטיס הברכה לחג, אחרת מעל שורות הלימוד
      var sel = document.getElementById("lux-selichot-card");
      var shana = document.getElementById("lux-shana-entry");
      if (sel && sel.parentElement) {
        if (sel.nextElementSibling !== el) sel.insertAdjacentElement("afterend", el);
        return;
      }
      if (shana) {
        if (el.nextElementSibling !== shana) shana.insertAdjacentElement("beforebegin", el);
        return;
      }
      if (el.isConnected) return;
      var main = document.getElementById("main-content");
      var nav = main ? main.querySelector("nav") : null;
      var tracks = document.getElementById("lux-tracks-row");
      if (tracks && tracks.parentElement === main) tracks.insertAdjacentElement("beforebegin", el);
      else if (nav) nav.insertAdjacentElement("beforebegin", el);
    }
    function placeSeasonal() {
      var lbl = seasNusLabel();
      var d = 0, n = 0;
      try { d = typeof window._ushpizinDay === "function" ? window._ushpizinDay() : 0; } catch (e) {}
      try { n = typeof window._chanukahNight === "function" ? window._chanukahNight() : 0; } catch (e) {}
      placeSeasCard("lux-ushpizin-card", d >= 2 && d <= 7 ? {
        cls: "lux-seas-sukkot", icon: "🌿", open: "openUshpizinPage", key: d + "|" + lbl,
        title: "סדר האושפיזין בסוכה",
        sub: "נוסח " + lbl + " · הזמנת האושפיזין לכל יום מימי החג",
        day: "היום: " + USH_NAMES[d - 1] + " · היום " + USH_ORD[d - 1] + " של סוכות" + (d === 7 ? " (הושענא רבה)" : ""),
        btn: "לסדר האושפיזין ←",
      } : null);
      var dow = new Date().getDay();
      // היום של חנוכה עכשיו (מתחלף בצאת הכוכבים) מול הלילה הקרוב (n): "היום: נר שני · הערב: נר שלישי",
      // ואחרי צאת הכוכבים — "הלילה: נר שלישי"
      var cd = 0;
      try { cd = typeof window._chanukahDayNow === "function" ? window._chanukahDayNow() : 0; } catch (e) {}
      placeSeasCard("lux-chanukah-card", n >= 1 && n <= 9 ? {
        cls: "lux-seas-chanukah", icon: "🕎", open: "openChanukahPage", key: n + "|" + cd + "|" + lbl + "|" + dow,
        title: "נרות חנוכה",
        sub: "נוסח " + lbl + " · ברכות, מעוז צור, יושב בסתר, סגולות ותפילות",
        day: n === 9 ? "היום: זאת חנוכה — נר שמיני"
          : cd === n ? "הלילה: נר " + CH_ORD[n - 1]
          : (cd > 0 ? "היום: נר " + CH_ORD[cd - 1] + " · " : n === 1 ? "ערב חנוכה · " : "") + "הערב: נר " + CH_ORD[n - 1] +
            (dow === 5 ? " · לפני נרות שבת" : dow === 6 ? " · אחרי צאת השבת" : ""),
        btn: "לסדר ההדלקה ←",
      } : null);
    }
    window.__luxPlaceSeasonal = placeSeasonal;
    injectEntry();
    placeSeasonal();
    setInterval(placeSeasonal, 60000); // שורת היום בכרטיס חנוכה מתחלפת בצאת הכוכבים
    setTimeout(function () { injectEntry(); placeSeasonal(); }, 2600);
    // מעבר יום / החלפת נוסח / סוף החג — בדיקה זולה פעם בדקה ובחזרה ללשונית
    setInterval(placeSeasonal, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) placeSeasonal(); });
  });

  /* ── 42. המרת תאריכים ומחשבון אירועים ──────────────────────────── */
  safe("dateTool", function () {
    var MONTHS = ["תשרי", "חשוון", "כסלו", "טבת", "שבט", "אדר", "אדר א׳", "אדר ב׳", "ניסן", "אייר", "סיוון", "תמוז", "אב", "אלול"];
    function normM(s) {
      return String(s || "").replace(/[׳״'"]/g, "").replace("מרחשוון", "חשוון").replace("מר חשוון", "חשוון").replace("סיון", "סיוון").trim();
    }
    function toHebDayStr(n) {
      var t = ["", "א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ז'", "ח'", "ט'", "י'", 'י"א', 'י"ב', 'י"ג', 'י"ד', 'ט"ו', 'ט"ז', 'י"ז', 'י"ח', 'י"ט', "כ'", 'כ"א', 'כ"ב', 'כ"ג', 'כ"ד', 'כ"ה', 'כ"ו', 'כ"ז', 'כ"ח', 'כ"ט', "ל'"];
      return t[n] || n;
    }
    // עברי → לועזי: סריקה סביב השנה המבוקשת
    function hebToGreg(hYear, hMonth, hDay) {
      // ר"ה של שנה עברית Y חל בספטמבר של השנה הלועזית Y-3761,
      // לכן מתחילים לסרוק מאוגוסט של אותה שנה לועזית
      var gy = hYear - 3761;
      var start = new Date(gy, 7, 1);
      var target = normM(hMonth);
      for (var i = 0; i < 460; i++) {
        var d = new Date(start.getTime() + i * 86400000);
        if (luxHebYear(d) !== hYear) continue;
        if (luxHebDay(d) !== hDay) continue;
        if (normM(luxHebMonth(d)) === target) return d;
      }
      return null;
    }
    function fmtG(d) {
      return d.toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    function fmtH(d) {
      try { return typeof window.getHebrewDateString === "function" ? window.getHebrewDateString(d) : ""; } catch (e) { return ""; }
    }
    function isoDay(d) {
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    // צ'יפ מרחק — "היום!", "בעוד X ימים", "לפני X ימים"
    function daysChip(d) {
      var t0 = new Date(); t0.setHours(0, 0, 0, 0);
      var t1 = new Date(d); t1.setHours(0, 0, 0, 0);
      var diff = Math.round((t1 - t0) / 86400000);
      if (diff === 0) return '<span class="lux-dt-chip lux-dt-chip-today">🎯 היום!</span>';
      if (diff === 1) return '<span class="lux-dt-chip">מחר</span>';
      if (diff === -1) return '<span class="lux-dt-chip lux-dt-chip-past">אתמול</span>';
      if (diff > 0) return '<span class="lux-dt-chip">בעוד ' + diff + " ימים</span>";
      return '<span class="lux-dt-chip lux-dt-chip-past">לפני ' + (-diff) + " ימים</span>";
    }
    // אירועי לוח (חגים, צומות...) שחלים בתאריך — מתוך המטמון של האתר
    function eventsOnDate(d) {
      var iso = isoDay(d);
      var evs = (getCachedEvents() || []).filter(function (e) { return e.date === iso; });
      if (!evs.length) return "";
      return '<div class="lux-dt-evs">' + evs.slice(0, 3).map(function (e) {
        return '<span class="lux-dt-ev">🎉 ' + esc(e.name || "") + "</span>";
      }).join("") + "</div>";
    }
    // הורדת קובץ יומן (ICS) לאירוע של יום שלם
    function downloadICS(title, d) {
      function ymd(x) { return x.getFullYear() + String(x.getMonth() + 1).padStart(2, "0") + String(x.getDate()).padStart(2, "0"); }
      var next = new Date(d.getTime() + 86400000);
      var ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//jewishcalendar.co.il//HE\r\nBEGIN:VEVENT\r\n" +
        "UID:" + ymd(d) + "-" + Date.now() + "@jewishcalendar.co.il\r\n" +
        "DTSTART;VALUE=DATE:" + ymd(d) + "\r\nDTEND;VALUE=DATE:" + ymd(next) + "\r\n" +
        "SUMMARY:" + String(title || "").replace(/[\r\n,;]/g, " ") + "\r\nEND:VEVENT\r\nEND:VCALENDAR";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      a.download = "event.ics";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
    function copyText(txt) {
      try {
        navigator.clipboard.writeText(txt).then(function () {
          if (typeof window.showToast === "function") window.showToast("📋 הועתק ללוח", "success", 1800);
        });
      } catch (e) {}
    }
    // שנה עברית מעוברת (מחזור 19 שנה)
    function isLeapHeb(y) { return ((7 * y + 1) % 19) < 7; }
    // המופעים הקרובים של תאריך עברי — עד maxN מופעים (סריקת ~6 שנים)
    // census א36: "אדר א׳"/"אדר ב׳" — רק אותו חודש בשנה מעוברת (עד 10/2026 "אדר ב׳" החזיר את אדר א'),
    // ובשנה פשוטה — אדר. "אדר" סתם — כמו קודם: האדר הראשון שמגיע
    function nextOccurrences(hMonth, hDay, maxN) {
      var target = normM(hMonth);
      var out = [];
      for (var i = 0; i < 2200 && out.length < maxN; i++) {
        var d = new Date(Date.now() + i * 86400000);
        if (luxHebDay(d) !== hDay) continue;
        var m = normM(luxHebMonth(d));
        if (m === target || (target === "אדר" && m.indexOf("אדר") === 0) || (m === "אדר" && target.indexOf("אדר") === 0)) {
          out.push({ date: d, days: i });
          i += 300; // דילוג לשנה הבאה — אין שני מופעים באותה שנה (חוץ מאדר, וזה מספיק)
        }
      }
      return out;
    }
    function openTool() {
      var curY = luxHebYear(new Date());
      var yearOpts = "";
      for (var y = curY - 120; y <= curY + 121; y++) {
        yearOpts += '<option value="' + y + '"' + (y === curY ? " selected" : "") + ">" + y + "</option>";
      }
      var ov = luxSheet("lux-date-tool",
        '<h3 class="lux-sheet-title">🔄 המרת תאריכים</h3>' +
        '<p class="lux-sheet-note">עברי ↔ לועזי · יארצייט · בר/בת מצווה — פשוט, ברור ובמקום אחד</p>' +
        '<div class="lux-dt-sec"><h4>📅 מלועזי לעברי</h4>' +
          '<p class="lux-dt-help">בחרו תאריך רגיל (לועזי) — ומיד תראו איזה תאריך עברי חל בו, כולל חגים ומועדים שחלים באותו יום.</p>' +
          '<div style="display:flex;gap:0.4rem;align-items:center;">' +
            '<input type="date" id="lux-dt-g" class="lux-sheet-input" style="flex:1;" aria-label="תאריך לועזי">' +
            '<button type="button" id="lux-dt-today" class="lux-dt-mini" style="flex-shrink:0;">🎯 היום</button>' +
          "</div>" +
          '<div class="lux-dt-out" id="lux-dt-g-out" aria-live="polite"></div>' +
        "</div>" +
        '<div class="lux-dt-sec"><h4>✡️ מעברי ללועזי</h4>' +
          '<p class="lux-dt-help">בחרו יום, חודש ושנה עבריים — ותקבלו את התאריך הלועזי המדויק שבו הם חלים.</p>' +
          '<div style="display:flex;gap:0.4rem;">' +
            '<div style="flex:1;"><label class="lux-dt-lbl" for="lux-dt-hd">יום</label>' +
              '<select id="lux-dt-hd" class="lux-sheet-input" style="width:100%;">' +
                Array.apply(null, Array(30)).map(function (_, i) { return '<option value="' + (i + 1) + '">' + toHebDayStr(i + 1) + "</option>"; }).join("") +
              "</select></div>" +
            '<div style="flex:1.4;"><label class="lux-dt-lbl" for="lux-dt-hm">חודש</label>' +
              '<select id="lux-dt-hm" class="lux-sheet-input" style="width:100%;">' + MONTHS.map(function (m) { return "<option>" + m + "</option>"; }).join("") + "</select></div>" +
            '<div style="flex:1;"><label class="lux-dt-lbl" for="lux-dt-hy">שנה</label>' +
              '<select id="lux-dt-hy" class="lux-sheet-input" style="width:100%;">' + yearOpts + "</select></div>" +
          "</div>" +
          '<div class="lux-dt-out" id="lux-dt-h-out" aria-live="polite"></div>' +
        "</div>" +
        '<div class="lux-dt-sec"><h4>🕯️ מתי זה יוצא? — יארצייט ויום הולדת עברי</h4>' +
          '<p class="lux-dt-help">לפי היום והחודש העבריים שבחרתם למעלה — הנה חמשת המופעים הקרובים בלוח הרגיל. אפשר להעתיק או להוסיף ליומן בלחיצה.</p>' +
          '<div class="lux-dt-out" id="lux-dt-next-out" aria-live="polite"></div>' +
        "</div>" +
        '<div class="lux-dt-sec"><h4>🎉 מחשבון בר/בת מצווה וגיל עברי</h4>' +
          '<p class="lux-dt-help">הזינו תאריך לידה (לועזי), בחרו בר או בת מצווה — ותקבלו את התאריך המדויק לפי הלוח העברי, יחד עם הגיל העברי הנוכחי.</p>' +
          '<label class="lux-dt-lbl" for="lux-dt-birth">תאריך לידה (לועזי)</label>' +
          '<input type="date" id="lux-dt-birth" class="lux-sheet-input" title="תאריך לידה לועזי" style="width:100%;">' +
          '<div style="display:flex;gap:0.4rem;margin-top:0.4rem;">' +
            '<button type="button" class="lux-sheet-secondary" id="lux-dt-bar" style="flex:1;">👦 בר מצווה (13)</button>' +
            '<button type="button" class="lux-sheet-secondary" id="lux-dt-bat" style="flex:1;">👧 בת מצווה (12)</button>' +
          "</div>" +
          '<div class="lux-dt-out" id="lux-dt-bm-out" aria-live="polite"></div>' +
        "</div>" +
        '<div class="lux-sheet-actions"><button type="button" class="lux-sheet-cancel">סגור</button></div>');
      if (!ov) return;
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-date-tool"); });
      ov.querySelector("#lux-dt-today").addEventListener("click", function () {
        var gi = ov.querySelector("#lux-dt-g");
        gi.value = isoDay(new Date());
        gi.dispatchEvent(new Event("change"));
      });
      // האזנה מרוכזת לכפתורי העתקה/יומן שנוצרים דינמית בתוצאות
      ov.addEventListener("click", function (e) {
        var cp = e.target.closest ? e.target.closest("[data-copy]") : null;
        if (cp) { copyText(cp.getAttribute("data-copy")); return; }
        var ics = e.target.closest ? e.target.closest("[data-ics]") : null;
        if (ics) {
          var d = new Date(ics.getAttribute("data-ics") + "T12:00:00");
          downloadICS(ics.getAttribute("data-ics-title") || "אירוע", d);
        }
      });
      function resultActions(copyStr, icsDate, icsTitle) {
        var h = '<div class="lux-dt-actions">' +
          '<button type="button" class="lux-dt-mini" data-copy="' + esc(copyStr) + '">📋 העתקה</button>';
        if (icsDate) {
          h += '<button type="button" class="lux-dt-mini" data-ics="' + isoDay(icsDate) + '" data-ics-title="' + esc(icsTitle || "") + '">🗓️ ליומן</button>';
        }
        return h + "</div>";
      }
      // לועזי → עברי
      var gIn = ov.querySelector("#lux-dt-g");
      gIn.value = isoDay(new Date());
      function gOut() {
        var v = gIn.value;
        var out = ov.querySelector("#lux-dt-g-out");
        if (!v) { out.textContent = ""; return; }
        var d = new Date(v + "T12:00:00");
        var heb = fmtH(d) || "—";
        out.innerHTML =
          '<div class="lux-dt-big">📅 ' + heb + "</div>" +
          '<small>' + fmtG(d) + "</small> " + daysChip(d) +
          eventsOnDate(d) +
          resultActions(heb + " · " + fmtG(d), d, heb);
      }
      gIn.addEventListener("change", gOut);
      gOut();
      // עברי → לועזי + המופעים הקרובים
      function hOut() {
        var hd = parseInt(ov.querySelector("#lux-dt-hd").value, 10);
        var hm = ov.querySelector("#lux-dt-hm").value;
        var hy = parseInt(ov.querySelector("#lux-dt-hy").value, 10);
        var out = ov.querySelector("#lux-dt-h-out");
        var d = hebToGreg(hy, hm, hd);
        if (d) {
          var hebStr = toHebDayStr(hd) + " ב" + hm + " " + hy;
          out.innerHTML =
            '<div class="lux-dt-big">📅 ' + fmtG(d) + "</div>" +
            "<small>" + (fmtH(d) || hebStr) + "</small> " + daysChip(d) +
            eventsOnDate(d) +
            resultActions(fmtG(d) + " · " + hebStr, d, hebStr);
        } else if (normM(hm) === "אדר" && isLeapHeb(hy)) {
          // "אדר" בשנה מעוברת — יש שני חודשי אדר; לא "התאריך לא קיים" (census א36)
          out.innerHTML = '<span style="color:#b45309;">בשנה זו (שנה מעוברת) יש אדר א׳ ואדר ב׳ — בחרו אחד מהם ברשימת החודשים</span>';
        } else {
          out.innerHTML = '<span style="color:#b45309;">התאריך לא קיים בשנה זו (למשל אדר ב׳ בשנה רגילה, או ל׳ בחודש חסר)</span>';
        }
        var nOut = ov.querySelector("#lux-dt-next-out");
        var occ = nextOccurrences(hm, hd, 5);
        nOut.innerHTML = occ.length
          ? '<div class="lux-dt-occ-list">' + occ.map(function (nx, i) {
              return '<div class="lux-dt-occ' + (i === 0 ? " lux-dt-occ-first" : "") + '">' +
                "<b>" + fmtG(nx.date) + "</b> " +
                (nx.days === 0 ? '<span class="lux-dt-chip lux-dt-chip-today">היום!</span>' : '<span class="lux-dt-chip">בעוד ' + nx.days + " ימים</span>") +
              "</div>";
            }).join("") + "</div>" +
            resultActions("המופע הקרוב: " + fmtG(occ[0].date), occ[0].date, toHebDayStr(hd) + " ב" + hm)
          : "";
      }
      ["#lux-dt-hd", "#lux-dt-hm", "#lux-dt-hy"].forEach(function (s) {
        ov.querySelector(s).addEventListener("change", hOut);
      });
      hOut();
      // בר/בת מצווה + גיל עברי נוכחי
      function bm(years) {
        var v = ov.querySelector("#lux-dt-birth").value;
        var out = ov.querySelector("#lux-dt-bm-out");
        if (!v) { out.innerHTML = '<span style="color:#b45309;">בחרו קודם תאריך לידה</span>'; return; }
        var birth = new Date(v + "T12:00:00");
        var bd = luxHebDay(birth), bm2 = luxHebMonth(birth), by = luxHebYear(birth);
        // יום ההולדת העברי בשנה עברית נתונה — אותם גיבויים כמו לבר/בת המצווה
        function bdayIn(y) {
          var t = hebToGreg(y, bm2, bd);
          // אדר בשנה מעוברת/רגילה — נסיון גיבוי
          if (!t && normM(bm2).indexOf("אדר") === 0) {
            t = hebToGreg(y, "אדר", bd) || hebToGreg(y, "אדר ב׳", bd);
          }
          if (!t && bd === 30) t = hebToGreg(y, bm2, 29);
          return t;
        }
        var age = curY - by;
        // census א36: לפני יום ההולדת העברי של השנה — שנה אחת פחות (עד 10/2026 הגיל יצא גבוה באחד)
        var thisBd = bdayIn(curY), t0 = new Date();
        t0.setHours(0, 0, 0, 0);
        if (thisBd) { thisBd = new Date(thisBd); thisBd.setHours(0, 0, 0, 0); if (thisBd > t0) age--; }
        var target = bdayIn(by + years);
        if (target) {
          var title = "ה" + (years === 13 ? "בר" : "בת") + " מצווה";
          out.innerHTML =
            "🎂 נולד/ה ב־<b>" + (fmtH(birth) || "") + "</b> · גיל עברי נוכחי: <b>" + age + "</b><br>" +
            '<div class="lux-dt-big">🎉 ' + title + ": " + fmtG(target) + "</div>" +
            "<small>" + (fmtH(target) || "") + "</small> " + daysChip(target) +
            resultActions(title + ": " + fmtG(target) + " (" + (fmtH(target) || "") + ")", target, title);
        } else {
          out.innerHTML = '<span style="color:#b45309;">לא הצלחנו לחשב — נסו תאריך אחר</span>';
        }
      }
      ov.querySelector("#lux-dt-bar").addEventListener("click", function () { bm(13); });
      ov.querySelector("#lux-dt-bat").addEventListener("click", function () { bm(12); });
    }
    window.luxOpenDateTool = openTool;
    // כפתור בהגדרות
    function inject() {
      var anchor = luxSettingsAnchor(["lux-tour-btn", "lux-ach-btn", "lux-yz-btn", "lux-nav-edit-btn"]);
      if (!anchor || document.getElementById("lux-dt-btn")) return;
      var host = anchor.closest("div");
      var field = document.createElement("div");
      field.innerHTML =
        '<button type="button" id="lux-dt-btn" class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all flex items-center justify-between gap-3" style="margin-top:0.75rem;">' +
          '<span class="font-semibold text-sm">🔄 המרת תאריכים</span>' +
          '<span class="text-slate-500 dark:text-slate-400 text-xs">עברי ↔ לועזי · בר מצווה</span>' +
        "</button>";
      host.insertAdjacentElement("afterend", field);
      field.querySelector("#lux-dt-btn").addEventListener("click", openTool);
    }
    inject();
    setTimeout(inject, 2700);
  });

  /* ── 43. מסלולי לימוד יומיים: הלכה, תניא, רמב"ם ────────────────── */
  safe("dailyTracks", function () {
    var TRACKS = [
      { key: "halakhah", title: "Halakhah Yomit", he: "הלכה יומית", icon: "📘", color: "#1d4ed8" },
      { key: "tanya", title: "Tanya Yomi", he: "תניא יומי", icon: "📗", color: "#047857" },
      { key: "rambam", title: "Daily Rambam", he: 'רמב"ם היומי', icon: "📙", color: "#b45309" }
    ];
    // תאריך מקומי (לא UTC) — כדי ש"היום" יתחלף בחצות המקומית
    function todayStr() {
      var d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function trackState(key) { return jget("lux_track_" + key, { last: null, streak: 0 }); }
    // היום שלפני "YYYY-MM-DD" — לפי רכיבי התאריך המקומי (עמיד לשעון קיץ)
    function dayBefore(iso) {
      var p = String(iso || "").split("-");
      var d = new Date(+p[0], +p[1] - 1, +p[2] - 1);
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function yesterdayStr() { return dayBefore(todayStr()); }
    // census א49ב: day = היום שהקורא מציג (קורא שנשאר פתוח אחרי חצות מסמן את היום שלו, לא את היום החדש)
    function markDone(key, day) {
      var s = trackState(key);
      var t = day || todayStr();
      if (s.last === t || (s.last && s.last > t)) return s;
      s.streak = s.last === dayBefore(t) ? s.streak + 1 : 1;
      s.last = t;
      jset("lux_track_" + key, s);
      return s;
    }
    // ביטול הסימון של היום — לחיצה שנייה על "סיימתי" מחזירה את המצב לאחור
    function unmarkDone(key, day) {
      var s = trackState(key);
      var t = day || todayStr();
      if (s.last !== t) return s;
      s.streak = Math.max(0, s.streak - 1);
      s.last = s.streak > 0 ? dayBefore(t) : null;
      jset("lux_track_" + key, s);
      return s;
    }
    // הרצף שמוצג — רק אם נלמד היום או אתמול; אחרת הוא כבר נשבר (census א38, כמו lux_streak)
    function liveStreak(s) {
      return (s.last === todayStr() || s.last === yesterdayStr()) ? (s.streak || 0) : 0;
    }
    function localDateKey(d) {
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    // dayOffset: 0 = היום, 1 = מחר (נחוץ לתניא — השיעור נגמר היכן שמחר מתחיל)
    function getCalendarsFor(dayOffset, cb) {
      var now = new Date(Date.now() + (dayOffset || 0) * 86400000);
      var todayKey = "lux_sef_cal_" + localDateKey(new Date());
      var ck = "lux_sef_cal_" + localDateKey(now);
      // ניקוי מטמונים של ימים קודמים — הלימוד מתחלף כל יום
      try {
        for (var i = localStorage.length - 1; i >= 0; i--) {
          var k = localStorage.key(i);
          if (k && k.indexOf("lux_sef_cal_") === 0 && k < todayKey) localStorage.removeItem(k);
        }
      } catch (e) {}
      var cached = jget(ck, null);
      if (cached) { cb(cached); return; }
      // תאריך מקומי מפורש — כדי שהלימוד יתחלף בחצות המקומית ולא לפי שעון השרת
      luxSefJson("https://www.sefaria.org/api/calendars?diaspora=0&year=" + now.getFullYear() + "&month=" + (now.getMonth() + 1) + "&day=" + now.getDate())
        .then(function (data) {
          var items = (data && data.calendar_items) || [];
          var map = {};
          items.forEach(function (it) {
            if (it.title && it.title.en) map[it.title.en] = {
              ref: it.ref || (it.url ? it.url.replace(/_/g, " ") : ""),
              he: (it.displayValue && it.displayValue.he) || (it.displayValue && it.displayValue.en) || ""
            };
          });
          if (Object.keys(map).length) { jset(ck, map); cb(map); }
          else cb(null);
        })
        .catch(function () { cb(null); });
    }
    function getCalendars(cb) { getCalendarsFor(0, cb); }
    function fetchText(ref, cb) {
      var url = "https://www.sefaria.org/api/v3/texts/" + encodeURIComponent(ref) + "?version=hebrew";
      luxSefJson(url)
        .then(function (data) {
          var flat = [];
          var src = data && data.versions && data.versions[0] ? data.versions[0].text : null;
          (function walk(x) {
            if (x == null) return;
            if (typeof x === "string") { if (x.trim()) flat.push(x); return; }
            if (Array.isArray(x)) x.forEach(walk);
          })(src);
          cb(flat.length ? flat : null);
        })
        .catch(function () { cb(null); });
    }
    // ── תניא יומי מלא ──
    // לוח ספריא מחזיר רק את סעיף ההתחלה של שיעור התניא (למשל "אגרת הקודש 10:13").
    // השיעור המלא נמשך עד תחילת השיעור של מחר, ולכן: מביאים את הפרק המלא,
    // חותכים מנקודת ההתחלה של היום עד נקודת ההתחלה של מחר (כולל מעבר בין פרקים).
    function parseTanyaRef(ref) {
      var m = /^(.*?)\s+(\d+)(?::(\d+))?$/.exec(String(ref || "").trim());
      if (!m) return null;
      return { prefix: m[1], chap: parseInt(m[2], 10), seg: m[3] ? parseInt(m[3], 10) : 1 };
    }
    function fetchTanyaPortion(item, cb) {
      var today = parseTanyaRef(item.ref);
      if (!today) { fetchText(item.ref, cb); return; }
      getCalendarsFor(1, function (tmap) {
        var titem = tmap && tmap["Tanya Yomi"];
        var tom = titem ? parseTanyaRef(titem.ref) : null;
        fetchText(today.prefix + " " + today.chap, function (segs) {
          if (!segs) { fetchText(item.ref, cb); return; }
          var startI = Math.min(Math.max(0, today.seg - 1), segs.length - 1);
          // מחר מתחיל באותו פרק — השיעור הוא הקטע שביניהם
          if (tom && tom.prefix === today.prefix && tom.chap === today.chap && tom.seg > today.seg) {
            cb(segs.slice(startI, tom.seg - 1));
            return;
          }
          // מחר בפרק אחר — קוראים עד סוף הפרק, ואם מחר לא מתחיל בסעיף א' מוסיפים גם את תחילת הפרק הבא
          var portion = segs.slice(startI);
          if (tom && tom.seg > 1 && !(tom.prefix === today.prefix && tom.chap === today.chap)) {
            fetchText(tom.prefix + " " + tom.chap, function (nsegs) {
              if (nsegs) portion = portion.concat(nsegs.slice(0, tom.seg - 1));
              cb(portion.length ? portion : segs);
            });
            return;
          }
          cb(portion.length ? portion : segs);
        });
      });
    }
    function openTrack(key) {
      var tr = null;
      TRACKS.forEach(function (t) { if (t.key === key) tr = t; });
      if (!tr) return;
      var old = document.getElementById("lux-track-reader");
      if (old) {
        // ghost-tap בנייד: נגיעה כפולה מיד אחרי הפתיחה נסגרה מיידית ונראתה כהבהוב
        if (Date.now() - (old.__luxOpenedAt || 0) < 600) return;
        luxModalClose("lux-track-reader");
        return;
      }
      var ov = document.createElement("div");
      ov.id = "lux-track-reader";
      ov.__luxOpenedAt = Date.now();
      ov.innerHTML =
        '<div class="lux-sel-head">' +
          '<div class="lux-sel-titles">' +
            '<h2>' + tr.icon + " " + esc(tr.he) + "</h2>" +
            '<p id="lux-tr-ref">טוען את הלימוד של היום...</p>' +
          "</div>" +
          '<button type="button" class="lux-sel-close" aria-label="סגור">✕</button>' +
        "</div>" +
        '<div id="lux-tr-area" class="lux-sel-area holy-text-style"><p style="text-align:center;color:#94a3b8;padding:2rem;">טוען...</p></div>' +
        '<div class="lux-sel-foot">' +
          '<button type="button" id="lux-tr-fminus" class="lux-sel-fbtn" aria-label="הקטן כתב">−</button>' +
          '<button type="button" id="lux-tr-fplus" class="lux-sel-fbtn" aria-label="הגדל כתב">+</button>' +
          '<button type="button" class="rf-btn" onclick="if(window._openReaderFontPopup)window._openReaderFontPopup()" aria-label="בחירת פונט קריאה" title="בחירת פונט">א</button>' +
          '<span class="lux-sel-foot-sep"></span>' +
          '<button type="button" class="lux-sel-scroll-btn" onclick="window._toggleAutoScroll(\'#lux-tr-area\', this)" aria-label="התחל גלילה אוטומטית">▶</button>' +
          '<button type="button" class="auto-scroll-speed-btn lux-sel-speed" onclick="window._cycleAutoScrollSpeed(this)" aria-label="מהירות גלילה">1x</button>' +
          '<button type="button" id="lux-tr-done" class="lux-tr-done">✓ סיימתי להיום</button>' +
        "</div>";
      document.body.appendChild(ov);
      luxModalOpen("lux-track-reader");

      var area = ov.querySelector("#lux-tr-area");
      // גודל אחיד לכל האתר — אותו מפתח ואותו בסיס (25px ב-100%) כמו בכל הקוראים
      var fs = parseInt(jget("moadim_prayer_font_size", 100), 10) || 100; // jget — באחסון חסום getItem זורק והקורא נתקע על "טוען" (census א66)
      if (fs < 60 || fs > 200) fs = 100;
      function applyFs() { var _fsAnc = (applyFs._user && window._fontScrollAnchorCapture) ? window._fontScrollAnchorCapture(area) : null; area.style.setProperty("font-size", (fs / 100) * 25 + "px", "important"); if (_fsAnc && window._fontScrollAnchorRestore) window._fontScrollAnchorRestore(_fsAnc); try { localStorage.setItem("moadim_prayer_font_size", fs); } catch (_) {} if (window._btnToastVal && applyFs._user) window._btnToastVal("גודל כתב: " + fs + "%"); applyFs._user = false; }
      applyFs();
      ov.querySelector("#lux-tr-fplus").addEventListener("click", function () { fs = Math.min(200, luxFsNow(fs) + 10); applyFs._user = true; applyFs(); });
      ov.querySelector("#lux-tr-fminus").addEventListener("click", function () { fs = Math.max(60, luxFsNow(fs) - 10); applyFs._user = true; applyFs(); });
      ov.querySelector(".lux-sel-close").addEventListener("click", function () { luxModalClose("lux-track-reader"); });
      var doneBtn = ov.querySelector("#lux-tr-done");
      // היום שהקורא מציג — הלחיצה נקשרת אליו גם אם הקורא נשאר פתוח אחרי חצות (census א49ב)
      var openDay = todayStr();
      if (trackState(key).last === openDay) { doneBtn.classList.add("lux-tr-done-on"); doneBtn.textContent = "✓ הושלם היום"; }
      doneBtn.addEventListener("click", function () {
        // לחיצה שנייה מבטלת את הסימון של היום
        if (trackState(key).last === openDay) {
          unmarkDone(key, openDay);
          doneBtn.classList.remove("lux-tr-done-on");
          doneBtn.textContent = "✓ סיימתי להיום";
          if (typeof window.showToast === "function") {
            window.showToast("הסימון בוטל — אפשר לסמן שוב בכל עת", "info", 2200);
          }
          renderCards();
          return;
        }
        var s = markDone(key, openDay);
        doneBtn.classList.add("lux-tr-done-on");
        doneBtn.textContent = "✓ הושלם היום";
        luxConfetti();
        if (typeof window.showToast === "function") {
          window.showToast(tr.icon + " כל הכבוד! רצף " + tr.he + ": " + s.streak + " ימים 🔥", "success", 3000);
        }
        renderCards();
      });
      getCalendars(function (map) {
        var item = map && map[tr.title];
        if (!item || !item.ref) {
          area.innerHTML = '<p style="text-align:center;color:#b45309;padding:2rem;">לא הצלחנו לטעון את הלימוד של היום.<br>בדקו את החיבור ונסו שוב.</p>';
          // הכותרת לא נשארת "טוען..." אחרי השגיאה (census א44)
          ov.querySelector("#lux-tr-ref").textContent = "הלימוד לא נטען";
          return;
        }
        ov.querySelector("#lux-tr-ref").textContent = item.he || item.ref;
        var renderParas = function (paras) {
          if (!paras) {
            area.innerHTML = '<p style="text-align:center;color:#b45309;padding:2rem;">לא הצלחנו לטעון את הטקסט כעת.</p>';
            return;
          }
          area.innerHTML = paras.map(function (p) { return '<p class="lux-sel-para">' + p + "</p>"; }).join("");
          area.scrollTop = 0;
        };
        // תניא — מביאים את השיעור היומי המלא, לא רק את סעיף הפתיחה
        if (key === "tanya") fetchTanyaPortion(item, renderParas);
        else fetchText(item.ref, renderParas);
      });
    }
    window.luxOpenTrack = openTrack;

    /* כרטיסי המסלולים בדף הראשי */
    function renderCards() {
      var row = document.getElementById("lux-tracks-row");
      if (!row) return;
      row.querySelectorAll(".lux-track-card").forEach(function (c) {
        var key = c.getAttribute("data-track");
        var s = trackState(key);
        var badge = c.querySelector(".lux-tc-badge");
        var done = s.last === todayStr();
        var st = liveStreak(s);
        badge.textContent = done ? "✓ הושלם היום" : (st > 1 ? "🔥 " + st + " ימים" : "מחכה לך");
        badge.classList.toggle("lux-tc-done", done);
      });
    }
    function injectRow() {
      if (document.getElementById("lux-tracks-row")) return;
      var main = document.getElementById("main-content");
      var nav = main ? main.querySelector("nav") : null;
      if (!main || !nav) return;
      var row = document.createElement("section");
      row.id = "lux-tracks-row";
      row.innerHTML =
        '<h3 class="lux-tracks-title">📚 הלימוד היומי שלי</h3>' +
        '<div class="lux-tracks-grid">' +
        TRACKS.map(function (t) {
          return '<button type="button" class="lux-track-card" data-track="' + t.key + '" style="--tc:' + t.color + ';">' +
            '<span class="lux-tc-icon">' + t.icon + "</span>" +
            '<span class="lux-tc-name">' + esc(t.he) + "</span>" +
            '<span class="lux-tc-ref" data-ref-for="' + t.title + '">·</span>' +
            '<span class="lux-tc-badge">·</span>' +
          "</button>";
        }).join("") +
        "</div>";
      nav.insertAdjacentElement("beforebegin", row);
      row.querySelectorAll(".lux-track-card").forEach(function (c) {
        c.addEventListener("click", function () { openTrack(c.getAttribute("data-track")); });
      });
      renderCards();
      getCalendars(function (map) {
        if (!map) return;
        row.querySelectorAll(".lux-tc-ref").forEach(function (el) {
          var item = map[el.getAttribute("data-ref-for")];
          if (item && item.he) el.textContent = item.he;
        });
      });
    }
    injectRow();
    setTimeout(injectRow, 2500);
  });

  /* ── 44. סדר לימוד אישי — הספר שבחרתם, מחולק לימים לפי הקצב שלכם ── */
  safe("studyPlan", function () {
    var KEY = "lux_study_plans_v1";
    /* קטלוג — ספרים מהאתר עם מבנה פרקים ידוע ב-Sefaria.
       min = הערכת דקות לימוד ליחידה אחת (פרק/סימן/פרשה) */
    var SPD = {"bih1":[["בראשית","Bereshit"],["נח","Noach"],["לך לך","Lech Lecha"],["וירא","Vayera"],["חיי שרה","Chayei Sara"],["תולדות","Toldot"],["ויצא","Vayetzei"],["וישלח","Vayishlach"],["וישב","Vayeshev"],["חנוכה","Chanukah"],["מקץ","Miketz"],["ויגש","Vayigash"],["ויחי","Vayechi"],["שמות","Shemot"],["וארא","Vaera"],["בא","Bo"],["בשלח","Beshalach"],["יתרו","Yitro"],["משפטים","Mishpatim"],["תרומה","Terumah"],["תצוה","Tetzaveh"],["כי תשא","Ki Tisa"],["ויקהל","Vayakhel"],["פקודי","Pekudei"],["ויקרא","Vayikra"],["צו","Tzav"],["שמיני","Shmini"],["תזריע-מצורע","Tazria Metzora"],["אחרי-קדושים","Achrei Mot Kedoshim"],["אמור","Emor"],["בהר-בחקותי","Behar Bechukotai"],["במדבר","Bamidbar"],["נשא","Nasso"],["בהעלותך","Beha'alotcha"],["שלח","Sh'lach"],["קרח","Korach"],["חקת","Chukat"],["בלק","Balak"],["פינחס","Pinchas"],["מטות","Matot"],["מסעי","Masei"],["דברים","Devarim"],["ואתחנן","Vaetchanan"],["עקב","Eikev"],["ראה","Re'eh"],["שופטים","Shoftim"],["כי תצא","Ki Teitzei"],["כי תבוא","Ki Tavo"],["נצבים","Nitzavim"],["וילך","Vayeilech"],["האזינו","Ha'Azinu"],["וזאת הברכה","V'Zot HaBerachah"]],"bih2":[["בראשית","Bereshit"],["נח","Noach"],["לך לך","Lech Lecha"],["וירא","Vayera"],["חיי שרה","Chayei Sara"],["תולדות","Toldot"],["ויצא","Vayetzei"],["וישלח","Vayishlach"],["וישב","Vayeshev"],["מקץ","Miketz"],["ויגש","Vayigash"],["ויחי","Vayechi"],["שמות","Shemot"],["וארא","Vaera"],["בא","Bo"],["בשלח","Beshalach"],["יתרו","Yitro"],["משפטים","Mishpatim"],["תרומה","Terumah"],["תצוה","Tetzaveh"],["כי תשא","Ki Tisa"],["ויקהל","Vayakhel"],["פקודי","Pekudei"],["ויקרא","Vayikra"],["צו","Tzav"],["שמיני","Shmini"],["תזריע","Tazria"],["מצורע","Metzora"],["אחרי מות","Achrei Mot"],["קדושים","Kedoshim"],["אמור","Emor"],["בהר-בחקותי","Behar Bechukotai"],["נשא","Nasso"],["בהעלותך","Beha'alotcha"],["שלח","Sh'lach"],["קרח","Korach"],["חקת","Chukat"],["בלק","Balak"],["פינחס","Pinchas"],["מטות","Matot"],["מסעי","Masei"],["ואתחנן","Vaetchanan"],["עקב","Eikev"],["ראה","Re'eh"],["שופטים","Shoftim"],["כי תצא","Ki Teitzei"],["כי תבוא","Ki Tavo"]],"mishnah":[["ברכות","Mishnah Berakhot",9],["פאה","Mishnah Peah",8],["דמאי","Mishnah Demai",7],["כלאים","Mishnah Kilayim",9],["שביעית","Mishnah Sheviit",10],["תרומות","Mishnah Terumot",11],["מעשרות","Mishnah Maasrot",5],["מעשר שני","Mishnah Maaser Sheni",5],["חלה","Mishnah Challah",4],["ערלה","Mishnah Orlah",3],["ביכורים","Mishnah Bikkurim",4],["שבת","Mishnah Shabbat",24],["עירובין","Mishnah Eruvin",10],["פסחים","Mishnah Pesachim",10],["שקלים","Mishnah Shekalim",8],["יומא","Mishnah Yoma",8],["סוכה","Mishnah Sukkah",5],["ביצה","Mishnah Beitzah",5],["ראש השנה","Mishnah Rosh Hashanah",4],["תענית","Mishnah Ta'anit",4],["מגילה","Mishnah Megillah",4],["מועד קטן","Mishnah Moed Katan",3],["חגיגה","Mishnah Chagigah",3],["יבמות","Mishnah Yevamot",16],["כתובות","Mishnah Ketubot",13],["נדרים","Mishnah Nedarim",11],["נזיר","Mishnah Nazir",9],["סוטה","Mishnah Sotah",9],["גיטין","Mishnah Gittin",9],["קידושין","Mishnah Kiddushin",4],["בבא קמא","Mishnah Bava Kamma",10],["בבא מציעא","Mishnah Bava Metzia",10],["בבא בתרא","Mishnah Bava Batra",10],["סנהדרין","Mishnah Sanhedrin",11],["מכות","Mishnah Makkot",3],["שבועות","Mishnah Shevuot",8],["עדויות","Mishnah Eduyot",8],["עבודה זרה","Mishnah Avodah Zarah",5],["אבות","Pirkei Avot",6],["הוריות","Mishnah Horayot",3],["זבחים","Mishnah Zevachim",14],["מנחות","Mishnah Menachot",13],["חולין","Mishnah Chullin",12],["בכורות","Mishnah Bekhorot",9],["ערכין","Mishnah Arakhin",9],["תמורה","Mishnah Temurah",7],["כריתות","Mishnah Keritot",6],["מעילה","Mishnah Meilah",6],["תמיד","Mishnah Tamid",7],["מדות","Mishnah Middot",5],["קינים","Mishnah Kinnim",3],["כלים","Mishnah Kelim",30],["אהלות","Mishnah Oholot",18],["נגעים","Mishnah Negaim",14],["פרה","Mishnah Parah",12],["טהרות","Mishnah Tahorot",10],["מקואות","Mishnah Mikvaot",10],["נדה","Mishnah Niddah",10],["מכשירין","Mishnah Makhshirin",6],["זבים","Mishnah Zavim",5],["טבול יום","Mishnah Tevul Yom",4],["ידים","Mishnah Yadayim",4],["עוקצין","Mishnah Oktzin",3]],"midot":[["הקדמה","Introduction"],["הקדמה שניה","Second Introduction"],["אמת (א)","Truth, Part I"],["אמת (ב)","Truth, Part II"],["הכנסת אורחים (א)","Hospitality, Part I"],["הכנסת אורחים (ב)","Hospitality, Part II"],["אהבה (א)","Love, Part I"],["אהבה (ב)","Love, Part II"],["אמונה (א)","Faith, Part I"],["אמונה (ב)","Faith, Part II"],["אכילה (א)","Eating, Part I"],["אכילה (ב)","Eating, Part II"],["אלמן (א)","A Widower, Part I"],["אלמן (ב)","A Widower, Part II"],["ארץ ישראל (ב)","The Land of Israel, Part II"],["אבידה","Lost Objects"],["בנים (א)","Children, Part I"],["בנים (ב)","Children, Part II"],["בית (א)","A House, Part I"],["בית (ב)","A House, Part II"],["בושה","Embarrassment; Modesty"],["בגדים (א)","Clothing, Part I"],["בגדים (ב)","Clothing, Part II"],["בטחון (א)","Trust in God, Part I"],["בטחון (ב)","Trust in God, Part II"],["בשורה (א)","Tidings, Part I"],["בשורה (ב)","Tidings, Part II"],["ברכה","Blessing"],["בכייה","Crying"],["גאוה","Haughtiness"],["גניבה וגזילה (א)","Theft and Robbery, Part I"],["גניבה וגזילה (ב)","Theft and Robbery, Part II"],["דעת (א)","Knowledge of God, Part I"],["דעת (ב)","Knowledge of God, Part II"],["דרך (א)","Traveling, Part I"],["דרך (ב)","Traveling, Part II"],["דיין","A Judge"],["המתקת דין (א)","Mitigating Judgment, Part I"],["המתקת דין (ב)","Mitigating Judgment, Part II"],["התבודדות (א)","Seclusion, Part I"],["התבודדות (ב)","Seclusion, Part II"],["הרהורים (א)","Improper Thoughts, Part I"],["הרהורים (ב)","Improper Thoughts, Part II"],["התנשאות (א)","Prestige and Importance, Part I"],["התנשאות (ב)","Prestige and Importance, Part II"],["הצלחה (א)","Success and Prosperity, Part I"],["הצלחה (ב)","Success and Prosperity, Part II"],["הריון (א)","Conception; Pregnancy, Part I"],["הריון (ב)","Conception; Pregnancy, Part II"],["הוראה","Instruction"],["ודוי דברים","Confession"],["ותרן","Easygoing"],["זיפן","A Fraud"],["זכות אבות (א)","Ancestral Merit, Part I"],["זכות אבות (ב)","Ancestral Merit, Part II"],["זכירה","Memory"],["זקנים","Elders"],["זריזות","Zealousness"],["חלום (א)","Dreams, Part I"],["חלום (ב)","Dreams, Part II"],["חן (א)","Grace, Part I"],["חן (ב)","Grace, Part II"],["חנפה (א)","Flattery, Part I"],["חנפה (ב)","Flattery, Part II"],["חקירה","Philosophical Investigation"],["חדושין דאוריתא","Original Torah; Sights"],["חיתון","Marriage"],["טבע","Nature"],["טלטול","Wandering"],["טהרה","Purity"],["ישועה","Salvation and Miracles"],["יראה (א)","Fear of God, Part I"],["יראה (ב)","Fear of God, Part II"],["יחוס","Distinguished Ancestry"],["כבוד (א)","Honor and Respect, Part I"],["כבוד (ב)","Honor and Respect, Part II"],["כעס","Anger"],["כישוף","Sorcery"],["לימוד (א)","Torah Study, Part I"],["לימוד (ב)","Torah Study, Part II"],["לשון הרע (א)","Slander, Part I"],["לשון הרע (ב)","Slander, Part II"],["ליצנות","Derision and Mockery"],["מריבה (א)","Conflict and Strife, Part I"],["מריבה (ב)","Conflict and Strife, Part II"],["ממון (א)","Money, Part I"],["ממון (ב)","Money, Part II"],["מפלת (א)","Miscarriage, Part I"],["מפלת (ב)","Miscarriage, Part II"],["מסור","An Informer"],["משקה","Alcohol"],["משיח","The Messiah"],["מוהל","A Circumciser"],["מפורסם","Fame"],["ניאוף (א)","Immoral Behavior, Part I"],["ניאוף (ב)","Immoral Behavior, Part II"],["נדה (א)","Menstruation, Part I"],["נדה (ב)","Menstruation, Part II"],["נפילה (א)","A Fall, Part I"],["נפילה (ב)","A Fall, Part II"],["ניבול פה","Obscene Language"],["נהנה מאחרים (א)","Benefitting from Others, Part I"],["נהנה מאחרים (ב)","Benefitting from Others, Part II"],["נגינה","Song"],["ניסיון","A Test"],["נר תמיד","An Eternal Flame"],["ספירת העומר","Counting the Omer"],["סוד","Mysteries"],["ספר","A Holy Book"],["סגולה","A Divine Remedy"],["ענוה (א)","Humility, Part I"],["ענוה (ב)","Humility, Part II"],["עצבות (א)","Depression, Part I"],["עצבות (ב)","Depression, Part II"],["עצירות","Constipation"],["עבירה","Sin"],["עצלות","Laziness"],["עונש","Punishment"],["עצה","Advice"],["עזות (א)","Arrogance, Part I"],["עזות (ב)","Arrogance, Part II"],["פחד (א)","Fear, Part I"],["פחד (ב)","Fear, Part II"],["פדיון שבויים (א)","Redeeming Captives, Part I"],["פדיון שבויים (ב)","Redeeming Captives, Part II"],["פרישות","Abstinence"],["פוסק","Halakhic Codifiers"],["צדקה (א)","Charity, Part I"],["צדקה (ב)","Charity, Part II"],["צדיק (א)","A Righteous Person, Part I"],["צדיק (ב)","A Righteous Person, Part II"],["קללה (א)","A Curse, Part I"],["קללה (ב)","A Curse, Part II"],["קליפה (א)","Forces of Evil, Part I"],["קליפה (ב)","Forces of Evil, Part II"],["קנאה","Envy and Jealousy"],["קרי (א)","A Seminal Emission, Part I"],["קרי (ב)","A Seminal Emission, Part II"],["קשוי לילד","Difficulty in Childbirth"],["הרחקת רשעים (א)","Distancing the Wicked, Part I"],["הרחקת רשעים (ב)","Distancing the Wicked, Part II"],["רחמנות (א)","Compassion and Mercy, Part I"],["רחמנות (ב)","Compassion and Mercy, Part II"],["ראיה","Vision"],["רפואה","Healing"],["שמחה (א)","Joy and Happiness, Part I"],["שמחה (ב)","Joy and Happiness, Part II"],["שכרות (א)","Drunkenness, Part I"],["שכרות (ב)","Drunkenness, Part II"],["שרים","Public Officials"],["שוחד","Bribery"],["שלום","Peace"],["שבועה","Oaths"],["שבת","The Sabbath"],["שינה","Sleep"],["שוחט","A Ritual Slaughterer"],["תשובה (א)","Repentance, Part I"],["תשובה (ב)","Repentance, Part II"],["תוכחה (א)","Rebuke, Part I"],["תוכחה (ב)","Rebuke, Part II"],["תפילה (א)","Prayer, Part I"],["תפילה (ב)","Prayer, Part II"]],"kedushat":[["בראשית","Genesis, Bereshit"],["נח","Genesis, Noach"],["לך לך","Genesis, Lech Lecha"],["וירא","Genesis, Vayera"],["חיי שרה","Genesis, Chayei Sara"],["תולדות","Genesis, Toldot"],["ויצא","Genesis, Vayetzei"],["וישלח","Genesis, Vayishlach"],["וישב","Genesis, Vayeshev"],["מקץ","Genesis, Miketz"],["ויגש","Genesis, Vayigash"],["ויחי","Genesis, Vayechi"],["שמות","Exodus, Shemot"],["וארא","Exodus, Vaera"],["בא","Exodus, Bo"],["בשלח","Exodus, Beshalach"],["יתרו","Exodus, Yitro"],["משפטים","Exodus, Mishpatim"],["תרומה","Exodus, Terumah"],["תצוה","Exodus, Tetzaveh"],["כי תשא","Exodus, Ki Tisa"],["ויקהל","Exodus, Vayakhel"],["פקודי","Exodus, Pekudei"],["ויקרא","Leviticus, Vayikra"],["צו","Leviticus, Tzav"],["שמיני","Leviticus, Shemini"],["תזריע","Leviticus, Tazria"],["מצורע","Leviticus, Metzora"],["אחרי מות","Leviticus, Achrei Mot"],["קדושים","Leviticus, Kedoshim"],["אמור","Leviticus, Emor"],["בהר","Leviticus, Behar"],["בחוקותי","Leviticus, Bechukotai"],["במדבר","Numbers, Bamidbar"],["נשא","Numbers, Naso"],["בהעלותך","Numbers, Beha'alotcha"],["שלח","Numbers, Sh'lach"],["קרח","Numbers, Korach"],["חוקת","Numbers, Chukat"],["בלק","Numbers, Balak"],["פינחס","Numbers, Pinchas"],["מטות","Numbers, Matot"],["מסעי","Numbers, Masei"],["דברים","Deuteronomy, Devarim"],["ואתחנן","Deuteronomy, Vaetchanan"],["עקב","Deuteronomy, Eikev"],["ראה","Deuteronomy, Re'eh"],["שופטים","Deuteronomy, Shoftim"],["כי תצא","Deuteronomy, Ki Teitzei"],["כי תבוא","Deuteronomy, Ki Tavo"],["נצבים","Deuteronomy, Nitzavim"],["וילך","Deuteronomy, Vayeilech"],["האזינו","Deuteronomy, Ha'Azinu"],["וזאת הברכה","Deuteronomy, V'Zot HaBerachah"]],"noam":[["בראשית","Sefer Bereshit, Bereshit"],["נח","Sefer Bereshit, Noach"],["לך לך","Sefer Bereshit, Lech Lecha"],["וירא","Sefer Bereshit, Vayera"],["חיי שרה","Sefer Bereshit, Chayye Sara"],["תולדות","Sefer Bereshit, Toldot"],["ויצא","Sefer Bereshit, Vayetzei"],["וישלח","Sefer Bereshit, Vayishlach"],["וישב","Sefer Bereshit, Vayeshev"],["מקץ","Sefer Bereshit, Miketz"],["ויגש","Sefer Bereshit, Vayigash"],["ויחי","Sefer Bereshit, Vayechi"],["שמות","Sefer Shemot, Shemot"],["וארא","Sefer Shemot, Vaera"],["בא","Sefer Shemot, Bo"],["בשלח","Sefer Shemot, Beshalach"],["יתרו","Sefer Shemot, Yitro"],["משפטים","Sefer Shemot, Mishpatim"],["תרומה","Sefer Shemot, Terumah"],["תצוה","Sefer Shemot, Tetzaveh"],["כי תשא","Sefer Shemot, Ki Tisa"],["פקודי","Sefer Shemot, Pekudei"],["ויקרא","Sefer Vayikra, Vayikra"],["צו","Sefer Vayikra, Tzav"],["שמיני","Sefer Vayikra, Shmini"],["תזריע","Sefer Vayikra, Tazria"],["מצורע","Sefer Vayikra, Metzora"],["אחרי מות","Sefer Vayikra, Acharei Mot"],["קדושים","Sefer Vayikra, Kedoshim"],["אמור","Sefer Vayikra, Emor"],["בהר","Sefer Vayikra, Behar"],["בחוקתי","Sefer Vayikra, Bechukotai"],["במדבר","Sefer Bamidbar, Bamidbar"],["נשא","Sefer Bamidbar, Nasso"],["בהעלותך","Sefer Bamidbar, Beha'alotcha"],["שלח","Sefer Bamidbar, Sh'lach"],["קרח","Sefer Bamidbar, Korach"],["חקת","Sefer Bamidbar, Chukat"],["בלק","Sefer Bamidbar, Balak"],["פנחס","Sefer Bamidbar, Pinchas"],["מטות","Sefer Bamidbar, Matot"],["מסעי","Sefer Bamidbar, Masei"],["דברים","Sefer Devarim, Devarim"],["ואתחנן","Sefer Devarim, Vaetchanan"],["עקב","Sefer Devarim, Eikev"],["ראה","Sefer Devarim, Re'eh"],["שופטים","Sefer Devarim, Shoftim"],["כי תצא","Sefer Devarim, Ki Teitzei"],["כי תבוא","Sefer Devarim, Ki Tavo"],["האזינו","Sefer Devarim, Ha'Azinu"]],"menorat":[["פיוט","Piyyut"],["הקדמה","Introduction"],["א; פרק הצדקה","i; On Charity"],["תפילה","ii; On Prayer, Prayer"],["תפילה בבית הכנסת","ii; On Prayer, Prayer in the Synagogue"],["נטילת ידים","ii; On Prayer, Washing"],["ציצית","ii; On Prayer, Tzitzit"],["תפילין","ii; On Prayer, Tefillin"],["סדר מאה ברכות","ii; On Prayer, Hundred Berakhot"],["ענין שליח צבור","ii; On Prayer, Chazzan"],["קדיש","ii; On Prayer, Kaddish"],["שמע","ii; On Prayer, Shema"],["עמידה","ii; On Prayer, Amidah"],["סדר י\\\"ח ברכות","ii; On Prayer, Order of Amidah"],["ברכת כהנים","ii; On Prayer, Birkat Kohanim"],["נפילת אפים","ii; On Prayer, Tachanun"],["קריאת התורה","ii; On Prayer, Torah Reading"],["מנחה","ii; On Prayer, Mincha"],["תפילת ערבית","ii; On Prayer, Arvit"],["קריאת שמע על המיטה","ii; On Prayer, Bedtime Shema"],["תפילות של שבת","ii; On Prayer, Shabbat Prayers"],["הבדלה","ii; On Prayer, Havdalah"],["ראש חודש","ii; On Prayer, Rosh Chodesh"],["ברכת הלבנה","ii; On Prayer, Kiddush Levanah"],["חנוכה","ii; On Prayer, Chanukah"],["פורים","ii; On Prayer, Purim"],["בענין הגעלת הכלים","ii; On Prayer, Pesach, i"],["בענין בדיקת החמץ","ii; On Prayer, Pesach, ii"],["בענין יום ארבעה עשר","ii; On Prayer, Pesach, iii"],["בענין דברים שעוברין בפסח","ii; On Prayer, Pesach, iv"],["בענין לישת המצה","ii; On Prayer, Pesach, v"],["בענין איסור מלאכה","ii; On Prayer, Pesach, vi"],["בענין המלאכות המותרות בחול המועד","ii; On Prayer, Pesach, vii"],["בענין תפלות ימי החג וסדר ליל פסח","ii; On Prayer, Pesach, viii"],["סדר ספירת העומר","ii; On Prayer, Sefirat HaOmer"],["שבועות","ii; On Prayer, Shavuot"],["הלכות התעניות","ii; On Prayer, Fasts"],["בענין הגשמים","ii; On Prayer, Drought Relief"],["תענית יחיד","ii; On Prayer, Individual Fasts"],["מאורעות שאירעו לאבותינו","ii; On Prayer, Matters that Occurred to our Forefathers"],["הלכות תשעה באב","ii; On Prayer, Tisha BeAv"],["תיקון האשמורות","ii; On Prayer, Selichot"],["ראש השנה","ii; On Prayer, Rosh Hashanah"],["יום כיפור","ii; On Prayer, Yom Kippur"],["סוכות","ii; On Prayer, Sukkot"],["הלכות אתרוג והדס וערבה","ii; On Prayer, The Four Species"],["לולב","ii; On Prayer, Lulav"],["תפילות חג הסוכות","ii; On Prayer, Sukkot Prayers"],["הוספות","ii; On Prayer, Addenda"],["מעלת התשובה","iii; On Repentance, The Quality of Repentance"],["ענין הייסורין","iii; On Repentance, On Afflictions"],["כח התשובה","iii; On Repentance, The Power of Repentance"],["סבות התשובה וכלליה","iii; On Repentance, Incentives of Repentance"],["כיצד היא התשובה","iii; On Repentance, What is Repentance"],["מעלת בעל תשובה","iii; On Repentance, The Quality of the Repenter"],["מרגניתא דר' מאיר","iii; On Repentance, Marganita deRabbi Meir"],["זכיות ועברות","iii; On Repentance, Merits and Transgressions"],["סדר התשובה","iii; On Repentance, Order of Teshuvah"],["הלכות תשובה","iii; On Repentance, Laws of Teshuvah"],["מעשיות בצדיקים קדושים","iii; On Repentance, Tales of the Righteous"],["ענין התוכחות","iii; On Repentance, Reprovement"],["מעלות הענווה ומידות העניו","iv; On Humility, Its Attributes"],["הדברים המביאין לידי ענוה","iv; On Humility, Developing Humility"],["דרכי הענווה","iv; On Humility, Its Habits"],["הגאווה וכתותיה","iv; On Humility, Haughtiness and its Subclasses"],["גדולה ענוה","iv; On Humility, Great is Humility"],["יהירות","iv; On Humility, Arrogance"],["לימוד תורה","v; On Fixed Hours of Study, Torah Study"],["התורה אומן למעשה בראשית","v; On Fixed Hours of Study, Torah is an Architect of Creation"],["התורה וישראל","v; On Fixed Hours of Study, Torah and the Jewish People"],["כתר התורה","v; On Fixed Hours of Study, The Crown Torah"],["מאור התורה","v; On Fixed Hours of Study, The Light of Torah"],["רפואת התורה","v; On Fixed Hours of Study, The Healing of Torah"],["עץ החיים","v; On Fixed Hours of Study, Tree of Life"],["חייב אדם למסור את נפשו על התורה","v; On Fixed Hours of Study, Dedication to Torah"],["עניין ביטול תורה ועונשו","v; On Fixed Hours of Study, Bitul Torah"],["שכר העוסק בתורה","v; On Fixed Hours of Study, Its Reward"],["סילוקן של צדיקים","v; On Fixed Hours of Study, Death of the Righteous"],["לימוד התורה ביום ובלילה","v; On Fixed Hours of Study, Torah Study by Day and by Night"],["יפה תורה עם מלאכה","v; On Fixed Hours of Study, Excellent is Torah Combined with a Worldly Occupation"],["כוונת תלמוד תורה לשמה","v; On Fixed Hours of Study, Torah for its Own Sake"],["צריך אדם לחזר אחר התורה","v; On Fixed Hours of Study, Seeking Torah"],["תורה ודרך ארץ","v; On Fixed Hours of Study, Torah and Derekh Eretz"],["ענין ספר תורה","v; On Fixed Hours of Study, Sefer Torah"],["ענין מתן תורה","v; On Fixed Hours of Study, Giving of the Torah"],["ענין עם הארץ","v; On Fixed Hours of Study, Ignorant People"],["כל מי שיודע תורה חייב ללמדה","v; On Fixed Hours of Study, The Duty to Teach Torah"],["דרכי הרב ותלמידיו","v; On Fixed Hours of Study, Teacher Pupil Relationship"],["כבוד תלמידי חכמים ועניין נדוי","v; On Fixed Hours of Study, Honoring the Sages"],["חמש מעלות לעוסק בתורה","v; On Fixed Hours of Study, Five attributes of the Torah scholar"],["גדולה תורה","v; On Fixed Hours of Study, Great is Torah"],["לימוד המצות ע\\\"מ לעשותן וללמדן","vi; On the Commandments, Study in order to keep and teach"],["המצות וישראל","vi; On the Commandments, The commandments and Israel"],["מאהבת ישראל במצות מוסרין נפשם עליהן","vi; On the Commandments, Dedication and sacrifice"],["א' בחריצות וזריזות","vi; On the Commandments, On their fulfilment, i"],["ב' באזהרה מבטול מצות עשה","vi; On the Commandments, On their fulfilment, ii"],["ג' בזריזות להקדים למצוה בבואה","vi; On the Commandments, On their fulfilment, iii"],["ד' להגדיל ולהאדיר את המצות","vi; On the Commandments, On their fulfilment, iv"],["ה' בהידור המצוה","vi; On the Commandments, On their fulfilment, v"],["ו' לקיים המצוה באיברים ובהרגשות","vi; On the Commandments, On their fulfilment, vi"],["ז' בכוונת עשיית המצוה","vi; On the Commandments, On their fulfilment, vii"],["ח' בעשיית המצוה מממון היתר","vi; On the Commandments, On their fulfilment, viii"],["ט' במצות הנוהגות בנשים ובקטנים","vi; On the Commandments, On their fulfilment, ix"],["י' במצות שהן מדברי סופרים","vi; On the Commandments, On their fulfilment, x"],["א' בדבר שכולל כל הברכות","vi; On the Commandments, Order of blessings, i"],["ב' ברכת הלחם והזימון וברכת המזון","vi; On the Commandments, Order of blessings, ii"],["ג' בדברים שמברכין עליהם בורא מיני מזונות","vi; On the Commandments, Order of blessings, iii"],["ד' בדברים שמברכין עליהם שהכל נהיה בדברו","vi; On the Commandments, Order of blessings, iv"],["ה' בדברים שמברכין עליהם בורא פרי האדמה","vi; On the Commandments, Order of blessings, v"],["ו' בדברים שמברכין עליהם בורא פרי העץ","vi; On the Commandments, Order of blessings, vi"],["ז' בדברים שבאים בתוך הסעודה מחמת הסעודה","vi; On the Commandments, Order of blessings, vii"],["ח' בברכות שמברכין על כל ריח מיני בשמים","vi; On the Commandments, Order of blessings, viii"],["ט' בברכות שמברכין על השמועות ועל ראיות העין והשבח וההודאה","vi; On the Commandments, Order of blessings, ix"],["י' בברכות שמברכין על הדברים שאין להם זמן ידוע","vi; On the Commandments, Order of blessings, x"],["הלכות מילה","vi; On the Commandments, Laws of circumcision"],["גדולה מילה","vi; On the Commandments, Great is circumcision"],["ברכת אירוסין","vi; On the Commandments, Betrothal blessing"],["הלכות פדיון הבן","vi; On the Commandments, Laws of redeeming the firstborn"],["הלכות מזוזה","vi; On the Commandments, Laws of mezuzah"],["הלכות אונן","vi; On the Commandments, Laws of onen"],["הלכות אבל","vi; On the Commandments, Laws of mourning"],["דין ההספד","vi; On the Commandments, The eulogy"],["אין מצטערין יותר מדאי","vi; On the Commandments, Not to grieve excessively"],["עירובי חצרות ותבשילין","vi; On the Commandments, Eruvin"],["הלכות חלה","vi; On the Commandments, Laws of Challah"],["ברכת מעקה","vi; On the Commandments, Parapet blessing"],["גדולת גמילות חסדים א","vii; On Acts of Mercy, Great is Kindness I"],["ביקור חולים","vii; On Acts of Mercy, Visiting the Sick"],["תשובת החולה","vii; On Acts of Mercy, The Vidduy"],["הספד המת","vii; On Acts of Mercy, Eulogizing the dead"],["גדולה גמילות חסדים ב","vii; On Acts of Mercy, Great is Kindness II"],["שמור שבת","viii; On the Observance of Sabbath and Holy Days, Observing Shabbat"],["ברית שבת","viii; On the Observance of Sabbath and Holy Days, The covenant of Shabbat"],["עונג שבת","viii; On the Observance of Sabbath and Holy Days, Oneg Shabbat"],["כבוד שבת","viii; On the Observance of Sabbath and Holy Days, Honor the Shabbat"],["גדולה שבת","viii; On the Observance of Sabbath and Holy Days, Great is Shabbat"],["חגים","viii; On the Observance of Sabbath and Holy Days, Holidays"],["הוספה","Addendum"],["גדולת כיבוד אב ואם","ix; On the Honoring of Parents, Great is honoring one's parents"],["פרטי הכבוד","ix; On the Honoring of Parents, The ways of honoring"],["כיבוד אב ואם ולימוד המוסר","ix; On the Honoring of Parents, Morals in honoring one's parents"],["עד היכן כיבוד אב ואם","ix; On the Honoring of Parents, The extent of honoring one's parents"],["זיווגו של אדם; הכרח או בחירה","x; On Marriage, One's match; fate or choice"],["כמה טובה אשה טובה","x; On Marriage, How great is a great wife"],["מידות האשה הטובה","x; On Marriage, The virtues of great wife"],["כבוד האשה","x; On Marriage, Honoring a wife"],["לישא בת טובים","x; On Marriage, Marriage and lineage"],["המזנה על אשתו כעובד ע\\\"ז","x; On Marriage, One who commits adultery is likened to an idolater"],["קשה הוא הזנות","x; On Marriage, The severity of sexual immorality"],["לישא אשה הגונה בימי הבחרות","x; On Marriage, Marrying a suitable wife while young"],["מידות האשה הצנועה","x; On Marriage, The virtues of a modest woman"],["א' ע\\\"פ הראב\\\"ד ומקצת דעות אחרות","x; On Marriage, Communion with one's wife, i According to the Raavad"],["ב' ע\\\"פ הרמב\\\"ן","x; On Marriage, Communion with one's wife, ii According to the Ramban"],["ענין מוסר הבן","xi; On the Education of Children, Discipline a son"],["המייסר את בנו מחכימו","xi; On the Education of Children, He who disciplines his son makes him wise"],["מוסר של אהבה","xi; On the Education of Children, Chastisement of love"],["הצלת בנים לאבות","xi; On the Education of Children, Extrication of fathers by sons"],["דברים שאדם חייב לעשות לבנו","xi; On the Education of Children, Commandment a father must fulfill towards his son"],["חייב הקהל לשכור מלמדי תינוקות","xi; On the Education of Children, The community must hire teachers"],["ישתדל אדם ללמד תורה לבנו","xi; On the Education of Children, One must teach his son Torah"],["אהבת הבנים","xi; On the Education of Children, Love of a father to his sons"],["גדולת הנושא ונותן באמונה","xii; On Upright Conduct in Business, Acting in business honestly"],["להתרחק מן הגזל","xii; On Upright Conduct in Business, Keeping away from theft"],["להתרחק מן האונאה","xii; On Upright Conduct in Business, Keeping away from fraud"],["להלוות לעני בשעת דחקו","xii; On Upright Conduct in Business, To loan the poor"],["לעולם ידבק אדם באומנות חשובה ונקייה","xii; On Upright Conduct in Business, Engaging in an honorable trade"],["מעלת הצדקה והדינין","xiii; On the Proper Administration of Justice, Great is justice"],["גדול המשפט","xiii; On the Proper Administration of Justice, Great is jurisprudence"],["מידות הדיין","xiii; On the Proper Administration of Justice, The qualities of a judge"],["גנאי הדיין שאינו הגון","xiii; On the Proper Administration of Justice, The disgrace of an unfit judge"],["להתרחק מן השוחד","xiii; On the Proper Administration of Justice, Keeping away from bribery"],["לישא משאן של ישראל","xiii; On the Proper Administration of Justice, To carry the load of the people"],["לעשות דין אחד לכל","xiii; On the Proper Administration of Justice, To carry out justice to all"],["למנות דיינים זקנים","xiii; On the Proper Administration of Justice, To appoint elderly judges"],["בשבח השמח בחלקו","xiv; On Contentment, To rejoices in one's lot"],["הצדיק והספוק במועט","xiv; On Contentment, To be satisfied with a little"],["מעלת הביטחון בהקב\\\"ה","xiv; On Contentment, Trusting God"],["מעשיות בחסידים ששמחו בחלקם","xiv; On Contentment, Accounts of the pious ones"],["שכר השמח בחלקו","xiv; On Contentment, The reward of he who rejoices in his lot"],["בענין הקנאה","xiv; On Contentment, On jealousy"],["בשבח המאריך אפו ואינו כועס","xv; On Equanimity, The praise of he who is slow to anger"],["כל הכועס חכמתו מסתלקת ממנו","xv; On Equanimity, He who becomes angry his wisdom departs from him"],["המרבה לכעוס עונו רב","xv; On Equanimity, The great sin of he who becomes angry regularly"],["בענין החנופה","xvi; On Avoidance of Flattery and Deception, On flattery"],["כתות החנפים","xvi; On Avoidance of Flattery and Deception, The classes of flatterers"],["דרכי החנפים","xvi; On Avoidance of Flattery and Deception, The ways of flatterers"],["קשה החנופה","xvi; On Avoidance of Flattery and Deception, The severity of flattery"],["הליצנות והלצים","xvi; On Avoidance of Flattery and Deception, On scoffing"],["קשה הליצנות","xvi; On Avoidance of Flattery and Deception, The severity of scoffing"],["בענין אהבת חבירו","xvii; On Love of Comrades and their Considerate Treatment, Loving one's fellow"],["קשה היא המחלוקת","xvii; On Love of Comrades and their Considerate Treatment, The severity of"],["קשה היא השנאה","xvii; On Love of Comrades and their Considerate Treatment, The severity of discord"],["אהבת הבריות","xvii; On Love of Comrades and their Considerate Treatment, Love of all people"],["להתחבר לטובים ולישרים","xvii; On Love of Comrades and their Considerate Treatment, Associating with the upright"],["מידות החבר הטוב והנאמן","xvii; On Love of Comrades and their Considerate Treatment, The qualities of a good friend"],["גרי הצדק וישראל שוין באהבה","xvii; On Love of Comrades and their Considerate Treatment, Loving the converts equally"],["חביבין הגרים","xvii; On Love of Comrades and their Considerate Treatment, Beloved are the converts"],["לכבד את חבירו","xvii; On Love of Comrades and their Considerate Treatment, Honoring one's friend"],["מות וחיים ביד לשון","xviii; On Cleanness of Speech, Death and life are in the power of the tongue"],["קשה לשון הרע","xviii; On Cleanness of Speech, The severity of slander"],["עונשו של לשון הרע","xviii; On Cleanness of Speech, The punishment of slander"],["כתות מספרי לשון הרע","xviii; On Cleanness of Speech, The classes of slanderers"],["מעלת השתיקה","xviii; On Cleanness of Speech, The greatness of silence"],["בכסוי הסוד וגלויו","xix; On Keeping a Friend's Secret, Keeping and revealing a secret"],["בענין הריב","xix; On Keeping a Friend's Secret, On disputes"],["כתות אנשי שקר","xix; On Keeping a Friend's Secret, Classes of treacherous men"],["יזהר אדם בשבועה","xix; On Keeping a Friend's Secret, Being diligent on vows"],["בענין דרך ארץ","xx; On Good Manners, On etiquette"],["א' דרך ארץ של תלמידי חכמים","xx; On Good Manners, i etiquette of Torah scholars"],["ב' דרך ארץ הראויה לזקנים","xx; On Good Manners, ii etiquette of elders"],["ג' דרך ארץ של אנשים","xx; On Good Manners, iii etiquette of men"],["ד' דרך ארץ של נשים","xx; On Good Manners, iv etiquette of women"],["ה' דרך ארץ בכלל ובפרט","xx; On Good Manners, v etiquette rules"],["דברים שהם מדרכי האמורי","xx; On Good Manners, Ways of the Amorite"],["דברים בדרך ארץ","xx; On Good Manners, More on etiquette"],["פתיחה","Chupat Eliyahu Rabbah, Forward"],["שער שלשה","Chupat Eliyahu Rabbah, Gate of Three"],["שער ארבעה","Chupat Eliyahu Rabbah, Gate of Four"],["שער חמשה","Chupat Eliyahu Rabbah, Gate of Five"],["שער ששה","Chupat Eliyahu Rabbah, Gate of Six"],["שער שבעה","Chupat Eliyahu Rabbah, Gate of Seven"],["שער שמונה","Chupat Eliyahu Rabbah, Gate of Eight"],["שער תשעה","Chupat Eliyahu Rabbah, Gate of Nine"],["שער עשרה","Chupat Eliyahu Rabbah, Gate of Ten"],["שער אחד עשר","Chupat Eliyahu Rabbah, Gate of Eleven"],["שער שנים עשר","Chupat Eliyahu Rabbah, Gate of Twelve"],["שער שלשה עשר","Chupat Eliyahu Rabbah, Gate of Thirteen"],["שער ארבעה עשר","Chupat Eliyahu Rabbah, Gate of Fourteen"],["שער חמשה עשר","Chupat Eliyahu Rabbah, Gate of Fifteen"],["אור עולם","Ohr Olam"],["אור גדול","Ohr Gadol"],["גדול השלום","Great is the peace"],["א' תשובת הר\\\"ר מאיר בענין הזיווגים","Addenda, i"],["ב' דברים שמנו חכמים במנין","Addenda, ii"],["ג' מדרש לעולם","Addenda, iii"]],"likutei":[["הקדמת המחבר","Author's Introduction"],["השכמת הבוקר","Orach Chaim, Laws of Morning Conduct"],["נטילת ידיים שחרית","Orach Chaim, Laws of Morning Hand Washing"],["ברכות השחר","Orach Chaim, Laws for Morning Blessings"],["ציצית","Orach Chaim, Laws of Fringes"],["תפילין","Orach Chaim, Laws of Phylacteries"],["קריאת שמע","Orach Chaim, Laws of Reciting Shema"],["תפילה","Orach Chaim, Laws of Prayer"],["נשיאת כפיים","Orach Chaim, Laws of Priestly Blessings"],["קריאת התורה","Orach Chaim, Laws of Reading the Torah"],["בית הכנסת","Orach Chaim, Laws of the Synagogue"],["ברכת הפירות","Orach Chaim, Laws of Blessings Over Fruit"],["שבת","Orach Chaim, Laws of the Sabbath"],["ראש חודש","Orach Chaim, Laws of the New Moon"],["פסח","Orach Chaim, Laws of Passover"],["שבועות","Orach Chaim, Laws of the Shavuot Festival"],["ראש השנה","Orach Chaim, Laws of the New Year"],["יום כיפור","Orach Chaim, Laws of the Day of Atonement"],["סוכה","Orach Chaim, Laws of the Festival of Booths"],["חנוכה","Orach Chaim, Laws of the Hannukah Festival"],["פורים","Orach Chaim, Laws of Purim"],["שחיטה","Yoreh Deah, Laws of Slaughtering"],["בשר וחלב","Yoreh Deah, Laws of Meat and Milk"],["ריבית","Yoreh Deah, Laws of Interest"],["מקוואות","Yoreh Deah, Laws of Ritual Baths"],["תלמוד תורה","Yoreh Deah, Laws of Torah Study"],["צדקה","Yoreh Deah, Laws of Charity"],["מילה","Yoreh Deah, Laws of Circumcision"],["כבוד אב ואם","Yoreh Deah, Laws of Honouring One's Father and Mother"],["פריה ורביה","Even HaEzer, Laws of Procreation"],["קידושין","Even HaEzer, Laws of Sanctification"],["כתובות","Even HaEzer, Laws of a Bill of Marriage"],["גירושין","Even HaEzer, Laws of a Bill of Divorce"],["הלוואה","Choshen Mishpat, Laws of Loans"],["מקח וממכר","Choshen Mishpat, Laws of Buying and Selling"],["גזילה","Choshen Mishpat, Laws of Stealing"],["נזיקין","Choshen Mishpat, Laws of Damages"],["נחלות","Choshen Mishpat, Laws of Inheritance"]],"chovot":[["הקדמת המחבר","Introduction of the Author"],["שער ייחוד","First Treatise on Unity"],["שער הבחינה","Second Treatise on Examination"],["שער עבודת האלוהים","Third Treatise on Service of God"],["שער הביטחון","Fourth Treatise on Trust"],["שער ייחוד המעשה","Fifth Treatise on Devotion"],["שער הכניעה","Sixth Treatise on Submission"],["שער התשובה","Seventh Treatise on Repentance"],["שער חשבון הנפש","Eighth Treatise on Examining the Soul"],["שער הפרישות","Ninth Treatise on Abstinence"],["שער אהבת ה׳","Tenth Treatise on Devotion to God"]],"peleHe":["אהבה להקדוש ברוך הוא","אהבת עצמו","אהבת הבנים והבנות","אהבת איש ואשה","אהבת לומדי התורה ויראי השם וחושבי שמו","אהבת רעים","אבלות","אמונה","אכילה ושתיה","אמת","אבירות לב","ארץ ישראל","אמן","אחים","אחדות","אפיקורוס","אומנות","אסופה","אורחים","אונאה","אונס","ברכות","בית הכנסת","בית המדרש","בזיון","בן","בת","בטלה","בכיה","בנין","בורח","בוחר","בחור","בשר","בשורה","בעלי חיים","בכורים","ברורים","בר לבב","ברור","בדיקה","גאולה","גאוה","גזל","גניבה","גבורה","גלות","גלגול","גר","גדול","גדר","גוי","גילה","גוף","גלוח","גירסא","גערה","דבקות","דרך","דרך ארץ","דעת","דבור","דרושים","דובב שפתי ישנים","דבר","דחיה","דינים","דפוס","דירה","דאגה","דברי חכמים","דרשן","הילול","הלבנה","הליכה","הקפדה","התבודדות","הכנה","הבטחה","הודאה","הידור","השכמה","הצלה","הסכמה","השתדלות","הנאה","הנהגה","הגדה","התעוררות","הוראה","הדלקה","הן צדק","הסח דעת","הכאה","הלבשה","הלואה","הלכה","הרשאה","השואה","ותרנות","ודוי","ויהי נועם","ועד","זכירה","זנות","זהירות","זריזות","זכיה","זווג","זוהר","זודא","זולל וסובא","זריעה","זלזול","זמירות","זקן","זכרונות","חשק וחבה","חנופה","חידוש","חלוש","חלום","חמדה","חיזוק","חינוך","חברה","חברותא","חיים","חוזק","חוכמה","חילול השם","חולה","חסד","חשדא","חסידות","חמיו וחמותו","חמץ","חשבון","חשיבות","חשוד","חתן","חוב","חוסר","חרטה","חול המועד","חורבן בית המקדש","חן","חרש","טומאה","טעם","טרדא","טבע","טרף","טורח","טענות","טעות","טיול","טהרה","יראה","ידיעה","יצר","יתרון","ירידה","יאוש","יגיעה","יין","ילדות","ימין","יונקי שדים","יסוד","יועץ","יופי","ישיבה","יוהרא","ישרות","יסורין","ימים טובים","ישוב הדעת","כבוד אב ואם","כבוד חכמים","כבוד הבריות","כעס","כוונה","כבוד","כיפור","כופה","כהן","כפוי טובה","כוויה","כלב","כניעה","כסף","כינוי","כלה בבית אביה","כתיבה","כיליות","כללות א","כללות ב","לימוד","לב","לשון הרע","ליצנות","לשמה","לווה","לעז","לויה","לבישה","מלכות","מורא","מנוחה","מצוות","מזכה","מותרות","מהירות מיתון","מעשר","מוסר","מחשבה","משא ומתן","מנהג","מידות","מחלוקת","מובחר","משפט ודין","מתן","ממשלה","מילה","מכירה","ממון","ממונה","מונה","מנחה","מניעה","מסירה","מרירות","מתיקות","מלמדי תינוקות","מיתה","נחמה","נדיבות","נקימה ונטירה","נטילת ידים","נבלות הפה","נקיות","נאמנות","נדה","נדרים","נס","נסיון","נסך","נפש","ניצוח","נשים","נפילת אפים","נפלאות","נר שבת ונר חנוכה","סבלנות","סוכה","סייג","סוד","ספר","סנגוריא","סליחות","סעודה","ספינה","ספק","סרבנות","סתר","סגולה","סיפוק","עבודת השם","ענוה","עשירות","עונה","עיון","עניה","עצלות","עצבות","עזות","עמל","עבירה","עזר","עונג","עונש","עצה","ערב","ערך","עניות","עין הרע","עריות","עדות","עצרת","פרישות","פריה ורביה","פורים","פסח","פרנסה","פחד","פרשיות","פדות","פה","צדקה","צעקה","צוואה","צניעות","ציצית","צער","צרה","ציור","צפוי","ציבור","קדושה","קימה","קריאה","קינאה","קללה","קבלה","קביעות","קביעות צדקה","קרובים","קנס","קבורה","קורבנות","קריאת שמע","קול","קרי","רחמנות","ראיה","רדיפה","ריצה","ריבית","ראש השנה","רבים","רגילות","רינה","רפואה","רופא","רחיצה","רבו","רצון","רועה","שלום","שנאה","שבת","שינה","שיחה","שקר","שתיה","שפלות","שתיקה","שמחה","שבועה","שם שמים","שקידה","שכן","שיר","שליח צבור","שמירה","שחוק","שמיעה","שק","שבח","שוגג","שופטים ושוטרים","שוחט","שמש","שכר שכיר","שכר מצוה","שכל","שם טוב","שיעור","שש","ששה","שררה","שואל","שואל כענין","תפילין","תורה","תמימות","תלמידים","תענית","תשובה","תוכחה","תיקון","תחבולות","תלמידי חכמים","תהלים","תולדות","תוספת","תוקע","תשעה באב","תשועה"],"mesillatHe":["בביאור כלל חובת האדם בעולמו","בביאור מדת הזהירות","בחלקי הזהירות","בדרך קנית הזהירות","במפסידי הזהירות וההרחקה מהם","בביאור מדת הזריזות","בחלקי הזריזות","בדרך קנית הזריזות","במפסידי הזריזות והרחקתם","בביאור מדת הנקיות","בפרטי מדת הנקיות","בדרך קנית הנקיות וההרחקה ממפסידיה","בביאור מדת הפרישות","בחלקי הפרישות","בדרך קנית הפרישות וההרחקה ממפסידיה","בביאור מדת הטהרה","בדרך קנית הטהרה וההרחקה ממפסידיה","בביאור מדת החסידות","בביאור חלקי החסידות","במשקל החסידות","בדרך קנית החסידות וההרחקה ממפסידיה","בביאור מדת הענוה וחלקיה","בדרך קנית הענוה וההרחקה ממפסידיה","ביראת החטא וחלקיה","בדרך קנית היראה","בביאור מדת הקדושה ודרך קנייתה"]};
    function namedBook(id, he, icon, min, unit, units, prefix, items) {
      return {
        id: id, he: he, icon: icon, min: min, unit: unit, units: units,
        count: items.length,
        ref: function (i) { return prefix + items[i][1]; },
        label: function (i) { return items[i][0]; }
      };
    }
    // שישה סדרי משנה — רשימה שטוחה של כל 525 הפרקים (אומת מול Sefaria)
    var MISH_FLAT = [];
    SPD.mishnah.forEach(function (t) {
      for (var c = 1; c <= t[2]; c++) MISH_FLAT.push([t[0] + " פרק " + c, t[1] + " " + c]);
    });
    // שמירת הלשון + חפץ חיים — כל הסעיפים לפי מבנה הספר באתר
    var SHMIRA = [
      ["הקדמת החפץ חיים", "Chafetz Chaim, Preface"],
      ["פתיחה — לאוין", "Chafetz Chaim, Introduction to the Laws of the Prohibition of Lashon Hara and Rechilut, Negative Commandments"],
      ["פתיחה — עשין", "Chafetz Chaim, Introduction to the Laws of the Prohibition of Lashon Hara and Rechilut, Positive Commandments"],
      ["פתיחה — ארורין", "Chafetz Chaim, Introduction to the Laws of the Prohibition of Lashon Hara and Rechilut, Curses"]
    ];
    (function () {
      var i;
      for (i = 1; i <= 10; i++) SHMIRA.push(["הלכות לשון הרע — כלל " + i, "Chafetz Chaim, Part One, The Prohibition Against Lashon Hara, Principle " + i]);
      for (i = 1; i <= 9; i++) SHMIRA.push(["הלכות רכילות — כלל " + i, "Chafetz Chaim, Part Two, The Prohibition Against Rechilut, Principle " + i]);
      SHMIRA.push(["שמירת הלשון — הקדמה", "Shemirat HaLashon, Book I, Introduction"]);
      for (i = 1; i <= 17; i++) SHMIRA.push(["שער הזכירה — פרק " + i, "Shemirat HaLashon, Book I, The Gate of Remembering." + i]);
      for (i = 1; i <= 17; i++) SHMIRA.push(["שער התבונה — פרק " + i, "Shemirat HaLashon, Book I, The Gate of Discerning." + i]);
      for (i = 1; i <= 10; i++) SHMIRA.push(["שער התורה — פרק " + i, "Shemirat HaLashon, Book I, The Gate of Torah." + i]);
      for (i = 1; i <= 30; i++) SHMIRA.push(["חלק שני — פרק " + i, "Shemirat HaLashon, Book II." + i]);
    })();
    // כף החיים: בסימני סת"ם הטקסט ב-Sefaria הוא stub שמפנה ל"קול יעקב" של אותו מחבר —
    // מפנים ישירות; יו"ד קיים רק א-קיט + ער-רפא, רפח, רצ, רצא (רפ"ב ריק בשני המקורות) → אחרת null
    var KY_OC = [32, 33, 34, 35, 36, 39, 42];
    var KY_YD = [270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 288, 290, 291];
    function kafOC(i) { var n = i + 1; return KY_OC.indexOf(n) >= 0 ? "Kol Yaakov, Orach Chayim " + n : "Kaf HaChayim on Shulchan Arukh, Orach Chayim " + n; }
    function kafYD(i) { var n = i + 1; return n <= 119 ? "Kaf HaChayim on Shulchan Arukh, Yoreh De'ah " + n : (KY_YD.indexOf(n) >= 0 ? "Kol Yaakov, Yoreh De'ah " + n : null); }
    // ── תנ"ך — כל 39 הספרים; מספרי הפרקים אומתו אחד-אחד מול api/shape של ספריא (09/2026).
    //    [ref באנגלית בספריא, שם עברי, פרקים, חטיבה 0=תורה 1=נביאים 2=כתובים] ──
    var TAN_BOOKS = [
      ["Genesis", "בראשית", 50, 0], ["Exodus", "שמות", 40, 0], ["Leviticus", "ויקרא", 27, 0],
      ["Numbers", "במדבר", 36, 0], ["Deuteronomy", "דברים", 34, 0],
      ["Joshua", "יהושע", 24, 1], ["Judges", "שופטים", 21, 1],
      ["I Samuel", "שמואל א", 31, 1], ["II Samuel", "שמואל ב", 24, 1],
      ["I Kings", "מלכים א", 22, 1], ["II Kings", "מלכים ב", 25, 1],
      ["Isaiah", "ישעיהו", 66, 1], ["Jeremiah", "ירמיהו", 52, 1], ["Ezekiel", "יחזקאל", 48, 1],
      ["Hosea", "הושע", 14, 1], ["Joel", "יואל", 4, 1], ["Amos", "עמוס", 9, 1],
      ["Obadiah", "עובדיה", 1, 1], ["Jonah", "יונה", 4, 1], ["Micah", "מיכה", 7, 1],
      ["Nahum", "נחום", 3, 1], ["Habakkuk", "חבקוק", 3, 1], ["Zephaniah", "צפניה", 3, 1],
      ["Haggai", "חגי", 2, 1], ["Zechariah", "זכריה", 14, 1], ["Malachi", "מלאכי", 3, 1],
      ["Psalms", "תהילים", 150, 2], ["Proverbs", "משלי", 31, 2], ["Job", "איוב", 42, 2],
      ["Song of Songs", "שיר השירים", 8, 2], ["Ruth", "רות", 4, 2], ["Lamentations", "איכה", 5, 2],
      ["Ecclesiastes", "קהלת", 12, 2], ["Esther", "אסתר", 10, 2], ["Daniel", "דניאל", 12, 2],
      ["Ezra", "עזרא", 10, 2], ["Nehemiah", "נחמיה", 13, 2],
      ["I Chronicles", "דברי הימים א", 29, 2], ["II Chronicles", "דברי הימים ב", 36, 2]
    ];
    // רש"י קיים בספריא על כל 39 הספרים (אומת 09/2026); מצודת דוד — על כל הנ"ך פרט לשלושתם:
    var TAN_NO_METZUDAT = ["Ruth", "Lamentations", "Esther"];
    // תהילים ומשלי כבר קיימים בקטלוג הראשי — חלונית הבחירה מפנה אליהם במקום לשכפל
    function tanBookId(b) {
      if (b[0] === "Psalms") return "tehillim";
      if (b[0] === "Proverbs") return "mishlei";
      return "tan-" + b[0].toLowerCase().replace(/ /g, "-");
    }
    // ── תלמוד בבלי — 37 מסכתות; אינדקסי העמודים הגלובליים זהים ל-TALMUD_TRACTATES
    //    שב-script.js (אומתו שם מול api/shape) — משוכפלים כאן כי הם כלואים בסקופ אחר.
    //    דף = ceil(k/2), אי-זוגי = עמוד א ("Berakhot.2a" הוא k=3) ──
    var TAL_BOOKS = [
      ["Berakhot", "ברכות", 0, 3, 127],
      ["Shabbat", "שבת", 1, 3, 314], ["Eruvin", "עירובין", 1, 3, 209], ["Pesachim", "פסחים", 1, 3, 242],
      ["Rosh_Hashanah", "ראש השנה", 1, 3, 69], ["Yoma", "יומא", 1, 3, 175], ["Sukkah", "סוכה", 1, 3, 112],
      ["Beitzah", "ביצה", 1, 3, 80], ["Taanit", "תענית", 1, 3, 61], ["Megillah", "מגילה", 1, 3, 63],
      ["Moed_Katan", "מועד קטן", 1, 3, 57], ["Chagigah", "חגיגה", 1, 3, 53],
      ["Yevamot", "יבמות", 2, 3, 244], ["Ketubot", "כתובות", 2, 3, 224], ["Nedarim", "נדרים", 2, 3, 182],
      ["Nazir", "נזיר", 2, 3, 132], ["Sotah", "סוטה", 2, 3, 98], ["Gittin", "גיטין", 2, 3, 180],
      ["Kiddushin", "קידושין", 2, 3, 164],
      ["Bava_Kamma", "בבא קמא", 3, 3, 238], ["Bava_Metzia", "בבא מציעא", 3, 3, 237],
      ["Bava_Batra", "בבא בתרא", 3, 3, 352], ["Sanhedrin", "סנהדרין", 3, 3, 226], ["Makkot", "מכות", 3, 3, 48],
      ["Shevuot", "שבועות", 3, 3, 98], ["Avodah_Zarah", "עבודה זרה", 3, 3, 152], ["Horayot", "הוריות", 3, 3, 27],
      ["Zevachim", "זבחים", 4, 3, 240], ["Menachot", "מנחות", 4, 3, 219], ["Chullin", "חולין", 4, 3, 283],
      ["Bekhorot", "בכורות", 4, 3, 121], ["Arakhin", "ערכין", 4, 3, 67], ["Temurah", "תמורה", 4, 3, 67],
      ["Keritot", "כריתות", 4, 3, 56], ["Meilah", "מעילה", 4, 3, 43], ["Tamid", "תמיד", 4, 50, 66],
      ["Niddah", "נדה", 5, 3, 145]
    ];
    var TAL_SEDARIM_HE = ["זרעים", "מועד", "נשים", "נזיקין", "קדשים", "טהרות"];
    // מספר → אותיות עבריות בלי גרשיים ("קיט") — אותה טבלה כמו toHN של קורא הספרים
    function heNum(n) {
      if (n <= 0) return String(n);
      var tbl = [[400, "ת"], [300, "ש"], [200, "ר"], [100, "ק"], [90, "צ"], [80, "פ"], [70, "ע"],
        [60, "ס"], [50, "נ"], [40, "מ"], [30, "ל"], [20, "כ"], [19, "יט"], [18, "יח"], [17, "יז"], [16, "טז"], [15, "טו"], [10, "י"],
        [9, "ט"], [8, "ח"], [7, "ז"], [6, "ו"], [5, "ה"], [4, "ד"], [3, "ג"], [2, "ב"], [1, "א"]];
      var r = "";
      for (var _i = 0; _i < tbl.length; _i++) {
        var v = tbl[_i][0], h = tbl[_i][1];
        while (n >= v) { r += h; n -= v; }
      }
      return r;
    }
    // טווח ספרי תנ"ך (רשימת אינדקסים ב-TAN_BOOKS) → מיפוי אינדקס-גלובלי ← ספר+פרק
    function tanScope(idxs) {
      var starts = [], total = 0;
      idxs.forEach(function (bi) { starts.push(total); total += TAN_BOOKS[bi][2]; });
      function at(g) {
        for (var i = idxs.length - 1; i >= 0; i--) {
          if (g >= starts[i]) return { b: TAN_BOOKS[idxs[i]], c: g - starts[i] + 1 };
        }
        return { b: TAN_BOOKS[idxs[0]], c: 1 };
      }
      return { count: total, at: at };
    }
    function tanEntry(id, he, idxs) {
      var sc = tanScope(idxs);
      var cm = [
        { he: "רש\"י", ordered: true, color: "#7c3aed", ref: function (i) { var a = sc.at(i); return "Rashi on " + a.b[0] + " " + a.c; } }
      ];
      // מצודת דוד — רק אם בטווח יש ספר נ"ך שבו היא באמת קיימת (על התורה אין מצודות,
      // וברות/איכה/אסתר אין "מצודת דוד" בספריא — בלעדי הבדיקה הצ'יפ יוצג ולעולם לא יביא תוכן)
      if (idxs.some(function (bi) { return TAN_BOOKS[bi][3] > 0 && TAN_NO_METZUDAT.indexOf(TAN_BOOKS[bi][0]) === -1; })) {
        cm.push({ he: "מצודת דוד", ordered: true, color: "#1e40af", ref: function (i) {
          var a = sc.at(i);
          return (a.b[3] > 0 && TAN_NO_METZUDAT.indexOf(a.b[0]) === -1) ? "Metzudat David on " + a.b[0] + " " + a.c : null;
        } });
      }
      return {
        id: id, he: he, icon: "📕", hidden: true, count: sc.count, unit: "פרק", units: "פרקים", min: 6,
        ref: function (i) { var a = sc.at(i); return a.b[0] + " " + a.c; },
        label: function (i) { var a = sc.at(i); return a.b[1] + " — פרק " + heNum(a.c); },
        cm: cm
      };
    }
    // טווח מסכתות (רשימת אינדקסים ב-TAL_BOOKS) → אינדקס-גלובלי ← מסכת+עמוד(k)
    function talScope(idxs) {
      var starts = [], total = 0;
      idxs.forEach(function (ti) { var t = TAL_BOOKS[ti]; starts.push(total); total += t[4] - t[3] + 1; });
      function at(g) {
        for (var i = idxs.length - 1; i >= 0; i--) {
          if (g >= starts[i]) return { t: TAL_BOOKS[idxs[i]], k: TAL_BOOKS[idxs[i]][3] + (g - starts[i]) };
        }
        return { t: TAL_BOOKS[idxs[0]], k: TAL_BOOKS[idxs[0]][3] };
      }
      return { count: total, at: at };
    }
    function talEntry(id, he, idxs) {
      var sc = talScope(idxs);
      function amud(g) {
        var a = sc.at(g);
        return { t: a.t, daf: Math.ceil(a.k / 2), side: (a.k % 2 === 1) ? "a" : "b" };
      }
      var e = {
        id: id, he: he, icon: "📖", hidden: true, count: sc.count, unit: "עמוד", units: "עמודים", min: 20,
        ref: function (i) { var a = amud(i); return a.t[0] + "." + a.daf + a.side; },
        label: function (i) { var a = amud(i); return a.t[1] + " — דף " + heNum(a.daf) + (a.side === "a" ? "." : ":"); }
      };
      // רש"י ותוספות כבלוק אחרי העמוד (לא משובצים — בלי ordered); על תמיד אין (אומת ב-script.js)
      if (idxs.some(function (ti) { return TAL_BOOKS[ti][0] !== "Tamid"; })) {
        e.cm = [
          { he: "רש\"י", color: "#7c3aed", ref: function (i) { var a = amud(i); return a.t[0] === "Tamid" ? null : "Rashi_on_" + a.t[0] + "." + a.daf + a.side; } },
          { he: "תוספות", color: "#0d9488", ref: function (i) { var a = amud(i); return a.t[0] === "Tamid" ? null : "Tosafot_on_" + a.t[0] + "." + a.daf + a.side; } }
        ];
      }
      return e;
    }
    var CATALOG = [
      { id: "tehillim", he: "תהילים", icon: "📖", count: 150, unit: "פרק", units: "פרקים", min: 3, ref: function (i) { return "Psalms " + (i + 1); },
        cm: [
          { he: "רש\"י", ordered: true, color: "#7c3aed", ref: function (i) { return "Rashi on Psalms " + (i + 1); } },
          { he: "מצודת דוד", ordered: true, color: "#1e40af", ref: function (i) { return "Metzudat David on Psalms " + (i + 1); } }
        ] },
      { id: "bih-y1", he: "בן איש חי — שנה ראשונה", icon: "📗", count: SPD.bih1.length, unit: "פרשה", units: "פרשות", min: 25,
        ref: function (i) { return "Ben Ish Hai, Halachot 1st Year, " + SPD.bih1[i][1]; },
        label: function (i) { return SPD.bih1[i][0]; } },
      { id: "bih-y2", he: "בן איש חי — שנה שניה", icon: "📙", count: SPD.bih2.length, unit: "פרשה", units: "פרשות", min: 25,
        ref: function (i) { return "Ben Ish Hai, Halachot 2nd Year, " + SPD.bih2[i][1]; },
        label: function (i) { return SPD.bih2[i][0]; } },
      { id: "mishnah", he: "שישה סדרי משנה", icon: "📚", count: MISH_FLAT.length, unit: "פרק", units: "פרקים", min: 8,
        ref: function (i) { return MISH_FLAT[i][1]; },
        label: function (i) { return MISH_FLAT[i][0]; },
        cm: [
          { he: "ברטנורא", ordered: true, color: "#7c2d12", ref: function (i) { return "Bartenura on " + MISH_FLAT[i][1]; } },
          { he: "רמב\"ם", ordered: true, color: "#b91c1c", ref: function (i) { return "Rambam on " + MISH_FLAT[i][1]; } },
          { he: "עיקר תוספות יום טוב", ordered: true, color: "#0d9488", ref: function (i) { return "Ikar Tosafot Yom Tov on " + MISH_FLAT[i][1]; } },
          // תפארת ישראל = "Yachin on" בספריא ("Tiferet Yisrael on" מפנה לספר של המהר"ל)
          { he: "תפארת ישראל (יכין)", ordered: true, color: "#1e40af", ref: function (i) { return "Yachin on " + MISH_FLAT[i][1]; } }
        ] },
      { id: "pirkei-avot", he: "פרקי אבות", icon: "🕊️", count: 6, unit: "פרק", units: "פרקים", min: 10, ref: function (i) { return "Pirkei Avot " + (i + 1); },
        cm: [
          { he: "ברטנורא", ordered: true, color: "#7c2d12", ref: function (i) { return "Bartenura on Pirkei Avot " + (i + 1); } },
          { he: "רמב\"ם", ordered: true, color: "#b91c1c", ref: function (i) { return "Rambam on Pirkei Avot " + (i + 1); } },
          { he: "תפארת ישראל (יכין)", ordered: true, color: "#1e40af", ref: function (i) { return "Yachin on Pirkei Avot " + (i + 1); } }
        ] },
      { id: "mishlei", he: "משלי", icon: "🦉", count: 31, unit: "פרק", units: "פרקים", min: 5, ref: function (i) { return "Proverbs " + (i + 1); },
        cm: [
          { he: "רש\"י", ordered: true, color: "#7c3aed", ref: function (i) { return "Rashi on Proverbs " + (i + 1); } },
          { he: "מצודת דוד", ordered: true, color: "#1e40af", ref: function (i) { return "Metzudat David on Proverbs " + (i + 1); } }
        ] },
      { id: "mesillat", he: "מסילת ישרים", icon: "🛤️", count: 26, unit: "פרק", units: "פרקים", min: 12,
        ref: function (i) { return "Mesillat Yesharim " + (i + 1); },
        label: function (i) { return "פרק " + (i + 1) + " — " + SPD.mesillatHe[i]; } },
      namedBook("chovot", "חובות הלבבות", "❤️", 40, "שער", "שערים", "Duties of the Heart, ", SPD.chovot),
      namedBook("midot", "ספר המידות", "🌿", 5, "ערך", "ערכים", "Sefer HaMiddot, ", SPD.midot),
      { id: "pele", he: "פלא יועץ", icon: "💎", count: SPD.peleHe.length, unit: "ערך", units: "ערכים", min: 6,
        ref: function (i) { return "Pele Yoetz " + (i + 1); },
        label: function (i) { return SPD.peleHe[i]; } },
      { id: "tomer", he: "תומר דבורה", icon: "🌳", count: 10, unit: "פרק", units: "פרקים", min: 12, ref: function (i) { return "Tomer Devorah " + (i + 1); } },
      { id: "tanya-la", he: "תניא — ליקוטי אמרים", icon: "📘", count: 53, unit: "פרק", units: "פרקים", min: 10, ref: function (i) { return "Tanya, Part I; Likutei Amarim, Chapter " + (i + 1); } },
      { id: "orchot", he: "אורחות צדיקים", icon: "🌿", count: 28, unit: "שער", units: "שערים", min: 15, ref: function (i) { return i === 0 ? "Orchot Tzadikim, Introduction" : "Orchot Tzadikim " + i; } },
      { id: "shmirat", he: "שמירת הלשון וחפץ חיים", icon: "🗣️", count: SHMIRA.length, unit: "סעיף", units: "סעיפים", min: 12,
        ref: function (i) { return SHMIRA[i][1]; },
        label: function (i) { return SHMIRA[i][0]; } },
      namedBook("likutei", "ליקוטי הלכות", "🌊", 20, "הלכה", "הלכות", "Likutei Halakhot, ", SPD.likutei),
      { id: "moharan", he: "ליקוטי מוהר\"ן", icon: "🔥", count: 411, unit: "תורה", units: "תורות", min: 10,
        ref: function (i) { return i < 286 ? "Likutei Moharan " + (i + 1) : "Likutei Moharan, Tinyana " + (i - 285); },
        label: function (i) { return i < 286 ? "תורה " + (i + 1) + " (קמא)" : "תורה " + (i - 285) + " (תניינא)"; } },
      namedBook("kedushat", "קדושת לוי", "🕎", 20, "פרשה", "פרשות", "Kedushat Levi, ", SPD.kedushat),
      namedBook("noam", "נועם אלימלך", "✨", 25, "פרשה", "פרשות", "Noam Elimelekh, ", SPD.noam),
      namedBook("menorat", "מנורת המאור", "🕯️", 12, "פרק", "פרקים", "Menorat HaMaor, ", SPD.menorat),
      // ⚠ ה-cm נשמרים לפי אינדקס (lux_plan_cm) — מוסיפים תמיד בסוף המערך, לא באמצע
      { id: "sa-oc", he: "שולחן ערוך — אורח חיים", icon: "📜", count: 697, unit: "סימן", units: "סימנים", min: 6, ref: function (i) { return "Shulchan Arukh, Orach Chayim " + (i + 1); },
        cm: [
          { he: "משנה ברורה", ordered: true, color: "#7c3aed", ref: function (i) { return "Mishnah Berurah " + (i + 1); } },
          { he: "באר היטב", ordered: true, color: "#d97706", ref: function (i) { return "Ba'er Hetev on Shulchan Arukh, Orach Chayim " + (i + 1); } },
          { he: "ביאור הלכה", ordered: true, color: "#0f766e", ref: function (i) { return "Biur Halacha " + (i + 1); } },
          { he: "כף החיים", ordered: true, color: "#0e7490", ref: kafOC }
        ] },
      { id: "sa-yd", he: "שולחן ערוך — יורה דעה", icon: "📜", count: 403, unit: "סימן", units: "סימנים", min: 6, ref: function (i) { return "Shulchan Arukh, Yoreh Deah " + (i + 1); },
        cm: [
          { he: "באר היטב", ordered: true, color: "#d97706", ref: function (i) { return "Ba'er Hetev on Shulchan Arukh, Yoreh De'ah " + (i + 1); } },   // "Yoreh Deah" בלי גרש = שגיאה בספריא (תוקן 09/2026)
          { he: "כף החיים", ordered: true, color: "#0e7490", ref: kafYD }
        ] },
      { id: "sa-eh", he: "שולחן ערוך — אבן העזר", icon: "📜", count: 178, unit: "סימן", units: "סימנים", min: 6, ref: function (i) { return "Shulchan Arukh, Even HaEzer " + (i + 1); },
        cm: [
          { he: "באר היטב", ordered: true, color: "#d97706", ref: function (i) { return "Ba'er Hetev on Shulchan Arukh, Even HaEzer " + (i + 1); } }
        ] },
      { id: "sa-cm", he: "שולחן ערוך — חושן משפט", icon: "📜", count: 427, unit: "סימן", units: "סימנים", min: 6, ref: function (i) { return "Shulchan Arukh, Choshen Mishpat " + (i + 1); },
        cm: [
          { he: "באר היטב", ordered: true, color: "#d97706", ref: function (i) { return "Ba'er Hetev on Shulchan Arukh, Choshen Mishpat " + (i + 1); } }
        ] },
      { id: "mb", he: "משנה ברורה", icon: "📖", count: 697, unit: "סימן", units: "סימנים", min: 8, ref: function (i) { return "Mishnah Berurah " + (i + 1); },
        cm: [
          { he: "שולחן ערוך", ref: function (i) { return "Shulchan Arukh, Orach Chayim " + (i + 1); } },   // טקסט בסיס — מוצג כבלוק, לא משובץ
          { he: "ביאור הלכה", ordered: true, color: "#0f766e", ref: function (i) { return "Biur Halacha " + (i + 1); } },
          { he: "באר היטב", ordered: true, color: "#d97706", ref: function (i) { return "Ba'er Hetev on Shulchan Arukh, Orach Chayim " + (i + 1); } },
          { he: "כף החיים", ordered: true, color: "#0e7490", ref: kafOC }
        ] }
    ];
    // ── הספרים שנוספו לספרייה ב-10/2026 — היחידות נבנות מאותם נתונים כמו תוכן העניינים בספרייה
    //    (_KSA_NAMES, _MT_DATA, _CHINUCH_DATA, _EY_DATA, _TANCHUMA_PARASHOT, _DERECH_HASHEM_SECS —
    //    גלובליים ב-script.js, שנטען לפני lux.js). המזהים נשמרים ב-lux_study_plans_v1 — לא לשנות ──
    (function () {
      function listBook(id, he, icon, min, unit, units, items) {
        return { id: id, he: he, icon: icon, min: min, unit: unit, units: units, count: items.length,
          ref: function (i) { return items[i][1]; }, label: function (i) { return items[i][0]; } };
      }
      function chaps(group, refBase, n, out) {
        for (var i = 1; i <= n; i++) out.push([group + ", פרק " + heNum(i), refBase + " " + i]);
        return out;
      }
      var add = [];
      try {
        add.push(listBook("ksa", "קיצור שולחן ערוך", "📘", 6, "סימן", "סימנים", _KSA_NAMES.map(function (nm, i) {
          return ["סימן " + heNum(i + 1) + " — " + nm, "Kitzur Shulchan Arukh " + (i + 1)];
        })));
        var mt = [];
        _MT_DATA.forEach(function (g) {
          g[1].forEach(function (h) {
            if (!h[2]) mt.push([h[0], "Mishneh Torah, " + h[1]]);
            else chaps(h[0], "Mishneh Torah, " + h[1], h[2], mt);
          });
        });
        add.push(listBook("mishneh-torah", "משנה תורה לרמב\"ם", "📕", 8, "פרק", "פרקים", mt));
        var ch = [["הקדמת המחבר", "Sefer HaChinukh, Author's Introduction"], ["איגרת המחבר", "Sefer HaChinukh, Opening Letter by the Author"]], n = 0;
        _CHINUCH_DATA.forEach(function (p) { p[1].forEach(function (nm) { n++; ch.push(["מצוה " + heNum(n) + " — " + nm, "Sefer HaChinukh " + n]); }); });
        add.push(listBook("chinuch", "ספר החינוך", "📋", 4, "מצוה", "מצוות", ch));
        // שערי תשובה — לפי אותיות (52/34/231/22, api/shape) ולא לפי שער: השער השלישי לבדו ארוך מאוד
        var st = [];
        [52, 34, 231, 22].forEach(function (cnt, g) {
          for (var i = 1; i <= cnt; i++) st.push(["השער ה" + ["ראשון", "שני", "שלישי", "רביעי"][g] + " — אות " + heNum(i), "Shaarei Teshuvah " + (g + 1) + ":" + i]);
        });
        add.push(listBook("shaarei-teshuva", "שערי תשובה", "🕯️", 2, "אות", "אותיות", st));
        add.push(listBook("derech-hashem", "דרך ה׳", "🧭", 10, "פרק", "פרקים", _DERECH_HASHEM_SECS.map(function (s) { return [s.he, s.ref]; })));
        if (typeof _LESHON_CHAKHAMIM_SECS !== "undefined") add.push(listBook("leshon-chakhamim", "לשון חכמים", "📜", 1, "סימן", "סימנים", _LESHON_CHAKHAMIM_SECS.map(function (s) { return [s.he, s.ref]; })));
        var nh = [["הקדמת בן המחבר", "Nefesh HaChayim, An Introduction by the Author's Son"]];
        chaps("שער א", "Nefesh HaChayim, Gate I", 22, nh);
        nh.push(["הגה\"ה מהרי\"ץ", "Nefesh HaChayim, Reb Itzele's Long Annotation"]);
        chaps("שער ב", "Nefesh HaChayim, Gate II", 18, nh);
        chaps("שער ג", "Nefesh HaChayim, Gate III", 14, nh);
        chaps("פרקים (בין שער ג לשער ד)", "Nefesh HaChayim, Chapters", 8, nh);
        chaps("שער ד", "Nefesh HaChayim, Gate IV", 34, nh);
        add.push(listBook("nefesh-hachaim", "נפש החיים", "🌬️", 6, "פרק", "פרקים", nh));
        add.push(listBook("shevet-musar", "שבט מוסר", "🪵", 12, "פרק", "פרקים",
          chaps("שבט מוסר", "Shevet Musar", 52, [["הקדמת המחבר", "Shevet Musar, Author's Preface"]]).map(function (x, i) { return i ? ["פרק " + heNum(i), x[1]] : x; })));
        add.push(listBook("kav-hayashar", "קב הישר", "⚖️", 7, "פרק", "פרקים",
          chaps("קב הישר", "Kav HaYashar", 102, [["הקדמת המחבר", "Kav HaYashar, Author's Preface"]]).map(function (x, i) { return i ? ["פרק " + heNum(i), x[1]] : x; })));
        var ey = [];
        _EY_DATA.forEach(function (t) { t[2].forEach(function (c) { ey.push(["מסכת " + t[1] + " — " + c[1], "Ein Yaakov, " + t[0] + " " + c[0]]); }); });
        add.push(listBook("ein-yaakov", "עין יעקב", "💧", 15, "פרק", "פרקים", ey));
        add.push(listBook("tanchuma", "מדרש תנחומא", "🌿", 20, "פרשה", "פרשות", _TANCHUMA_PARASHOT.map(function (p) {
          return ["פרשת " + p[1], "Midrash Tanchuma, " + p[0]];
        })));
      } catch (eNew) { add = []; }
      add.forEach(function (b) { CATALOG.push(b); });
    })();
    // ── תנ"ך ותלמוד בבלי — נבחרים דרך חלונית-משנה באשף (hidden: לא ברשת הספרים הראשית).
    //    המזהים נשמרים ב-lux_study_plans_v1 — לא לשנות מזהה קיים לעולם ──
    (function () {
      var tanAll = TAN_BOOKS.map(function (_, i) { return i; });
      function tanGrp(g) { return tanAll.filter(function (i) { return TAN_BOOKS[i][3] === g; }); }
      CATALOG.push(tanEntry("tan-all", "כל התנ\"ך", tanAll));
      CATALOG.push(tanEntry("tan-torah", "חמישה חומשי תורה", tanGrp(0)));
      CATALOG.push(tanEntry("tan-neviim", "תנ\"ך — נביאים", tanGrp(1)));
      CATALOG.push(tanEntry("tan-ketuvim", "תנ\"ך — כתובים", tanGrp(2)));
      TAN_BOOKS.forEach(function (b, i) {
        if (b[0] === "Psalms" || b[0] === "Proverbs") return;   // קיימים בקטלוג הראשי
        CATALOG.push(tanEntry(tanBookId(b), "ספר " + b[1], [i]));
      });
      CATALOG.push(talEntry("tal-all", "כל התלמוד הבבלי", TAL_BOOKS.map(function (_, i) { return i; })));
      TAL_BOOKS.forEach(function (t, i) {
        CATALOG.push(talEntry("tal-" + t[0].toLowerCase().replace(/_/g, "-"), "מסכת " + t[1], [i]));
      });
    })();
    function unitsOf(bk) { return bk.units || bk.unit + "ים"; }
    // יחיד ומין דקדוקי: "פרק אחד", "פרשה אחת", "יום אחד" — לא "פרשה אחד" / "1 ימים"
    var FEM_UNITS = { "פרשה": 1, "הלכה": 1, "מצוה": 1, "מצווה": 1, "אות": 1, "תורה": 1, "משנה": 1, "דרשה": 1 };
    function oneUnit(bk) { return bk.unit + (FEM_UNITS[bk.unit] ? " אחת" : " אחד"); }
    function nUnits(n, bk) { return n === 1 ? oneUnit(bk) : n + " " + unitsOf(bk); }
    function nDays(n) { return n === 1 ? "יום אחד" : n + " ימים"; }
    function nChapters(n) { return n === 1 ? "פרק אחד" : n + " פרקים"; }
    function nAmudim(n) { return n === 1 ? "עמוד אחד" : n + " עמודים"; }
    function findBook(id) {
      for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
      return null;
    }
    // סדר לימוד מרובה-ספרים ("tan-multi-0.5.26" / "tal-multi-1.4") — הרשומה נבנית
    // מהמזהה עצמו, ולכן מזהה שנשמר ב-lux_study_plans_v1 תקף גם בטעינות הבאות.
    // האינדקסים מצביעים על TAN_BOOKS/TAL_BOOKS — סדר המערכים קפוא (append-only בלבד!),
    // אחרת מזהים שמורים יצביעו על ספרים אחרים. המזהה קנוני: אינדקסים עולים בלבד.
    function multiBookOf(id) {
      var m = /^(tan|tal)-multi-(\d+(?:\.\d+)*)$/.exec(String(id || ""));
      if (!m) return null;
      var isTan = m[1] === "tan";
      var books = isTan ? TAN_BOOKS : TAL_BOOKS;
      var idxs = m[2].split(".").map(Number);
      for (var i = 0; i < idxs.length; i++) {
        var v = idxs[i];
        if (!isFinite(v) || v < 0 || v >= books.length || (i > 0 && v <= idxs[i - 1])) return null;
      }
      var names = idxs.map(function (bi) { return books[bi][1]; });
      var he = idxs.length <= 3 ? names.join(" + ")
        : (isTan ? "תנ\"ך — " + idxs.length + " ספרים" : "תלמוד בבלי — " + idxs.length + " מסכתות");
      var e = isTan ? tanEntry(id, he, idxs) : talEntry(id, he, idxs);
      CATALOG.push(e);
      return e;
    }
    function bookOf(id) { return findBook(id) || multiBookOf(id); }
    function plans() { return jget(KEY, []); }
    function savePlans(p) { jset(KEY, p); }
    // תאריך מקומי (לא UTC) — כדי ש"היום" יתחלף בחצות המקומית
    function todayStr() {
      var d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    // היום שלפני "YYYY-MM-DD" — לפי רכיבי התאריך המקומי (עמיד לשעון קיץ)
    function plDayBefore(iso) {
      var p = String(iso || "").split("-");
      var d = new Date(+p[0], +p[1] - 1, +p[2] - 1);
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    // הרצף של סדר — רק אם נלמד היום או אתמול; אחרת הוא כבר נשבר (census א37)
    function planLiveStreak(p) {
      var t = todayStr();
      return (p && (p.lastDone === t || p.lastDone === plDayBefore(t))) ? (p.streak || 0) : 0;
    }
    function daysLeft(pl, bk) { return Math.max(0, Math.ceil((bk.count - pl.done) / pl.perDay)); }
    function flatParas(src) {
      var flat = [];
      (function walk(x) {
        if (x == null) return;
        if (typeof x === "string") { if (x.trim()) flat.push(x); return; }
        if (Array.isArray(x)) x.forEach(walk);
      })(src);
      return flat;
    }
    function fetchRefText(ref, cb) {
      luxSefJson("https://www.sefaria.org/api/v3/texts/" + encodeURIComponent(ref) + "?version=hebrew")
        .then(function (data) {
          var raw = data && data.versions && data.versions[0] ? data.versions[0].text : null;
          var flat = flatParas(raw);
          if (flat.length) return cb(flat, raw);
          // חלק מהספרים (בן איש חי) חוזרים ריקים ב-v3 — ננסה את ה-API הישן
          return luxSefJson("https://www.sefaria.org/api/texts/" + encodeURIComponent(ref) + "?pad=0&lang=he")
            .then(function (d2) {
              var f2 = flatParas(d2 && d2.he);
              cb(f2.length ? f2 : null, d2 && d2.he);
            });
        })
        .catch(function () { cb(null); });
    }

    /* ── סימניות ומיקום אחרון בקורא סדר הלימוד (11/2026) — מאגר אחד עם הספר הראשי ──
       סימנייה או "מיקום אחרון" מסדר הלימוד נכתבים לאותו מפתח ובאותו מבנה רשומה שבהם משתמש הקורא של
       הספר עצמו באתר — כך הם מופיעים ברשימת הסימניות שלו, וסימנייה שנעשתה שם מוצגת כאן כ"מסומן":
         · ספרי הספרייה — "sn-bm2": { ספר: [{ key: "תת-ספר|סעיף|פסקה", label, sub, ts }] }; בפרשות החומש
           "תת-ספר|פרשה|פרק|פסוק"; מיקום אחרון — "…|__LP__" עם isLastPos (אחד לכל ספר)
         · בן איש חי — "bih_bookmarks_v1": [{ y, p, h, label, mode, ts }] (מיקום אחרון: isLastPos, אחד לכל שנה)
         · תהילים — "tehillim_bookmarks_v1": [פרק] (שם הסימנייה היא לפרק שלם), "tehillim_lastpos_v1": { ch, v, ts }
       יחידת לימוד ממופה לסעיף של הספר לפי ה-ref שלה מול openSefarimNosafimPage("__catalog") (script.js),
       ומספר הפסקה = האינדקס ברמה העליונה של הטקסט שחזר מספריא (כך ממספר גם הקורא הראשי).
       ספר שאין לו קורא באתר (תניא) נשמר רק כאן, ב-lux_plan_marks_v1. לא משנים אף מבנה קיים. */
    var PM_SN = "sn-bm2", PM_BIH = "bih_bookmarks_v1", PM_TH = "tehillim_bookmarks_v1", PM_TH_LP = "tehillim_lastpos_v1";
    var PM_LOCAL = "lux_plan_marks_v1";
    function pmNorm(r) {
      return String(r || "").replace(/_/g, " ").replace(/[.:,]/g, " ").replace(/['’׳]/g, "")
        .replace(/\s+/g, " ").trim().toLowerCase();
    }
    // אותו סעיף בכתיב אחר: סדר הלימוד ← הספרייה
    var PM_ALIAS = [[/^pirkei avot /, "mishnah avot "], [/^(kedushat levi leviticus) shemini$/, "$1 shmini"], [/^(kedushat levi numbers) naso$/, "$1 nasso"]];
    var _pmCat = null;
    function pmCatalog() {
      if (_pmCat) return _pmCat;
      var cat = null;
      try { if (typeof window.openSefarimNosafimPage === "function") cat = window.openSefarimNosafimPage("__catalog"); } catch (e) {}
      if (!Array.isArray(cat)) return null;
      var map = {}, ranges = {};
      cat.forEach(function (b) {
        // רק ספרי הספרייה (ב"תפילות נוספות" אין סימניות ומיקום אחרון), ובלי ספרים שאין בהם סימניית פסקה
        if (!b || b.mode !== "sefarim" || b.solo || b.cmBook) return;
        function add(secs, sb) {
          (secs || []).forEach(function (s, i) {
            if (!s || !s.ref || /^[A-Z]+:/.test(s.ref)) return;   // LOCAL: / BENYEHUDA: — לא מספריא
            var loc = { b: b.id, bHe: b.he, sb: sb ? sb.id : "", sbHe: sb ? sb.he : null, sec: i, he: s.he || "" };
            // פרשה = טווח פסוקים ("Genesis 1:1-6:8"; וילך/האזינו — פרק אחד: "Deuteronomy 31:1-30")
            var m = /^(.*) (\d+):(\d+)-(?:(\d+):)?(\d+)$/.exec(String(s.ref).replace(/_/g, " "));
            if (m) {
              loc.c1 = +m[2]; loc.v1 = +m[3]; loc.c2 = m[4] ? +m[4] : +m[2]; loc.v2 = +m[5]; loc.multi = !!m[4];
              var bn = pmNorm(m[1]);
              (ranges[bn] = ranges[bn] || []).push(loc);
              return;
            }
            var k = pmNorm(s.ref);
            if (!map[k]) map[k] = loc;   // אותו ref פעמיים (יו"ד קסח/קסט) — הראשון
          });
        }
        add(b.sections, null);
        (b.subBooks || []).forEach(function (sb) { add(sb.sections, sb); });
      });
      _pmCat = { map: map, ranges: ranges };
      return _pmCat;
    }
    // יחידת לימוד → המקום שלה בספר הראשי. st: "th" תהילים · "bih" בן איש חי · "sn" ספרייה (mode: para — סעיף
    // שלם, one — היחידה היא פסקה אחת בתוך סעיף, range — פרק בחומש שמחולק לפרשות) · "local" אין קורא מקביל ·
    // "none" הקטלוג לא זמין כרגע (בלי סימניות, כדי לא לכתוב למאגר הלא נכון)
    function pmUnitLoc(bk, i) {
      try {
        if (bk.id === "tehillim") return { st: "th", ch: i + 1 };
        var ref = String(bk.ref(i) || "");
        var mb = /^Ben Ish Hai, Halachot (1st|2nd) Year, (.+)$/.exec(ref);
        if (mb) {
          var y = mb[1] === "1st" ? 0 : 1;
          var ys = (typeof _BIH_YEARS !== "undefined" && _BIH_YEARS[y]) ? _BIH_YEARS[y].parshiyot : null;
          if (!ys) return { st: "none" };
          for (var p = 0; p < ys.length; p++) if (ys[p].en === mb[2]) return { st: "bih", y: y, p: p, he: ys[p].he };
          return { st: "local" };
        }
        var c = pmCatalog();
        if (!c) return { st: "none" };
        var k = pmNorm(ref);
        PM_ALIAS.forEach(function (a) { k = k.replace(a[0], a[1]); });
        if (c.map[k]) return { st: "sn", mode: "para", loc: c.map[k] };
        var m = /^(.*) (\d+)$/.exec(k);
        if (m && c.map[m[1]]) return { st: "sn", mode: "one", loc: c.map[m[1]], para: +m[2] - 1 };
        if (m && c.ranges[m[1]]) return { st: "sn", mode: "range", list: c.ranges[m[1]], chap: +m[2] };
        return { st: "local" };
      } catch (e) { return { st: "none" }; }
    }
    // לכל פסקה שמוצגת (אותו סדר ואותו מספר כמו flatParas): ti — האינדקס ברמה העליונה של הטקסט מספריא,
    // כולל איברים ריקים (כך ממספר הקורא של הספרייה); ni — המספר הסידורי בלי הריקים (כך ממספר קורא
    // הבן איש חי); first — הפסקה הראשונה של אותו איבר (איבר מקונן מוצג כאן בכמה פסקאות)
    function pmSlots(raw) {
      var out = [];
      if (typeof raw === "string") { if (raw.trim()) out.push({ ti: 0, ni: 0, first: true }); return out; }
      if (!Array.isArray(raw)) return out;
      var ni = -1;
      raw.forEach(function (x, ti) {
        if (Array.isArray(x) ? x.join(" ") : (typeof x === "string" ? x : String(x))) ni++;
        var n = flatParas(x).length;
        for (var j = 0; j < n; j++) out.push({ ti: ti, ni: Math.max(0, ni), first: j === 0 });
      });
      return out;
    }
    // פסקה מוצגת → רשומת הסימנייה שלה (מפתח ותוויות בדיוק כמו שהקורא הראשי כותב). show = כפתור מעל הפסקה
    function pmMark(bk, u, U, k) {
      var loc = U && U.loc, sl = U && U.slots[k];
      if (!loc || !sl || loc.st === "none") return null;
      var n;
      if (loc.st === "th") {
        return { st: "th", ch: loc.ch, v: sl.ti + 1, show: false, lpSec: "פרק " + heNum(loc.ch), lpTail: "פסוק " + heNum(sl.ti + 1) };
      }
      if (loc.st === "bih") {
        n = heNum(sl.ni + 1);
        return { st: "bih", y: loc.y, p: loc.p, h: sl.ni, mode: loc.y ? "y1" : "y0", show: sl.first, name: "הלכה " + n,
          label: loc.he + " הלכה " + n, lpSec: loc.he, lpTail: "הלכה " + n,
          lpLabel: "📍 מיקום אחרון — " + loc.he + " — הלכה " + n + " (" + (loc.y ? "שנה שניה" : "שנה ראשונה") + ")" };
      }
      if (loc.st === "local") {
        n = heNum(k + 1);
        return { st: "local", book: bk.id, key: u + "|" + k, show: true, name: n, lpSec: bk.label ? bk.label(u) : bk.unit + " " + (u + 1), lpTail: n };
      }
      if (loc.st !== "sn") return null;
      var L = loc.loc, para = sl.ti, show = sl.first;
      if (loc.mode === "one") { para = loc.para; show = k === 0; }
      else if (loc.mode === "range") {
        var c = loc.chap, v = sl.ti + 1;
        L = null;
        for (var q = 0; q < loc.list.length; q++) {
          var r = loc.list[q];
          if ((c > r.c1 || (c === r.c1 && v >= r.v1)) && (c < r.c2 || (c === r.c2 && v <= r.v2))) { L = r; break; }
        }
        if (!L) return null;
        if (L.multi) {
          // פרשה של כמה פרקים: הקורא הראשי שומר סימנייה לפסוק ("תת-ספר|פרשה|פרק|פסוק", אינדקסים בתוך הפרשה)
          // ומיקום אחרון לפרק בתוך הפרשה
          var ci = c - L.c1, vi = c === L.c1 ? v - L.v1 : v - 1;
          return { st: "sn", b: L.b, sub: L.sbHe, show: true, name: "פרק " + heNum(c) + " פסוק " + heNum(v),
            key: L.sb + "|" + L.sec + "|" + ci + "|" + vi,
            label: (L.he ? L.he + " — " : "") + "פרק " + heNum(c) + " פסוק " + heNum(v),
            lpKey: L.sb + "|" + L.sec + "|" + ci + "|__LP__",
            // התווית השמורה (כמו בקורא הראשי) סופרת פרקים בתוך הפרשה; בשורה שבקורא הזה — מספר הפרק עצמו
            lpLabel: "📍 מיקום אחרון — " + (L.he || L.bHe) + " — " + heNum(ci + 1),
            lpSec: L.he || L.bHe, lpTail: "פרק " + heNum(c) };
        }
        para = v - L.v1;
      }
      n = heNum(para + 1);
      var tan = L.b === "tanakh";
      return { st: "sn", b: L.b, sub: L.sbHe, show: show, name: tan ? "פסוק " + n : n,
        key: L.sb + "|" + L.sec + "|" + para,
        label: tan ? String(L.he || "").replace(/ — .*$/, "") + " פסוק " + n : (L.he || "סעיף") + " — " + n,
        lpKey: L.sb + "|" + L.sec + "|" + para + "|__LP__",
        lpLabel: "📍 מיקום אחרון — " + (L.he || L.bHe) + " — " + n,
        lpSec: tan ? String(L.he || "").replace(/ — .*$/, "") : (L.he || L.bHe), lpTail: tan ? "פסוק " + n : n };
    }
    // קריאה אחת של כל המאגרים (לצביעת עשרות כפתורים בלי JSON.parse לכל אחד)
    function pmStores() {
      var sn = jget(PM_SN, {}), bih = jget(PM_BIH, []), th = jget(PM_TH, []), lc = jget(PM_LOCAL, {});
      return {
        sn: (sn && typeof sn === "object" && !Array.isArray(sn)) ? sn : {},
        bih: Array.isArray(bih) ? bih : [],
        th: Array.isArray(th) ? th : [],
        thLp: jget(PM_TH_LP, null),
        local: (lc && typeof lc === "object" && !Array.isArray(lc)) ? lc : {}
      };
    }
    function pmSnArr(S, b) { return Array.isArray(S.sn[b]) ? S.sn[b] : []; }
    function pmLocalOf(S, book) { var o = S.local[book]; return (o && typeof o === "object") ? o : {}; }
    function pmBihMode(x) { return x.mode || (x.y === 2 ? "drashot" : x.y === 1 ? "y1" : "y0"); }
    function pmHas(S, m) {
      if (m.st === "sn") return pmSnArr(S, m.b).some(function (x) { return x && x.key === m.key; });
      if (m.st === "bih") return S.bih.some(function (x) { return x && !x.isLastPos && x.y === m.y && x.p === m.p && x.h === m.h; });
      if (m.st === "th") return S.th.indexOf(m.ch) !== -1;
      if (m.st === "local") return (pmLocalOf(S, m.book).bm || []).indexOf(m.key) !== -1;
      return false;
    }
    // האם המיקום האחרון השמור בספר הוא הפסקה הזו
    function pmLpIs(S, m) {
      if (m.st === "sn") return pmSnArr(S, m.b).some(function (x) { return x && x.isLastPos && x.key === m.lpKey; });
      if (m.st === "bih") return S.bih.some(function (x) { return x && x.isLastPos && pmBihMode(x) === m.mode && x.y === m.y && x.p === m.p && x.h === m.h; });
      if (m.st === "th") return !!(S.thLp && S.thLp.ch === m.ch && (S.thLp.v ? S.thLp.v === m.v : m.v === 1));
      if (m.st === "local") { var lp = pmLocalOf(S, m.book).lp; return !!(lp && lp.key === m.key); }
      return false;
    }
    // כתיבת בחירת משתמש — כמו הקוראים: באחסון מלא מפנה מטמון, ואם נכשל — הודעה (_userSetItem, script.js)
    function pmWrite(key, val) {
      var s = JSON.stringify(val);
      if (typeof window._userSetItem === "function") return !!window._userSetItem(key, s);
      try { localStorage.setItem(key, s); return true; } catch (e) { return false; }
    }
    // הוספה/הסרה של סימנייה: true — נוספה, false — הוסרה, null — האחסון נכשל
    function pmToggle(m) {
      var S = pmStores(), had = pmHas(S, m), arr, ok = false;
      if (m.st === "sn") {
        arr = pmSnArr(S, m.b);
        if (had) arr = arr.filter(function (x) { return !x || x.key !== m.key; });
        else arr.unshift({ key: m.key, label: m.label, sub: m.sub || null, ts: Date.now() });
        S.sn[m.b] = arr;
        ok = pmWrite(PM_SN, S.sn);
      } else if (m.st === "bih") {
        arr = S.bih;
        if (had) arr = arr.filter(function (x) { return !x || x.isLastPos || !(x.y === m.y && x.p === m.p && x.h === m.h); });
        else arr.push({ y: m.y, p: m.p, h: m.h, label: m.label, mode: m.mode, ts: Date.now() });
        ok = pmWrite(PM_BIH, arr);
      } else if (m.st === "th") {
        arr = S.th;
        if (had) arr = arr.filter(function (x) { return x !== m.ch; });
        else arr.push(m.ch);
        ok = pmWrite(PM_TH, arr);
      } else if (m.st === "local") {
        var o = pmLocalOf(S, m.book);
        arr = Array.isArray(o.bm) ? o.bm : [];
        if (had) arr = arr.filter(function (x) { return x !== m.key; });
        else arr.push(m.key);
        o.bm = arr;
        S.local[m.book] = o;
        ok = pmWrite(PM_LOCAL, S.local);
      }
      return ok ? !had : null;
    }
    // "מיקום אחרון" — טוגל כמו בקוראים: true — נשמר (מחליף את הקודם של אותו ספר), "removed" — הוסר, false — נכשל
    function pmLpToggle(m) {
      var S = pmStores(), same = pmLpIs(S, m), arr, ok = false;
      if (m.st === "sn") {
        arr = pmSnArr(S, m.b).filter(function (x) { return !x || !x.isLastPos; });
        if (!same) arr.unshift({ key: m.lpKey, label: m.lpLabel, sub: m.sub || null, ts: Date.now(), isLastPos: true });
        S.sn[m.b] = arr;
        ok = pmWrite(PM_SN, S.sn);
      } else if (m.st === "bih") {
        arr = S.bih.filter(function (x) { return !x || !(x.isLastPos && pmBihMode(x) === m.mode); });
        if (!same) arr.unshift({ y: m.y, p: m.p, h: m.h, label: m.lpLabel, isLastPos: true, mode: m.mode, ts: Date.now() });
        ok = pmWrite(PM_BIH, arr);
      } else if (m.st === "th") {
        if (same) { try { localStorage.removeItem(PM_TH_LP); ok = true; } catch (e) {} }
        else ok = pmWrite(PM_TH_LP, { ch: m.ch, v: m.v || null, ts: Date.now() });
      } else if (m.st === "local") {
        var o = pmLocalOf(S, m.book);
        if (same) delete o.lp; else o.lp = { key: m.key, ts: Date.now() };
        S.local[m.book] = o;
        ok = pmWrite(PM_LOCAL, S.local);
      }
      return ok ? (same ? "removed" : true) : false;
    }

    /* ── קורא הלימוד היומי ── */
    function openPlanReader(planId) {
      var old = document.getElementById("lux-plan-reader");
      if (old) {
        // ghost-tap בנייד: נגיעה כפולה מיד אחרי הפתיחה נסגרה מיידית ונראתה כהבהוב
        if (Date.now() - (old.__luxOpenedAt || 0) < 600) return;
        luxModalClose("lux-plan-reader");
        return;
      }
      var pl = null;
      plans().forEach(function (p) { if (p.id === planId) pl = p; });
      if (!pl) return;
      var bk = bookOf(pl.bookId);
      if (!bk) return;
      var from = pl.done;
      var to = Math.min(bk.count, pl.done + pl.perDay);
      // היום שהקורא מציג — הלחיצה נקשרת אליו גם אם הקורא נשאר פתוח אחרי חצות (census א49ב)
      var openDay = todayStr();
      var doneToday = pl.lastDone === openDay && pl.done > 0;
      // סדר שהסתיים, ביום מאוחר יותר ("עיון חוזר") — המנה האחרונה, ו"למדתי" מושבת (census א39)
      var bookDone = pl.done >= bk.count && !doneToday;
      // אם כבר סיים היום — מציגים את המנה של היום (שכבר הושלמה)
      if (doneToday) { from = Math.max(0, pl.done - pl.perDay); to = pl.done; }
      else if (bookDone) { from = (typeof pl.prevDone === "number" && pl.prevDone < bk.count) ? pl.prevDone : Math.max(0, bk.count - pl.perDay); to = bk.count; }
      var dayNum = Math.floor(from / pl.perDay) + 1;
      var totalDays = Math.ceil(bk.count / pl.perDay);
      var ov = document.createElement("div");
      ov.id = "lux-plan-reader";
      ov.__luxOpenedAt = Date.now();
      var hdPct = Math.min(100, Math.round((pl.done / bk.count) * 100));
      ov.innerHTML =
        '<div class="lux-sel-head">' +
          '<div class="lux-sel-titles">' +
            '<h2>' + bk.icon + " " + esc(bk.he) + "</h2>" +
            '<p>יום ' + dayNum + " מתוך " + totalDays + " · " + esc(bk.unit) + " " + (from + 1) + (to > from + 1 ? "–" + to : "") + ' · <b style="color:#f2d98a;">' + hdPct + "%</b></p>" +
          "</div>" +
          '<button type="button" class="lux-sel-close" aria-label="סגור">✕</button>' +
          '<div class="lux-pl-head-prog" aria-hidden="true"><div class="lux-pl-head-fill" style="width:' + hdPct + '%;"></div></div>' +
        "</div>" +
        '<div id="lux-pl-area" class="lux-sel-area holy-text-style"><div class="ux-ph"><p style="text-align:center;color:#94a3b8;padding:2rem;">טוען את הלימוד של היום...</p></div></div>' +
        '<button type="button" id="lux-pl-lpbar" class="lux-pl-lpbar"></button>' +
        '<div class="lux-sel-foot">' +
          '<button type="button" id="lux-pl-fminus" class="lux-sel-fbtn" aria-label="הקטן כתב">−</button>' +
          '<button type="button" id="lux-pl-fplus" class="lux-sel-fbtn" aria-label="הגדל כתב">+</button>' +
          '<button type="button" class="rf-btn" onclick="if(window._openReaderFontPopup)window._openReaderFontPopup()" aria-label="בחירת פונט קריאה" title="בחירת פונט">א</button>' +
          '<span class="lux-sel-foot-sep"></span>' +
          '<button type="button" class="lux-sel-scroll-btn" onclick="window._toggleAutoScroll(\'#lux-pl-area\', this)" aria-label="התחל גלילה אוטומטית">▶</button>' +
          '<button type="button" class="auto-scroll-speed-btn lux-sel-speed" onclick="window._cycleAutoScrollSpeed(this)" aria-label="מהירות גלילה">1x</button>' +
          '<button type="button" id="lux-pl-lp" class="lux-sel-fbtn lux-pl-lp" aria-label="שמור מיקום אחרון בספר" title="שמור מיקום אחרון">📌</button>' +
          '<button type="button" id="lux-pl-done" class="lux-tr-done"' + (bookDone ? " disabled" : "") + ">" + (doneToday ? "✓ הושלם היום" : bookDone ? "🎉 הספר הושלם" : "✓ למדתי — עברו ליום הבא") + "</button>" +
        "</div>";
      document.body.appendChild(ov);
      luxModalOpen("lux-plan-reader");
      var area = ov.querySelector("#lux-pl-area");
      // גודל אחיד לכל האתר — אותו מפתח ואותו בסיס (25px ב-100%) כמו בכל הקוראים
      var fs = parseInt(jget("moadim_prayer_font_size", 100), 10) || 100; // jget — באחסון חסום getItem זורק והקורא נתקע על "טוען" (census א66)
      if (fs < 60 || fs > 200) fs = 100;
      function applyFs() { var _fsAnc = (applyFs._user && window._fontScrollAnchorCapture) ? window._fontScrollAnchorCapture(area) : null; area.style.setProperty("font-size", (fs / 100) * 25 + "px", "important"); if (_fsAnc && window._fontScrollAnchorRestore) window._fontScrollAnchorRestore(_fsAnc); try { localStorage.setItem("moadim_prayer_font_size", fs); } catch (_) {} if (window._btnToastVal && applyFs._user) window._btnToastVal("גודל כתב: " + fs + "%"); applyFs._user = false; }
      applyFs();
      ov.querySelector("#lux-pl-fplus").addEventListener("click", function () { fs = Math.min(200, luxFsNow(fs) + 10); applyFs._user = true; applyFs(); });
      ov.querySelector("#lux-pl-fminus").addEventListener("click", function () { fs = Math.max(60, luxFsNow(fs) - 10); applyFs._user = true; applyFs(); });
      ov.querySelector(".lux-sel-close").addEventListener("click", function () { luxModalClose("lux-plan-reader"); });
      // ── סימניות ומיקום אחרון (11/2026) — נכתבים למאגר של הספר הראשי; ראו "סימניות ומיקום אחרון" למעלה ──
      var pmUnits = {};        // אינדקס יחידה → { loc, slots } של מה שמוצג כרגע
      var pmLpEl = null;       // הפסקה של המיקום האחרון, אם היא במנה שמוצגת
      var lpBar = ov.querySelector("#lux-pl-lpbar"), lpBtn = ov.querySelector("#lux-pl-lp");
      function pmParas() { return area.querySelectorAll("p.lux-sel-para[data-u]"); }
      function pmMarkOfEl(p) {
        var u = +p.getAttribute("data-u");
        return pmMark(bk, u, pmUnits[u], +p.getAttribute("data-pi"));
      }
      function pmBtnHtml(u, k, on, name) {
        var t = "סימנייה — " + esc(name);
        return '<div class="sn-vbm-row lux-pm-row"><button type="button" class="sn-vbm lux-pm-btn' + (on ? " on" : "") +
          '" data-u="' + u + '" data-pi="' + k + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + t + '" title="' + t + '">' +
          (on ? "🔖 מסומן" : "🔖 סמן") + "</button></div>";
      }
      // השורה שמעל הסרגל: מוצגת רק כשהמיקום האחרון של הספר נמצא במנה שעל המסך, ולחיצה עליה קופצת אליו
      function pmSyncLp(S) {
        S = S || pmStores();
        var ps = pmParas(), el = null, mk = null;
        for (var i = 0; i < ps.length; i++) {
          var m = pmMarkOfEl(ps[i]);
          if (m && pmLpIs(S, m)) { el = ps[i]; mk = m; break; }
        }
        pmLpEl = el;
        if (!lpBar) return;
        lpBar.classList.toggle("show", !!el);
        // שם הסעיף מתקצר ב-… כשאין מקום; מספר הפסקה והכפתור נשארים תמיד
        lpBar.innerHTML = el ? '<span class="lux-pl-lpbar-t">📍<span> מיקום אחרון</span></span>' +
          '<span class="lux-pl-lpbar-s">' + esc(mk.lpSec || "") + '</span><span class="lux-pl-lpbar-n">' + esc(mk.lpTail || "") + "</span>" +
          '<span class="lux-pl-lpbar-go">מעבר</span>' : "";
        if (el) lpBar.setAttribute("aria-label", "מעבר למיקום האחרון — " + (mk.lpSec || "") + " " + (mk.lpTail || ""));
      }
      // כפתור "🔖 סמן" מעל כל פסקה (בתהילים — מתחת לכותרת הפרק, כי שם הסימנייה היא לפרק שלם)
      function pmDecorate() {
        var S = pmStores();
        area.querySelectorAll("h3.lux-pl-unit[data-u]").forEach(function (h) {
          var u = +h.getAttribute("data-u"), U = pmUnits[u];
          if (!U || !U.loc || U.loc.st !== "th" || !U.slots.length) return;
          h.insertAdjacentHTML("afterend", pmBtnHtml(u, -1, pmHas(S, U.loc), "פרק " + heNum(U.loc.ch)));
        });
        Array.prototype.forEach.call(pmParas(), function (p) {
          var m = pmMarkOfEl(p);
          if (m && m.show) p.insertAdjacentHTML("beforebegin", pmBtnHtml(p.getAttribute("data-u"), p.getAttribute("data-pi"), pmHas(S, m), m.name));
        });
        pmSyncLp(S);
      }
      // הפסקה שבראש אזור הקריאה — אותו חישוב כמו בקורא הספרייה (_snCurrentVisiblePara)
      function pmVisiblePara() {
        var ps = pmParas(), top = area.getBoundingClientRect().top, best = null, bestD = Infinity;
        for (var i = 0; i < ps.length; i++) {
          var r = ps[i].getBoundingClientRect();
          if (r.bottom < top) continue;
          var d = Math.abs(r.top - top - 40);
          if (d < bestD) { bestD = d; best = ps[i]; }
        }
        return best;
      }
      function pmLpFlash(cls) {
        if (!lpBtn) return;
        clearTimeout(lpBtn.__pmT);
        lpBtn.classList.remove("lux-pl-lp-ok", "lux-pl-lp-off");
        lpBtn.classList.add(cls);
        lpBtn.__pmT = setTimeout(function () { lpBtn.classList.remove(cls); }, cls === "lux-pl-lp-ok" ? 3000 : 1600);
      }
      if (lpBtn) lpBtn.addEventListener("click", function () {
        var p = pmVisiblePara(), m = p ? pmMarkOfEl(p) : null;
        if (!m) return;
        var res = pmLpToggle(m);
        if (!res) return;   // האחסון מלא/חסום — _userSetItem כבר הודיע
        if (res === "removed") {
          if (typeof window.showBookmarkRemovedToast === "function") window.showBookmarkRemovedToast("🎈 המיקום האחרון הוסר");
          pmLpFlash("lux-pl-lp-off");
        } else {
          if (typeof window.showToast === "function") window.showToast("📌 נשמר מיקום אחרון — לחיצה נוספת תסיר", "success", 2500);
          pmLpFlash("lux-pl-lp-ok");
        }
        pmSyncLp();
      });
      if (lpBar) lpBar.addEventListener("click", function () {
        var el = pmLpEl;
        if (!el || !el.isConnected) { pmSyncLp(); return; }
        // 40px מראש האזור — הנקודה שלפיה pmVisiblePara מזהה את הפסקה (📌 מיד אחרי הקפיצה = אותה פסקה),
        // ומשאיר מקום לכפתור הסימנייה שמעליה
        area.scrollTop += el.getBoundingClientRect().top - area.getBoundingClientRect().top - 40;
        el.classList.remove("lux-pm-flash");
        void el.offsetWidth;
        el.classList.add("lux-pm-flash");
        setTimeout(function () { el.classList.remove("lux-pm-flash"); }, 1800);
      });
      area.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest ? e.target.closest(".lux-pm-btn") : null;
        if (!btn) return;
        var u = +btn.getAttribute("data-u"), k = +btn.getAttribute("data-pi"), U = pmUnits[u];
        var m = !U ? null : (k < 0 ? U.loc : pmMark(bk, u, U, k));
        if (!m) return;
        var added = pmToggle(m);
        if (added === null) return;   // האחסון מלא/חסום — בלי "נשמרה" שקרי
        btn.classList.toggle("on", added);
        btn.setAttribute("aria-pressed", added ? "true" : "false");
        btn.textContent = added ? "🔖 מסומן" : "🔖 סמן";
        if (added) { if (typeof window.showToast === "function") window.showToast("🔖 הסימנייה נשמרה", "success", 2200); }
        else if (typeof window.showBookmarkRemovedToast === "function") window.showBookmarkRemovedToast();
      });
      var doneBtn = ov.querySelector("#lux-pl-done");
      if (doneToday || bookDone) doneBtn.classList.add("lux-tr-done-on");
      doneBtn.addEventListener("click", function () {
        var all = plans();
        var cur = null;
        all.forEach(function (p) { if (p.id === planId) cur = p; });
        if (!cur) return;
        // לחיצה שנייה — ביטול הסימון של היום וחזרה למצב הקודם
        if (cur.lastDone === openDay && cur.done > 0) {
          cur.done = (typeof cur.prevDone === "number") ? cur.prevDone : Math.max(0, cur.done - cur.perDay);
          cur.streak = (typeof cur.prevStreak === "number") ? cur.prevStreak : Math.max(0, (cur.streak || 0) - 1);
          cur.lastDone = cur.prevLast || null;
          delete cur.prevDone;
          delete cur.prevStreak;
          delete cur.prevLast;
          savePlans(all);
          unrecordStudyDay(openDay);
          doneBtn.classList.remove("lux-tr-done-on");
          doneBtn.textContent = "✓ למדתי — עברו ליום הבא";
          if (typeof window.showToast === "function") {
            window.showToast("הסימון בוטל — המנה של היום מחכה לכם", "info", 2400);
          }
          renderRow();
          return;
        }
        // הספר כבר הושלם, או שכבר סומן יום מאוחר יותר (קורא שנשאר פתוח מאתמול) — אין מה לסמן
        if (cur.done >= bk.count || (cur.lastDone && cur.lastDone > openDay)) { renderRow(); return; }
        cur.prevDone = cur.done;
        cur.prevLast = cur.lastDone || null;
        cur.prevStreak = cur.streak || 0;
        cur.done = Math.min(bk.count, cur.done + cur.perDay);
        // רצף — רק ימים רצופים (census א37: עד 10/2026 עלה בכל "למדתי", גם אחרי הפסקה)
        cur.streak = cur.lastDone === plDayBefore(openDay) ? (cur.streak || 0) + 1 : 1;
        cur.lastDone = openDay;
        savePlans(all);
        recordStudyDay(openDay);
        doneBtn.classList.add("lux-tr-done-on");
        doneBtn.textContent = "✓ הושלם היום";
        luxConfetti();
        if (cur.done >= bk.count) {
          // סיום ספר שלם — חגיגת "הדרן עלך" מלאה
          if (typeof window.luxSiyum === "function") window.luxSiyum(bk.he);
          else if (typeof window.showToast === "function") window.showToast("🎉 מזל טוב! סיימתם את " + bk.he + " כולו!", "success", 4000);
        } else if (typeof window.showToast === "function") {
          window.showToast("🎯 כל הכבוד! " + (daysLeft(cur, bk) === 1 ? "נותר יום אחד" : "נותרו " + daysLeft(cur, bk) + " ימים") + " לסיום " + bk.he, "success", 3000);
        }
        renderRow();
      });
      // ── נושאי כלים — כפתור 📖 + חלונית בחירה עם תיאורים, באותה לוגיקה של
      // בורר המפרשים בקורא התנ"ך (אוחד ספטמבר 2026). האחסון נשאר lux_plan_cm
      // לפי אינדקסים — לא נוגעים בפורמט (המערכים append-only). ──
      var CM_KEY = "lux_plan_cm";
      var cmAll = jget(CM_KEY, {});
      var cmOn = (cmAll[bk.id] || []).slice();
      var PL_CM_DESC = {
        'רש"י': "פרשן הפשט הגדול — יסוד כל לימוד",
        "מצודת דוד": "ביאור העניין — פירוש שווה לכל נפש",
        "מצודת ציון": "ביאור המילים הקשות",
        "ברטנורא": "רבי עובדיה מברטנורא — הפירוש היסודי למשנה",
        'רמב"ם': 'פירוש המשנה לרמב"ם',
        "עיקר תוספות יום טוב": "תמצית התוספות יום טוב על המשנה",
        "תפארת ישראל (יכין)": 'רבי ישראל ליפשיץ — ביאור "יכין" למשנה',
        "משנה ברורה": "החפץ חיים — הלכה למעשה על אורח חיים",
        "באר היטב": "תמצית דברי האחרונים",
        "ביאור הלכה": "הרחבות והכרעות של החפץ חיים",
        "כף החיים": "הלכה עם קבלה — מנהגי הספרדים",
        "שולחן ערוך": "לשון מרן רבי יוסף קארו",
        "תוספות": "בעלי התוספות — קושיות, השוואות והעמקה"
      };
      if (bk.cm && bk.cm.length) {
        var cmBar = document.createElement("div");
        cmBar.className = "lux-pl-cmbar";
        cmBar.innerHTML = '<button type="button" id="lux-pl-cm-btn" class="lux-pl-cm-mainbtn" aria-haspopup="dialog" aria-expanded="false">📖 נושאי כלים' +
          '<span id="lux-pl-cm-badge" class="lux-pl-cm-badge"' + (cmOn.length ? "" : ' style="display:none;"') + ">" + cmOn.length + "</span></button>";
        area.insertAdjacentElement("beforebegin", cmBar);
        var cmPop = document.createElement("div");
        cmPop.id = "lux-pl-cm-pop";
        cmPop.className = "lux-pl-cmpop";
        cmPop.setAttribute("role", "dialog");
        cmPop.setAttribute("aria-label", "בחירת נושאי כלים");
        cmPop.style.display = "none";
        var cmBd = document.createElement("div");
        cmBd.className = "lux-pl-cmpop-bd";
        cmBd.style.display = "none";
        ov.appendChild(cmBd); ov.appendChild(cmPop);
        function plCmRender() {
          var chips = bk.cm.map(function (c, ci) {
            var on = cmOn.indexOf(ci) >= 0;
            var desc = PL_CM_DESC[c.he] || "";
            return '<button type="button" class="lux-pl-cmchip2' + (on ? " on" : "") + '" data-ci="' + ci + '" aria-pressed="' + (on ? "true" : "false") + '">' +
              '<span class="lux-pl-cmchip2-t">' + (on ? "✓ " : "") + esc(c.he) + "</span>" +
              (desc ? '<span class="lux-pl-cmchip2-d">' + esc(desc) + "</span>" : "") +
              "</button>";
          }).join("");
          cmPop.innerHTML =
            '<div class="lux-pl-cmpop-head">' +
              '<button type="button" class="lux-pl-cmpop-x" aria-label="סגור">✕</button>' +
              '<div class="lux-pl-cmpop-title">📖 נושאי כלים' + (cmOn.length ? ' <span>(' + cmOn.length + " פעילים)</span>" : "") + "</div>" +
              (cmOn.length ? '<button type="button" class="lux-pl-cmpop-clear">נקה הכל</button>' : '<span style="width:30px;flex-shrink:0;"></span>') +
            "</div>" +
            '<div class="lux-pl-cmpop-list">' + chips + "</div>";
        }
        function plCmSync() {
          var badge = document.getElementById("lux-pl-cm-badge");
          if (badge) { badge.textContent = cmOn.length; badge.style.display = cmOn.length ? "" : "none"; }
        }
        // הסתרה/הצגה בפועל — בלי לגעת בהיסטוריה
        function plCmShow(on) {
          if (on) plCmRender();
          cmPop.style.display = on ? "" : "none";
          cmBd.style.display = on ? "" : "none";
          var btn = document.getElementById("lux-pl-cm-btn");
          if (btn) btn.setAttribute("aria-expanded", on ? "true" : "false");
        }
        // (11/2026) היסטוריה-בטוח כמו בוררי נושאי הכלים של script.js: "חזור"/Escape סוגרים
        // את החלונית בלבד ולא את הקורא שמתחתיה; סגירה יזומה (✕/רקע/כפתור) — דרך ההיסטוריה
        if (window._popupHideHandlers) window._popupHideHandlers["lux-pl-cm-pop"] = function () { plCmShow(false); };
        function plCmToggle(open) {
          var isOpen = cmPop.style.display !== "none";
          var willOpen = typeof open === "boolean" ? open : !isOpen;
          if (willOpen === isOpen) return;
          if (willOpen) {
            plCmShow(true);
            if (typeof window.pushModalState === "function") window.pushModalState("lux-pl-cm-pop");
          } else if (typeof window._popupHistoryClose === "function") window._popupHistoryClose("lux-pl-cm-pop");
          else plCmShow(false);
        }
        cmBar.addEventListener("click", function (e) {
          if (e.target.closest("#lux-pl-cm-btn")) plCmToggle();
        });
        cmBd.addEventListener("click", function () { plCmToggle(false); });
        cmPop.addEventListener("click", function (e) {
          if (e.target.closest(".lux-pl-cmpop-x")) { plCmToggle(false); return; }
          if (e.target.closest(".lux-pl-cmpop-clear")) {
            cmOn.length = 0;
            cmAll[bk.id] = cmOn; jset(CM_KEY, cmAll);
            if (window._btnToastOff) window._btnToastOff("נושאי כלים");
            plCmRender(); plCmSync(); renderContent();
            return;
          }
          var b = e.target.closest("[data-ci]");
          if (!b) return;
          var ci = parseInt(b.getAttribute("data-ci"), 10);
          var at = cmOn.indexOf(ci);
          if (at >= 0) cmOn.splice(at, 1); else cmOn.push(ci);
          cmAll[bk.id] = cmOn;
          jset(CM_KEY, cmAll);
          var nm = (bk.cm[ci] && bk.cm[ci].he) || "נושא כלים";
          if (at >= 0) { if (window._btnToastOff) window._btnToastOff(nm); }
          else if (window._btnToastOn) window._btnToastOn(nm);
          plCmRender(); plCmSync(); renderContent();
        });
      }

      // טעינת היחידות של היום — ברצף, עם כותרת לכל יחידה + נושאי כלים פעילים
      var loadToken = 0;
      function renderContent() {
        var token = ++loadToken;
        var html = "";
        var idx = from;
        // "טוען..." מופיע רק אם הטעינה באמת נמשכת (.ux-ph — אחרי 0.45 שנ'), והטקסט נכנס ברכות
        // רק אם ההודעה הספיקה להיראות (_uxSoftIn). עד 09/2026: ההודעה הבהבה לרגע והתחלפה
        // בבת אחת בטקסט — "נפתח ואז נטען מחדש"
        area.innerHTML = '<div class="ux-ph"><p style="text-align:center;color:#94a3b8;padding:2rem;">טוען את הלימוד של היום...</p></div>';
        pmUnits = {};
        pmSyncLp();
        var ph = typeof window._uxPhMark === "function" ? window._uxPhMark() : null;
        // נושאי הכלים המסומנים ordered משובצים בתוך טקסט היחידה לפי דיבור-המתחיל — אותו מנגנון
        // כמו בקורא "ספרים נוספים" (_buildTextWithInlineComments, script.js); שכבה בלי ordered
        // (טקסט השו"ע כ"פירוש" של המשנה ברורה) מוצגת כבלוק אחרי היחידה. בלוקים ששכבה לא
        // הצליחה לאתר מוצבים אחרי קודמם — לא נערמים בסוף.
        var isDark = document.documentElement.classList.contains("dark");
        function loadCms(i, unitHtml, doneCb) {
          var list = [];
          (bk.cm || []).forEach(function (c, k) { if (cmOn.indexOf(k) >= 0) list.push(c); });
          var tail = "";
          (function next(k) {
            if (token !== loadToken) return;
            if (k >= list.length) return doneCb(unitHtml + tail);
            var cmRef = list[k].ref(i);
            if (!cmRef) return next(k + 1);   // אין כיסוי לסימן זה (כף החיים יו"ד מעבר לקי"ט)
            fetchRefText(cmRef, function (paras) {
              if (token !== loadToken) return;
              if (paras && paras.length) {
                var c = list[k];
                if (c.ordered && unitHtml && typeof window._buildTextWithInlineComments === "function") {
                  unitHtml = window._buildTextWithInlineComments(unitHtml, paras, {
                    label: c.he, emoji: "📖", color: c.color || "#7c3aed", ordered: true,
                    // במצב כהה הרקע של הקורא כהה — צבעי הטקסט של הבלוק (inline !important) מותאמים
                    diburColor: isDark ? "#f2d98a" : "#b45309", textColor: isDark ? "#e2e8f0" : "#334155"
                  });
                } else {
                  tail += '<div class="lux-pl-cm"><div class="lux-pl-cm-t">' + esc(c.he) + "</div>" +
                    paras.map(function (p) { return '<p class="lux-pl-cm-p">' + p + "</p>"; }).join("") + "</div>";
                }
              }
              next(k + 1);
            });
          })(0);
        }
        function loadNext() {
          if (token !== loadToken) return;
          if (idx >= to) {
            area.innerHTML = html + '<div class="lux-sel-credit">✦<br>לימוד פורה! 🙌</div>';
            try { pmDecorate(); } catch (ePm) {}
            area.scrollTop = 0;
            if (typeof window._uxSoftIn === "function") window._uxSoftIn(area.children, ph);
            return;
          }
          var i = idx++;
          fetchRefText(bk.ref(i), function (paras, raw) {
            if (token !== loadToken) return;
            html += '<h3 class="lux-pl-unit" data-u="' + i + '">' + esc(bk.label ? bk.label(i) : bk.unit + " " + (i + 1)) + "</h3>";
            // data-u / data-pi — היחידה והמקום של הפסקה בה; לפיהם pmDecorate משבץ את כפתורי הסימנייה
            var slots = paras ? pmSlots(raw) : [];
            pmUnits[i] = { loc: pmUnitLoc(bk, i), slots: slots.length === (paras ? paras.length : 0) ? slots : [] };
            var unitHtml = paras ? paras.map(function (p, k) { return '<p class="lux-sel-para" data-u="' + i + '" data-pi="' + k + '">' + p + "</p>"; }).join("") : "";
            if (!paras) html += '<p style="color:#b45309;text-align:center;">לא הצלחנו לטעון חלק זה — בדקו את החיבור.</p>';
            loadCms(i, unitHtml, function (withCms) { html += withCms; loadNext(); });
          });
        }
        loadNext();
      }
      renderContent();
    }
    window.luxOpenPlanReader = openPlanReader;
    // סיכום תוכניות לימוד — נשלח לווידג'טים של האפליקציה (§ appBridge) — שם ספר, התקדמות, יחידה
    window._luxPlansSummary = function () {
      try {
        // סדר שהספר שלו לא נמצא — לא נשלח לווידג'טים (census א45)
        return plans().filter(function (p) { return !!bookOf(p.bookId); }).map(function (p) {
          var bk = bookOf(p.bookId);
          return {
            id: p.id,
            he: bk ? bk.he : String(p.bookId || ""),
            done: p.done || 0,
            count: bk ? bk.count : 0,
            unit: bk ? bk.unit : "",
            perDay: p.perDay || 1,
            streak: planLiveStreak(p),
            doneToday: p.lastDone === todayStr()
          };
        });
      } catch (e) { return []; }
    };

    /* סולם משכי סיום — מדרגות נדיבות, משבוע ועד 3 שנים */
    var DUR = [7, 10, 14, 21, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 182, 210, 240, 270, 300, 330, 365, 425, 485, 545, 605, 665, 730, 790, 850, 910, 1000, 1095];
    function fmtMin(m) {
      if (m < 60) return m + " דקות";
      if (m === 60) return "שעה";
      if (m === 90) return "שעה וחצי";
      if (m === 120) return "שעתיים";
      if (m === 180) return "3 שעות";
      // שעות ודקות אמיתיות (עד 10/2026 כל מה שמעל שעתיים יצא "שעתיים ו־1880 דק'")
      var h = Math.floor(m / 60), r = m % 60;
      var hs = h === 1 ? "שעה" : h === 2 ? "שעתיים" : h + " שעות";
      if (!r) return hs;
      if (r === 30) return hs + " וחצי";
      return hs + " ו־" + r + " דק'";
    }
    function fmtDur(d) {
      if (d === 7) return "שבוע";
      if (d === 14) return "שבועיים";
      if (d === 21) return "3 שבועות";
      if (d < 30) return nDays(d);
      if (d === 30) return "חודש";
      if (d === 45) return "חודש וחצי";
      if (d === 60) return "חודשיים";
      if (d === 182) return "חצי שנה";
      if (d === 365) return "שנה";
      if (d === 545) return "שנה וחצי";
      if (d === 730) return "שנתיים";
      if (d === 1095) return "3 שנים";
      if (d < 360) return Math.round(d / 30.4) + " חודשים";
      var months = Math.round((d - 365) / 30.4);
      if (d < 700) return months > 0 ? "שנה ו־" + months + " חודשים" : "שנה";
      var m2 = Math.round((d - 730) / 30.4);
      return m2 > 0 ? "שנתיים ו־" + m2 + " חודשים" : "שנתיים";
    }
    // תאריך עברי מלא ("כ"ג בתשרי תשפ"ז") — נשען על העזרים הגלובליים של script.js
    // (getHebrewDateString / hebrewizeYearDigits); בכשל מחזיר "" והמציג נופל ללועזי בלבד
    var _hebYearFmt = null;
    function hebDateFull(d) {
      try {
        var s = (typeof window.getHebrewDateString === "function") ? window.getHebrewDateString(d) : "";
        if (!s) return "";
        if (!_hebYearFmt) _hebYearFmt = new Intl.DateTimeFormat("he-IL-u-ca-hebrew", { year: "numeric" });
        var y = _hebYearFmt.format(d);
        if (typeof window.hebrewizeYearDigits === "function") y = window.hebrewizeYearDigits(y);
        return s + " " + y;
      } catch (e) { return ""; }
    }
    /* ── תגי התמדה בלימוד — רצף יומי; מתאפסים בכל תחילת חצי שנה ── */
    var STREAK_KEY = "lux_plan_streak_v1";
    // רשימת ימי-לימוד (עד 60 אחרונים) — לרצועת השבוע בכרטיסי הסדר; מפתח חדש ונוסף,
    // אינו משנה את מבני הנתונים הקיימים (lux_study_plans_v1 / lux_plan_streak_v1)
    var DAYS_KEY = "lux_plan_days_v1";
    function _recordDayList(day) {
      var a = jget(DAYS_KEY, []);
      var t = day || todayStr();
      if (a.indexOf(t) === -1) { a.push(t); a.sort(); if (a.length > 60) a = a.slice(-60); jset(DAYS_KEY, a); }
    }
    function _unrecordDayList(day) {
      var a = jget(DAYS_KEY, []);
      var i = a.indexOf(day || todayStr());
      if (i !== -1) { a.splice(i, 1); jset(DAYS_KEY, a); }
    }
    // ימים שלמים שעברו מתאריך "YYYY-MM-DD" (מקומי) ועד היום — לסטטוס הקצב
    function _plDayDiff(iso) {
      try {
        var p = String(iso || "").split("-");
        if (p.length !== 3) return 0;
        var a = new Date(+p[0], +p[1] - 1, +p[2]);
        var n = new Date();
        var b = new Date(n.getFullYear(), n.getMonth(), n.getDate());
        return Math.max(0, Math.round((b - a) / 86400000));
      } catch (e) { return 0; }
    }
    function halfYearId() {
      var d = new Date();
      return d.getFullYear() + (d.getMonth() < 6 ? "H1" : "H2");
    }
    function planStreak() {
      var s = jget(STREAK_KEY, { last: null, count: 0, period: halfYearId() });
      if (s.period !== halfYearId()) s = { last: null, count: 0, period: halfYearId() };
      return s;
    }
    var STUDY_BADGES = [
      { at: 3, i: "🎯", t: "3 ימי התמדה בלימוד" },
      { at: 7, i: "🥉", t: "שבוע התמדה בלימוד" },
      { at: 14, i: "🏅", t: "שבועיים התמדה בלימוד" },
      { at: 30, i: "🥈", t: "חודש התמדה בלימוד" },
      { at: 60, i: "🥇", t: "חודשיים התמדה בלימוד" },
      { at: 100, i: "🏆", t: "100 ימי התמדה בלימוד" },
      { at: 150, i: "💎", t: "150 ימי התמדה בלימוד" }
    ];
    // נצרך גם למסך ההישגים (סעיף 31) — לכן נחשף על window
    window._luxStudyBadges = function () {
      var c = planStreak().count;
      return STUDY_BADGES.map(function (b) { return { i: b.i, t: b.t + " (החצי־שנה הנוכחי)", on: c >= b.at }; });
    };
    function badgePopup(b) {
      // פופאפ חדש מחליף פופאפ תג קיים — חציית שני ספים בבת אחת לא עורמת שניים
      document.querySelectorAll(".lux-badge-pop").forEach(function (p) { p.remove(); });
      var el = document.createElement("div");
      el.className = "lux-badge-pop";
      el.innerHTML =
        '<div class="lux-badge-pop-in">' +
          '<span class="lux-badge-ico">' + b.i + "</span>" +
          "<h3>🎉 תג חדש נפתח!</h3>" +
          "<p>" + b.t + "</p>" +
          '<small>התגים מתאפסים בכל תחילת חצי שנה — המשיכו להתמיד 💪</small>' +
        "</div>";
      document.body.appendChild(el);
      try { if (typeof luxConfetti === "function") luxConfetti(); } catch (e) {}
      setTimeout(function () {
        el.classList.add("lux-badge-pop-out");
        setTimeout(function () { el.remove(); }, 500);
      }, 4200);
      el.addEventListener("click", function () { el.remove(); });
    }
    // day = היום שהקורא מציג (census א49ב) — ברירת מחדל היום
    function recordStudyDay(day) {
      var today = day || todayStr();
      _recordDayList(today);
      var s = planStreak();
      if (s.last === today || (s.last && s.last > today)) return;
      var yst = plDayBefore(today);
      var before = s.count;
      s.count = (s.last === yst) ? s.count + 1 : 1;
      s.last = today;
      s.period = halfYearId();
      // חלון התג — פעם אחת לכל סף בחצי השנה: ביטול "למדתי" וסימון מחדש לא מקפיצים אותו שוב (census א40)
      var popped = s.popped || 0;
      STUDY_BADGES.forEach(function (b) {
        if (before < b.at && s.count >= b.at && popped < b.at) {
          s.popped = Math.max(s.popped || 0, b.at);
          setTimeout(function () { badgePopup(b); }, 800);
        }
      });
      jset(STREAK_KEY, s);
    }
    // ביטול יום הלימוד של היום (לחיצה שנייה על "למדתי") — מחזיר את הרצף לאחור
    function unrecordStudyDay(day) {
      var t = day || todayStr();
      // אם תוכנית אחרת עדיין מסומנת "נלמד היום" — היום עדיין יום-לימוד:
      // לא מוחקים את נקודת-היום ברצועה ולא מפחיתים את הרצף
      try {
        if (plans().some(function (p) { return p.lastDone === t; })) return;
      } catch (e) {}
      _unrecordDayList(t);
      var s = planStreak();
      if (s.last !== t) return;
      var yst = plDayBefore(t);
      s.count = Math.max(0, s.count - 1);
      s.last = s.count > 0 ? yst : null;
      jset(STREAK_KEY, s);
    }

    /* ── אשף הוספת סדר לימוד ── */
    function openWizard() {
      var selBook = null, mode = "minutes", minutes = 10, targetDays = 30;
      var ov = luxSheet("lux-plan-wizard",
        // עיצוב האשף (09/2026): מבנה עשיר — כותרת עם בועת אייקון, מספרי-שלב זהב,
        // כרטיסי ספרים, מתג-קטעים וסיכום מודגש. כל ה-ids והמחלקות התפקודיות נשמרו;
        // הסגנון כולו בסקופ #lux-plan-wizard ב-style.css (לא נוגע בשאר ה-luxSheets).
        '<div class="lux-pw-head">' +
          '<span class="lux-pw-head-ico" aria-hidden="true">🎯</span>' +
          '<h3 class="lux-sheet-title">סדר לימוד אישי חדש</h3>' +
          '<p class="lux-sheet-note">בחרו ספר, קבעו קצב — והאתר יחלק לכם אותו לימים ויעקוב אחרי ההתקדמות</p>' +
        "</div>" +
        '<h4 class="lux-pw-step"><span class="lux-pw-stepnum">1</span> באיזה ספר נלמד?</h4>' +
        '<div class="lux-pw-books">' +
        // תנ"ך ותלמוד בבלי — כרטיסי-שער: לחיצה פותחת חלונית לבחירת ספר/מסכת או הכל
        '<button type="button" class="lux-pw-book lux-pw-group" data-group="tanach">' +
          '<span class="lux-pw-book-ico" aria-hidden="true">📕</span>' +
          '<span class="lux-pw-book-name">תנ"ך <span class="lux-pw-group-arrow" aria-hidden="true">▾</span></span>' +
          '<small>ספר אחד, כמה ספרים — או הכל</small></button>' +
        '<button type="button" class="lux-pw-book lux-pw-group" data-group="talmud">' +
          '<span class="lux-pw-book-ico" aria-hidden="true">📖</span>' +
          '<span class="lux-pw-book-name">תלמוד בבלי <span class="lux-pw-group-arrow" aria-hidden="true">▾</span></span>' +
          '<small>מסכת אחת, כמה מסכתות — או כל הש"ס</small></button>' +
        CATALOG.filter(function (b) { return !b.hidden; }).map(function (b) {
          return '<button type="button" class="lux-pw-book" data-id="' + b.id + '">' +
            '<span class="lux-pw-book-ico" aria-hidden="true">' + b.icon + "</span>" +
            '<span class="lux-pw-book-name">' + esc(b.he) + "</span>" +
            '<small>' + esc(nUnits(b.count, b)) + "</small></button>";
        }).join("") + "</div>" +
        '<h4 class="lux-pw-step"><span class="lux-pw-stepnum">2</span> באיזה קצב?</h4>' +
        '<div class="lux-pw-modes">' +
          '<button type="button" id="lux-pw-m-min" class="lux-sheet-secondary lux-pw-mode lux-pw-mode-on">⏱️ לפי דקות ביום</button>' +
          '<button type="button" id="lux-pw-m-days" class="lux-sheet-secondary lux-pw-mode">🗓️ לפי תאריך יעד</button>' +
        "</div>" +
        '<div id="lux-pw-min-box">' +
          '<label class="lux-dt-lbl">כמה דקות ביום נוח לכם ללמוד? <span style="font-weight:400;">(החליקו לבחירה — עד 3 שעות)</span></label>' +
          '<div class="lux-pw-slider-row">' +
            '<input type="range" id="lux-pw-min" min="5" max="180" step="5" value="10" class="lux-pw-range" aria-label="דקות לימוד ביום">' +
            '<span id="lux-pw-min-lbl" class="lux-pw-slider-val">10 דקות</span>' +
          "</div>" +
        "</div>" +
        '<div id="lux-pw-days-box" style="display:none;">' +
          '<label class="lux-dt-lbl">תוך כמה זמן תרצו לסיים? <span style="font-weight:400;">(החליקו לבחירה — עד 3 שנים)</span></label>' +
          '<div class="lux-pw-slider-row">' +
            '<input type="range" id="lux-pw-days" min="0" max="' + (DUR.length - 1) + '" step="1" value="4" class="lux-pw-range" aria-label="משך הלימוד עד הסיום">' +
            '<span id="lux-pw-days-lbl" class="lux-pw-slider-val">' + fmtDur(DUR[4]) + "</span>" +
          "</div>" +
        "</div>" +
        '<div id="lux-pw-summary" class="lux-dt-out" style="display:none;"></div>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-pw-create" disabled style="opacity:0.5;">✨ צרו לי סדר לימוד</button>' +
          '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
        "</div>");
      if (!ov) return;
      function calc() {
        if (!selBook) return null;
        var perDay, total;
        if (mode === "minutes") {
          perDay = Math.max(1, Math.round(minutes / selBook.min));
          total = Math.ceil(selBook.count / perDay);
        } else {
          perDay = Math.max(1, Math.ceil(selBook.count / targetDays));
          total = Math.ceil(selBook.count / perDay);
        }
        return { perDay: perDay, totalDays: total, estMin: perDay * selBook.min };
      }
      function repaint() {
        var sum = ov.querySelector("#lux-pw-summary");
        var btn = ov.querySelector("#lux-pw-create");
        var c = calc();
        if (!c) { sum.style.display = "none"; btn.disabled = true; btn.style.opacity = "0.5"; return; }
        var end = new Date(Date.now() + c.totalDays * 86400000);
        // תאריך הסיום — עברי תחילה (בקשת בעל האתר, 09/2026), הלועזי בסוגריים
        var hd = hebDateFull(end);
        var gd = end.toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
        sum.style.display = "block";
        sum.innerHTML =
          '<div class="lux-pw-sum-title">' + selBook.icon + " התוכנית שלכם — " + esc(selBook.he) + "</div>" +
          '<div class="lux-pw-sum-grid">' +
            '<div class="lux-pw-sum-cell"><b>' + c.perDay + "</b><span>" + esc(c.perDay > 1 ? unitsOf(selBook) : selBook.unit) + " ביום</span></div>" +
            '<div class="lux-pw-sum-cell"><b>~' + c.estMin + "</b><span>דקות ביום</span></div>" +
            '<div class="lux-pw-sum-cell"><b>' + c.totalDays + "</b><span>" + (c.totalDays === 1 ? "יום לסיום" : "ימים לסיום") + "</span></div>" +
          "</div>" +
          '<div class="lux-pw-sum-date">🗓️ סיום בסביבות <b>' + (hd || gd) + "</b>" +
            (hd ? ' <span class="lux-pw-sum-greg">(' + gd + ")</span>" : "") + " בע\"ה</div>";
        btn.disabled = false;
        btn.style.opacity = "1";
      }
      // כרטיסי-השער (תנ"ך/תלמוד) מציגים את הבחירה שנעשתה בחלונית; בבחירת ספר רגיל —
      // מחזירים אותם לכיתוב המקורי
      function resetGroupCards() {
        ov.querySelectorAll(".lux-pw-group").forEach(function (g) {
          var s = g.querySelector("small");
          if (s && g.__defSmall) s.textContent = g.__defSmall;
        });
      }
      ov.querySelectorAll(".lux-pw-book[data-id]").forEach(function (b) {
        b.addEventListener("click", function () {
          selBook = bookOf(b.getAttribute("data-id"));
          ov.querySelectorAll(".lux-pw-book").forEach(function (x) { x.classList.toggle("lux-pw-book-on", x === b); });
          resetGroupCards();
          repaint();
        });
      });
      /* ── חלונית בחירת-משנה: מסמנים ספר/מסכת אחד או כמה יחד — ומאשרים למטה.
         בחירה של ספר בודד/חטיבה שלמה/הכל ממופה למזהה הקנוני הקיים; כל צירוף
         אחר נשמר כמזהה tan-multi-/tal-multi- (משוחזר ב-bookOf בכל טעינה). ── */
      function resolvePick(isTan, idxs) {
        var books = isTan ? TAN_BOOKS : TAL_BOOKS;
        if (idxs.length === books.length) return bookOf(isTan ? "tan-all" : "tal-all");
        if (idxs.length === 1) {
          var b1 = books[idxs[0]];
          return bookOf(isTan ? tanBookId(b1) : "tal-" + b1[0].toLowerCase().replace(/_/g, "-"));
        }
        if (isTan) {
          var GRP_IDS = ["tan-torah", "tan-neviim", "tan-ketuvim"];
          for (var g = 0; g < 3; g++) {
            var gi = [];
            TAN_BOOKS.forEach(function (bb, bi) { if (bb[3] === g) gi.push(bi); });
            if (gi.length === idxs.length && gi.every(function (v, k) { return v === idxs[k]; })) return bookOf(GRP_IDS[g]);
          }
        }
        return bookOf((isTan ? "tan-multi-" : "tal-multi-") + idxs.join("."));
      }
      function openSubPicker(group, card) {
        var isTan = group === "tanach";
        var books = isTan ? TAN_BOOKS : TAL_BOOKS;
        function amudim(t) { return t[4] - t[3] + 1; }
        function chip(idx, he, sub) {
          return '<button type="button" class="lux-pw-pick-chip" data-idx="' + idx + '" aria-pressed="false">' +
            '<span class="lux-pw-pick-chip-t">' + esc(he) + "</span>" +
            '<small>' + esc(sub) + "</small></button>";
        }
        var html = '<button type="button" class="lux-pw-pick-x" aria-label="סגור">✕</button>' +
          '<div class="lux-pw-head">' +
          '<span class="lux-pw-head-ico" aria-hidden="true">' + (isTan ? "📕" : "📖") + "</span>" +
          '<h3 class="lux-sheet-title">' + (isTan ? "תנ\"ך — מה נלמד?" : "תלמוד בבלי — מה נלמד?") + "</h3>" +
          '<p class="lux-sheet-note">' + (isTan
            ? "סמנו ספר אחד או כמה ספרים יחד — ובסיום אשרו למטה"
            : "סמנו מסכת אחת או כמה מסכתות יחד — ובסיום אשרו למטה") + "</p>" +
        "</div>" +
          '<button type="button" class="lux-pw-pick-all" aria-pressed="false">' + (isTan ? "📕 כל התנ\"ך" : "📖 כל התלמוד הבבלי") +
          '<small>' + (isTan
            ? bookOf("tan-all").count + " פרקים · מבראשית עד דברי הימים"
            : bookOf("tal-all").count + " עמודים · כל 37 המסכתות") + "</small></button>";
        if (isTan) {
          [["תורה", 0], ["נביאים", 1], ["כתובים", 2]].forEach(function (grp) {
            var gUnits = 0;
            TAN_BOOKS.forEach(function (b) { if (b[3] === grp[1]) gUnits += b[2]; });
            html += '<div class="lux-pw-pick-grp"><span>' + grp[0] + "</span>" +
              '<button type="button" class="lux-pw-pick-grpall" data-grpall="' + grp[1] + '" aria-pressed="false">הכל · ' + gUnits + " פרקים</button></div>" +
              '<div class="lux-pw-pick-grid">' + TAN_BOOKS.map(function (b, i) {
                if (b[3] !== grp[1]) return "";
                return chip(i, b[1], nChapters(b[2]));
              }).join("") + "</div>";
          });
        } else {
          TAL_SEDARIM_HE.forEach(function (sname, si) {
            var sUnits = 0;
            var chips = TAL_BOOKS.map(function (t, i) {
              if (t[2] !== si) return "";
              sUnits += amudim(t);
              return chip(i, t[1], nAmudim(amudim(t)));
            }).join("");
            if (!chips) return;
            html += '<div class="lux-pw-pick-grp"><span>סדר ' + sname + "</span>" +
              '<button type="button" class="lux-pw-pick-grpall" data-grpall="' + si + '" aria-pressed="false">הכל · ' + sUnits + " עמודים</button></div>" +
              '<div class="lux-pw-pick-grid">' + chips + "</div>";
          });
        }
        html += '<div class="lux-pw-pick-actions">' +
          '<button type="button" id="lux-pw-pick-ok" class="lux-sheet-primary" disabled>' +
          (isTan ? "סמנו ספרים לבחירה" : "סמנו מסכתות לבחירה") + "</button></div>";
        var pv = luxSheet("lux-pw-pick", html);
        if (!pv) return;
        // ה-X הפינתי של היריעה מוחלף ב-X דביק בראש החלונית עצמה (בקשת בעל האתר);
        // הסורק האוניברסלי (§46) מזהה אותו לפי טקסט ✕ בראש הפאנל — לא יוזרק X כפול
        var cux = pv.querySelector(":scope > .lux-ux");
        if (cux) cux.remove();
        var okBtn = pv.querySelector("#lux-pw-pick-ok");
        var allBtn = pv.querySelector(".lux-pw-pick-all");
        function allChips() { return Array.prototype.slice.call(pv.querySelectorAll(".lux-pw-pick-chip")); }
        function grpKey(i) { return isTan ? books[i][3] : books[i][2]; }
        function selIdxs() {
          return allChips().filter(function (c) { return c.classList.contains("on"); })
            .map(function (c) { return parseInt(c.getAttribute("data-idx"), 10); })
            .sort(function (a, b) { return a - b; });
        }
        function setOn(el, on) {
          el.classList.toggle("on", on);
          el.setAttribute("aria-pressed", on ? "true" : "false");
        }
        function syncUi() {
          var idxs = selIdxs();
          setOn(allBtn, idxs.length === books.length);
          Array.prototype.slice.call(pv.querySelectorAll("[data-grpall]")).forEach(function (p) {
            var g = parseInt(p.getAttribute("data-grpall"), 10);
            var total = 0, on = 0;
            allChips().forEach(function (c) {
              if (grpKey(parseInt(c.getAttribute("data-idx"), 10)) !== g) return;
              total++;
              if (c.classList.contains("on")) on++;
            });
            setOn(p, total > 0 && on === total);
          });
          if (!idxs.length) {
            okBtn.disabled = true;
            okBtn.textContent = isTan ? "סמנו ספרים לבחירה" : "סמנו מסכתות לבחירה";
            return;
          }
          var units = 0;
          idxs.forEach(function (bi) { units += isTan ? books[bi][2] : amudim(books[bi]); });
          okBtn.disabled = false;
          okBtn.textContent = "✓ המשך — " + (isTan
            ? (idxs.length === 1 ? "ספר אחד" : idxs.length + " ספרים") + " · " + nChapters(units)
            : (idxs.length === 1 ? "מסכת אחת" : idxs.length + " מסכתות") + " · " + nAmudim(units));
        }
        pv.addEventListener("click", function (e) {
          if (e.target.closest(".lux-pw-pick-x")) { luxModalClose("lux-pw-pick"); return; }
          var ch = e.target.closest(".lux-pw-pick-chip");
          if (ch) { setOn(ch, !ch.classList.contains("on")); syncUi(); return; }
          var ga = e.target.closest("[data-grpall]");
          if (ga) {
            var g2 = parseInt(ga.getAttribute("data-grpall"), 10);
            var grpChips = allChips().filter(function (c) { return grpKey(parseInt(c.getAttribute("data-idx"), 10)) === g2; });
            var turnOn = grpChips.some(function (c) { return !c.classList.contains("on"); });
            grpChips.forEach(function (c) { setOn(c, turnOn); });
            syncUi();
            return;
          }
          if (e.target.closest(".lux-pw-pick-all")) {
            var on = selIdxs().length !== books.length;
            allChips().forEach(function (c) { setOn(c, on); });
            syncUi();
            return;
          }
          if (e.target.closest("#lux-pw-pick-ok")) {
            var idxs = selIdxs();
            if (!idxs.length) return;
            var bk2 = resolvePick(isTan, idxs);
            if (!bk2) return;
            selBook = bk2;
            ov.querySelectorAll(".lux-pw-book").forEach(function (x) { x.classList.toggle("lux-pw-book-on", x === card); });
            resetGroupCards();
            var s = card.querySelector("small");
            if (s) s.textContent = "✓ " + bk2.he + " · " + nUnits(bk2.count, bk2);
            luxModalClose("lux-pw-pick");
            repaint();
          }
        });
      }
      ov.querySelectorAll(".lux-pw-group").forEach(function (g) {
        var s0 = g.querySelector("small");
        g.__defSmall = s0 ? s0.textContent : "";
        g.addEventListener("click", function () { openSubPicker(g.getAttribute("data-group"), g); });
      });
      function setMode(m) {
        mode = m;
        ov.querySelector("#lux-pw-m-min").classList.toggle("lux-pw-mode-on", m === "minutes");
        ov.querySelector("#lux-pw-m-days").classList.toggle("lux-pw-mode-on", m === "days");
        ov.querySelector("#lux-pw-min-box").style.display = m === "minutes" ? "block" : "none";
        ov.querySelector("#lux-pw-days-box").style.display = m === "days" ? "block" : "none";
        repaint();
      }
      ov.querySelector("#lux-pw-m-min").addEventListener("click", function () { setMode("minutes"); });
      ov.querySelector("#lux-pw-m-days").addEventListener("click", function () { setMode("days"); });
      ov.querySelector("#lux-pw-min").addEventListener("input", function () {
        minutes = parseInt(this.value, 10);
        ov.querySelector("#lux-pw-min-lbl").textContent = fmtMin(minutes);
        repaint();
      });
      ov.querySelector("#lux-pw-days").addEventListener("input", function () {
        targetDays = DUR[parseInt(this.value, 10)] || 30;
        ov.querySelector("#lux-pw-days-lbl").textContent = fmtDur(targetDays);
        repaint();
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-plan-wizard"); });
      ov.querySelector("#lux-pw-create").addEventListener("click", function () {
        var c = calc();
        if (!c || !selBook) return;
        var all = plans();
        var pl = {
          id: "pl" + Date.now(),
          bookId: selBook.id,
          perDay: c.perDay,
          done: 0,
          lastDone: null,
          streak: 0,
          created: todayStr()
        };
        all.push(pl);
        savePlans(all);
        // מוודאים שהשמירה באמת הצליחה (אחסון מלא = כישלון שקט) לפני שמבשרים
        var persisted = plans().some(function (p) { return p.id === pl.id; });
        if (!persisted) {
          if (typeof window.showToast === "function") window.showToast("⚠️ השמירה נכשלה — האחסון המקומי מלא. נקו מטמון ונסו שוב", "error", 4000);
          return;
        }
        luxModalClose("lux-plan-wizard");
        renderRow();
        if (typeof window.showToast === "function") window.showToast("🎯 סדר הלימוד נוצר! הלימוד הראשון מחכה לכם", "success", 3000);
        setTimeout(function () { openPlanReader(pl.id); }, 600);
      });
    }
    window.luxOpenPlanWizard = openWizard;

    /* ── הכרטיס בדף הראשי ── */
    /* ── שינוי קצב לסדר קיים — perDay בלבד; מבנה הנתונים לא משתנה ── */
    function openPaceSheet(id) {
      var pl = null;
      plans().forEach(function (p) { if (p.id === id) pl = p; });
      var bk = pl ? bookOf(pl.bookId) : null;
      if (!pl || !bk) return;
      // התקרה 120 ליום — אבל סדר קיים מהיר יותר לא נחתך בשמירה (בלי לגעת במחוון)
      var maxU = Math.max(1, Math.min(bk.count, Math.max(120, pl.perDay || 1)));
      var ov = luxSheet("lux-plan-pace",
        '<h3 class="lux-sheet-title">⚙️ שינוי קצב הלימוד</h3>' +
        '<p class="lux-sheet-note">' + bk.icon + " <b>" + esc(bk.he) + "</b> — כמה " + esc(unitsOf(bk)) + " ללמוד בכל יום?</p>" +
        '<div class="lux-pw-slider-row">' +
          '<input type="range" id="lux-pp-units" min="1" max="' + maxU + '" step="1" value="' + Math.min(maxU, pl.perDay) + '" class="lux-pw-range" aria-label="' + esc(unitsOf(bk)) + ' ביום">' +
          '<span id="lux-pp-lbl" class="lux-pw-slider-val">' + Math.min(maxU, pl.perDay) + "</span>" +
        "</div>" +
        '<div id="lux-pp-sum" class="lux-dt-out"></div>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" id="lux-pp-save" class="lux-sheet-primary">💾 שמירת הקצב החדש</button>' +
          '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
        "</div>");
      if (!ov) return;
      var rng = ov.querySelector("#lux-pp-units"), lbl = ov.querySelector("#lux-pp-lbl"), sum = ov.querySelector("#lux-pp-sum");
      function upd() {
        var v = parseInt(rng.value, 10) || 1;
        lbl.textContent = v;
        var leftDays = Math.max(0, Math.ceil((bk.count - pl.done) / v));
        // תאריך הסיום המשוער גם בעברית (אותו עזר כמו בסיכום האשף)
        var endD = new Date();
        endD.setDate(endD.getDate() + leftDays);
        var hd = hebDateFull(endD);
        sum.innerHTML = '<span class="lux-dt-big">' + esc(nUnits(v, bk)) + " ביום</span> · ~" + fmtMin(v * bk.min) + " ביום · סיום בעוד " + (leftDays === 1 ? "יום אחד" : "כ־" + leftDays + " ימים") + " בע\"ה" +
          (hd ? '<div class="lux-pp-end">🗓️ בסביבות ' + hd + "</div>" : "");
      }
      rng.addEventListener("input", upd);
      upd();
      ov.querySelector("#lux-pp-save").addEventListener("click", function () {
        var v = parseInt(rng.value, 10) || 1;
        var all = plans();
        // עוגן קצב: הציפייה מחושבת מהיום ומההתקדמות הנוכחית — שינוי קצב לא
        // "ממציא" פיגור רטרואקטיבי על הימים שכבר עברו (שדות נוספים, לא שינוי מבנה)
        all.forEach(function (p) { if (p.id === id) { p.perDay = v; p.paceFrom = todayStr(); p.paceBaseDone = p.done; } });
        savePlans(all);
        luxModalClose("lux-plan-pace");
        renderRow();
        if (window._btnToastVal) window._btnToastVal("קצב חדש: " + nUnits(v, bk) + " ביום ✓");
      });
      ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-plan-pace"); });
    }
    function renderRow() {
      var row = document.getElementById("lux-plan-row");
      if (!row) return;
      var all = plans();
      var _ps = planStreak();
      // רצף שנשבר (לא נלמד היום ולא אתמול) — לא מוצג (census א37)
      var _st = (_ps.last === todayStr() || _ps.last === plDayBefore(todayStr())) ? _ps.count : 0;
      var inner = '<h3 class="lux-tracks-title">🎯 סדר הלימוד האישי שלי' +
        (_st >= 2 ? ' <span class="lux-plan-streak" title="רצף ימי לימוד — מתאפס כל חצי שנה">🔥 ' + _st + "</span>" : "") + "</h3>";
      if (!all.length) {
        inner += '<button type="button" class="lux-plan-empty" id="lux-plan-add">' +
          '<span class="lux-plan-plus">+</span>' +
          '<span><b>בניית סדר לימוד אישי</b><br><small>בחרו ספר וקצב — והאתר יחלק לכם אותו לימים, יציג בכל יום את הקטע שלכם ויעקוב אחרי ההתקדמות</small></span>' +
        "</button>";
      } else {
        // ── רצועת השבוע: נקודת זהב על כל יום שנלמד (מפתח lux_plan_days_v1) ──
        var daysArr = jget(DAYS_KEY, []);
        var dots = "";
        var _nowD = new Date();
        for (var di = 6; di >= 0; di--) {
          // חישוב לפי רכיבי תאריך מקומיים (setDate) — עמיד לשעון קיץ, בניגוד לחיסור 24h גולמי
          var dd = new Date(_nowD.getFullYear(), _nowD.getMonth(), _nowD.getDate() - di);
          var ds = dd.getFullYear() + "-" + String(dd.getMonth() + 1).padStart(2, "0") + "-" + String(dd.getDate()).padStart(2, "0");
          dots += '<span class="lux-plan-day' + (daysArr.indexOf(ds) !== -1 ? " on" : "") + (di === 0 ? " today" : "") + '">' + "אבגדהוש".charAt(dd.getDay()) + "</span>";
        }
        inner += '<div class="lux-plan-days" title="ימי הלימוד בשבוע האחרון">' + dots + "</div>";
        inner += all.map(function (pl) {
          var bk = bookOf(pl.bookId);
          // ספר שלא נמצא (מזהה ישן/פגום) — כרטיס עם מחיקה, לא היעלמות (census א45)
          if (!bk) {
            return '<div class="lux-plan-card" data-pl="' + esc(String(pl.id)) + '">' +
              '<div class="lux-plan-top">' +
                '<span class="lux-plan-name"><span class="lux-plan-ico">📕</span> הספר לא זמין</span>' +
                '<span class="lux-plan-top-btns">' +
                  '<button type="button" class="lux-plan-del" data-del="' + esc(String(pl.id)) + '" title="מחיקת הסדר" aria-label="מחיקה">✕</button>' +
                "</span>" +
              "</div>" +
              '<div class="lux-plan-stats"><span>הספר של הסדר הזה כבר לא נמצא באתר — אפשר למחוק את הסדר ולבנות חדש</span></div>' +
            "</div>";
          }
          var pct = Math.min(100, Math.round((pl.done / bk.count) * 100));
          var left = daysLeft(pl, bk);
          var finished = pl.done >= bk.count;
          var doneToday = pl.lastDone === todayStr();
          var dayNum = Math.min(Math.ceil(bk.count / pl.perDay), Math.floor(pl.done / pl.perDay) + 1);
          var totalDays = Math.ceil(bk.count / pl.perDay);
          // סטטוס קצב: כמה היה אמור להילמד עד אתמול-בערב מול מה שנלמד בפועל.
          // אחרי שינוי קצב — הציפייה נמדדת מנקודת העוגן (paceFrom/paceBaseDone),
          // כדי שהקצב החדש לא יוחל רטרואקטיבית על העבר
          var baseDone = (typeof pl.paceBaseDone === "number" && pl.paceFrom) ? pl.paceBaseDone : 0;
          var daysPassed = _plDayDiff(pl.paceFrom || pl.created);
          var expected = Math.min(bk.count, baseDone + daysPassed * pl.perDay);
          var gap = pl.done - expected;
          var status = finished ? "" :
            gap >= 0 ? '<span class="lux-plan-status ok">✓ בקצב מצוין</span>' :
            gap >= -pl.perDay ? '<span class="lux-plan-status ok">כמעט בקצב</span>' :
            '<span class="lux-plan-status warn">להשלמה: ' + esc(nUnits(-gap, bk)) + "</span>";
          return '<div class="lux-plan-card" data-pl="' + pl.id + '">' +
            '<div class="lux-plan-top">' +
              '<span class="lux-plan-name"><span class="lux-plan-ico">' + bk.icon + "</span> " + esc(bk.he) +
                (planLiveStreak(pl) >= 2 ? ' <span class="lux-plan-flame" title="רצף ימים בסדר הזה">🔥' + planLiveStreak(pl) + "</span>" : "") +
              "</span>" +
              '<span class="lux-plan-top-btns">' +
                (finished ? "" : '<button type="button" class="lux-plan-edit" data-edit="' + pl.id + '" title="שינוי קצב הלימוד" aria-label="שינוי קצב">⚙</button>') +
                '<button type="button" class="lux-plan-del" data-del="' + pl.id + '" title="מחיקת הסדר" aria-label="מחיקה">✕</button>' +
              "</span>" +
            "</div>" +
            '<div class="lux-plan-barrow">' +
              '<div class="lux-plan-bar"><div class="lux-plan-fill" style="width:' + pct + '%;"></div></div>' +
              '<span class="lux-plan-pct">' + pct + "%</span>" +
            "</div>" +
            '<div class="lux-plan-stats">' +
              "<span>" + pl.done + "/" + bk.count + " " + esc(unitsOf(bk)) +
                (finished ? "" : " · יום " + dayNum + "/" + totalDays) + "</span>" +
              "<span>" + (finished ? "🎉 הושלם!" : left === 1 ? "נותר יום אחד" : "נותרו כ־" + left + " ימים") + "</span>" +
            "</div>" +
            (status ? '<div class="lux-plan-statusrow">' + status +
              '<span class="lux-plan-pace">' + esc(nUnits(pl.perDay, bk)) + " ביום · ~" + fmtMin(pl.perDay * bk.min) + "</span></div>" : "") +
            (finished
              ? '<button type="button" class="lux-plan-open" data-open="' + pl.id + '">📖 עיון חוזר</button>'
              : '<button type="button" class="lux-plan-open' + (doneToday ? " lux-plan-open-done" : "") + '" data-open="' + pl.id + '">' + (doneToday ? "✓ הלימוד של היום הושלם" : "📖 ללימוד של היום") + "</button>") +
          "</div>";
        }).join("");
        inner += '<button type="button" class="lux-plan-more" id="lux-plan-add">+ הוספת סדר לימוד נוסף</button>';
      }
      row.innerHTML = inner;
      var add = row.querySelector("#lux-plan-add");
      if (add) add.addEventListener("click", openWizard);
      row.querySelectorAll("[data-open]").forEach(function (b) {
        b.addEventListener("click", function () { openPlanReader(b.getAttribute("data-open")); });
      });
      row.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          openPaceSheet(b.getAttribute("data-edit"));
        });
      });
      row.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var id = b.getAttribute("data-del");
          var pl = null;
          plans().forEach(function (p) { if (p.id === id) pl = p; });
          var bk = pl ? bookOf(pl.bookId) : null;
          var ov = luxSheet("lux-plan-delconfirm",
            '<h3 class="lux-sheet-title">🗑️ מחיקת סדר לימוד</h3>' +
            '<p class="lux-sheet-note">האם למחוק את הסדר <b>' + esc(bk ? bk.he : "הזה") + "</b>?" +
              (pl && pl.done
                ? "<br>ההתקדמות שנצברה (" + (bk ? esc(nUnits(pl.done, bk)) : pl.done) + ") תימחק לצמיתות."
                : "<br>הפעולה אינה ניתנת לביטול.") + "</p>" +
            '<div class="lux-sheet-actions">' +
              '<button type="button" class="lux-plan-del-yes">🗑️ כן, למחוק</button>' +
              '<button type="button" class="lux-sheet-cancel">ביטול</button>' +
            "</div>");
          if (!ov) return;
          ov.querySelector(".lux-plan-del-yes").addEventListener("click", function () {
            savePlans(plans().filter(function (p) { return p.id !== id; }));
            luxModalClose("lux-plan-delconfirm");
            renderRow();
            if (typeof window.showToast === "function") window.showToast("🗑️ סדר הלימוד נמחק", "info", 2200);
          });
          ov.querySelector(".lux-sheet-cancel").addEventListener("click", function () { luxModalClose("lux-plan-delconfirm"); });
        });
      });
    }
    function injectRow2() {
      if (document.getElementById("lux-plan-row")) return;
      var anchor = document.getElementById("lux-tracks-row");
      var main = document.getElementById("main-content");
      var nav = main ? main.querySelector("nav") : null;
      if (!anchor && !nav) return;
      var row = document.createElement("section");
      row.id = "lux-plan-row";
      if (anchor) anchor.insertAdjacentElement("afterend", row);
      else nav.insertAdjacentElement("beforebegin", row);
      renderRow();
    }
    // הקורא החדש מקבל גם פס התקדמות
    try { READER_IDS.push("lux-plan-reader"); } catch (e) {}
    injectRow2();
    setTimeout(injectRow2, 2600);
    setTimeout(injectRow2, 4500);
  });

  /* ── 45. הזמנה לסיור מודרך — קופצת פעם אחת בלבד, בכניסה הראשונה לאפליקציה ── */
  safe("tourInvite", function () {
    // באתר בדפדפן ההזמנה כבויה (28/09/2026) — שם הסיור זמין רק דרך ⚙️ ההגדרות.
    // באפליקציה מ-Google Play (06/10/2026) היא קופצת פעם אחת, בכניסה הראשונה לאפליקציה.
    // זיהוי האפליקציה: גם ה-TWA וגם ה-WebView (טלפון בלי דפדפן) שולחים בפתיחה
    // Referer: android-app://<package>. נשמר ב-sessionStorage כדי שרענון בתוך האפליקציה
    // לא יאבד אותו — לא ב-localStorage: ה-TWA חולק את האחסון עם כרום, והאתר בדפדפן
    // היה "חושב" שהוא האפליקציה. מפתח נפרד מההזמנה הישנה (lux_tour_invite_shown) —
    // מי שראה אותה באתר לפני 28/09 עדיין מקבל את ההזמנה בכניסה הראשונה לאפליקציה.
    var APP_REF = "android-app://il.co.jewishcalendar.twa";
    var isApp = String(document.referrer || "").indexOf(APP_REF) === 0;
    try {
      if (isApp) sessionStorage.setItem("moadim_in_app", "1");
      else isApp = sessionStorage.getItem("moadim_in_app") === "1";
    } catch (e) {}
    if (!isApp) return;
    var KEY = "lux_app_tour_invite_shown";
    try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (tries > 20) { clearInterval(t); return; }
      // מחכים שמסך הפתיחה ייעלם, שהדשבורד ייטען, שהסיור יהיה זמין ושאף פופאפ אחר לא פתוח
      if (document.getElementById("lux-splash")) return;
      var ds = document.getElementById("dashboard-state");
      if (!ds || ds.classList.contains("hidden")) return;
      if (typeof window.luxStartTour !== "function") return;
      if (document.body.style.position === "fixed") return;
      if (document.documentElement.classList.contains("lux-modal-open")) return;
      if (document.querySelector(".lux-sheet-overlay")) return;
      clearInterval(t);
      // מסומן כ"הוצג" ברגע ההצגה — הפופאפ לעולם לא יקפוץ שוב
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
      var ov = luxSheet("lux-tour-invite",
        '<h3 class="lux-sheet-title">🧭 נעים להכיר!</h3>' +
        '<p class="lux-sheet-note">זו הפעם הראשונה שלכם באפליקציה — רוצים סיור קצר ומודרך שמראה את כל מה שהאתר יודע לעשות? זמנים, תפילות, ספרים, סדרי לימוד ועוד.</p>' +
        '<div class="lux-sheet-actions">' +
          '<button type="button" class="lux-sheet-primary" id="lux-ti-yes">🧭 כן, קחו אותי לסיור</button>' +
          '<button type="button" class="lux-sheet-cancel" id="lux-ti-no">לא עכשיו</button>' +
        "</div>");
      if (!ov) return;
      ov.querySelector("#lux-ti-yes").addEventListener("click", function () {
        luxModalClose("lux-tour-invite");
        setTimeout(function () {
          try { window.luxStartTour(); } catch (e) {}
        }, 250);
      });
      ov.querySelector("#lux-ti-no").addEventListener("click", function () {
        luxModalClose("lux-tour-invite");
        if (typeof window.showToast === "function") {
          window.showToast('💡 אפשר תמיד לצאת לסיור דרך ⚙️ ההגדרות — "סיור מודרך באתר"', "info", 4800);
        }
      });
    }, 1500);
  });

  /* ── 46. כפתור סגירה עליון בכל פופאפ — ערובה אוניברסלית ──────────
     כל שכבת-על שנפתחת (מודאל, יריעה, קורא) חייבת כפתור X נגיש בחלק
     העליון. פופאפ שכבר יש לו כפתור סגירה עליון משלו — לא נוגעים בו;
     לכל השאר מוזרק X קבוע בפינה השמאלית-עליונה של המסך (מעל הרקע
     המוחשך — לא דורס תוכן), שסוגר דרך מנגנון הסגירה המקורי של הפופאפ. */
  safe("universalCloseX", function () {
    var SEL = '[id$="-modal"], .lux-sheet-overlay, #lux-year-wheel, #lux-nav-editor, ' +
      "#lux-selichot-reader, #lux-track-reader, #lux-plan-reader, #lux-tour-overlay";
    /* שני סטים של זיהוי:
       STRICT — רק כפתור X/חזור מובהק. כפתור כזה בחלק העליון פוטר מהזרקה.
         "סגור"/"ביטול" בתחתית היריעה בכוונה לא כאן — לפי דרישת המשתמש
         חייב X עליון גם כשיש כפתור סגירה תחתון.
       PRIORITY — רשימה רחבה, משמשת רק לבחירת מה ללחוץ כשה-X שלנו נלחץ. */
    var STRICT = '[aria-label*="סגירה"], [aria-label*="סגור"], [aria-label*="חזרה"], [aria-label*="חזור"], ' +
      '[id$="-close"], [class*="-close"], [class*="close-btn"]';
    var STRICT_TEXT = { "✕": 1, "×": 1, "✖": 1, "✖️": 1, "X": 1, "x": 1, "←": 1, "→": 1, "‹": 1, "❮": 1 };
    var PRIORITY = [
      '[aria-label*="סגירה"]', '[aria-label*="סגור"]', '[aria-label*="חזרה"]', '[aria-label*="חזור"]',
      ".lux-sheet-cancel", '[id$="-close"]', '[id*="close"]', '[class*="close"]', '[onclick*="lose"]'
    ];
    var XTEXT = { "✕": 1, "×": 1, "✖": 1, "✖️": 1, "X": 1, "x": 1, "←": 1, "→": 1, "חזור": 1, "חזרה": 1, "סגור": 1, "סגירה": 1, "ביטול": 1 };
    function isVisible(el) {
      if (!el || !el.isConnected) return false;
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      var cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity || "1") > 0.05;
    }
    // כל מועמדי הסגירה הנראים בתוך הפופאפ (בלי ה-X שהזרקנו בעצמנו)
    function closeCandidates(modal) {
      var out = [];
      function push(el) {
        if (el.classList.contains("lux-ux")) return;
        if (out.indexOf(el) === -1 && isVisible(el)) out.push(el);
      }
      PRIORITY.forEach(function (sel) {
        try { modal.querySelectorAll(sel).forEach(push); } catch (e) {}
      });
      modal.querySelectorAll("button").forEach(function (b) {
        var t = (b.textContent || "").trim();
        if (XTEXT[t]) push(b);
      });
      return out;
    }
    // כפתור X/חזור מובהק שנמצא כרגע בפועל בחלק העליון של המסך — רק כזה פוטר
    // מהזרקת X. כפתורי "סגור"/"ביטול" בתחתית לא נספרים, וגם כפתור עליון
    // שנגלל החוצה עם התוכן מפסיק להיחשב (ואז מוזרק X קבוע במקומו).
    function inTopBand(el, modal) {
      var panel = modal.firstElementChild || modal;
      var off = el.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      var r = el.getBoundingClientRect();
      // צמוד לראש הפאנל (עד 110px), לא נגלל החוצה מעליו, ונמצא בפועל על המסך
      return off > -10 && off < 110 && r.top >= -5 && r.top < innerHeight;
    }
    function topStrictClose(modal) {
      var found = [];
      try { modal.querySelectorAll(STRICT).forEach(function (el) { found.push(el); }); } catch (e) {}
      modal.querySelectorAll("button, a").forEach(function (b) {
        var t = (b.textContent || "").trim();
        if (STRICT_TEXT[t] && found.indexOf(b) === -1) found.push(b);
      });
      for (var i = 0; i < found.length; i++) {
        var el = found[i];
        if (el.classList.contains("lux-ux") || !isVisible(el)) continue;
        if (inTopBand(el, modal)) return el;
      }
      return null;
    }
    function inject(modal) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lux-ux";
      btn.setAttribute("aria-label", "סגירת החלון");
      btn.textContent = "✕";
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        // הגנת נגיעה-כפולה: שתי לחיצות לפני שה-popstate הגיע היו מורידות שתי רמות
        // (או סוגרות את המודול כולו דרך ה-✕ של רשימת הספרים)
        if (Date.now() - (modal.__luxXAt || 0) < 600) return;
        modal.__luxXAt = Date.now();
        // ה-X מתנהג כמו "חזור" — צעד אחד אחורה בלבד, לא סגירת הכל.
        // אם לפופאפ יש כפתור חזרה נראה (תצוגת-משנה כמו קורא ספרים) — מפעילים
        // אותו: זהו מסלול הצעד-האחד המקורי של הפופאפ עצמו.
        var backBtn = null;
        try {
          modal.querySelectorAll("button, a").forEach(function (b) {
            if (backBtn || b.classList.contains("lux-ux") || !isVisible(b)) return;
            var t = (b.textContent || "").trim();
            if (/^[←→‹❮\s]*(חזרה|חזור)$/.test(t)) backBtn = b;
          });
        } catch (e) {}
        if (backBtn) { backBtn.click(); return; }
        // תצוגת-משנה בלי כפתור חזרה (כפתורי "← חזרה" הוסרו — ה-X הוא ה"חזור"):
        // script.js יודע אם ראש המחסנית הוא תת-תצוגה של המודול וחוזר צעד אחד
        try {
          if (modal.id && typeof window._luxModalStepBack === "function" && window._luxModalStepBack(modal.id)) return;
        } catch (e) {}
        // אין תצוגת-משנה — מנגנון הסגירה המקורי של הפופאפ (משחרר נעילות/היסטוריה)
        var own = closeCandidates(modal)[0];
        if (own) { own.click(); return; }
        if (modal.id && typeof window._closePopupViaBack === "function") { window._closePopupViaBack(modal.id); return; }
        if (modal.id) { luxModalClose(modal.id); return; }
        modal.remove();
        try { if (typeof window.unlockBodyScroll === "function") window.unlockBodyScroll(); } catch (e) {}
      });
      // מעוגן ל-body ולא לתוך המודאל: transform/backdrop-filter על המודאל היו
      // הופכים fixed ל-absolute וה-X היה נגלל עם התוכן. ב-body הוא חסין.
      btn.__luxFor = modal;
      document.body.appendChild(btn);
      ensureRoomForX(modal, btn);
      return btn;
    }
    // ה-X תמיד נשאר בפינה השמאלית-העליונה — לא זז לעולם. אם הוא מכסה כפתור
    // אמיתי של הפופאפ (חיפוש, סימניות וכו') — מפנים לו מקום: מוסיפים ריפוד
    // שמאלי לשורת-הכותרת שמכילה את הכפתור החופף, כך שכל כפתורי השורה זזים
    // מעט ימינה יחד (פריסת flex מסדרת אותם מחדש ואיש אינו נדרס).
    // כפתור בתוך תוכן שכבר נגלל (סימניית פסוק/פסקה, כפתור פירוש) רק עובר מתחת ל-X בזמן הגלילה.
    // עד 10/2026 גם הוא "קיבל מקום": הפסקה כולה קיבלה padding-left קבוע והטקסט נדחק ימינה עד
    // היציאה מהספר (נמצא בטלפון אחרי גלילה בתנ"ך). שורת כותרת שנגללת עם התוכן — רק כשהמיכל בראש
    function inScrolledContent(el, modal) {
      for (var n = el.parentElement; n && n !== modal && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 1 && n.scrollHeight > n.clientHeight + 1) {
          var oy = getComputedStyle(n).overflowY;
          if (oy === "auto" || oy === "scroll") return true;
        }
      }
      return false;
    }
    function ensureRoomForX(modal, btn) {
      if (!btn || !btn.isConnected || !modal || !modal.isConnected) return;
      var xr = btn.getBoundingClientRect();
      if (!xr.width) return;
      var clearLeft = xr.right + 8;
      try {
        var mr = modal.getBoundingClientRect();
        modal.querySelectorAll("button, a, input, select").forEach(function (el) {
          if (el === btn || el.classList.contains("lux-ux") || !isVisible(el)) return;
          var r = el.getBoundingClientRect();
          // רק רצועת הראש רלוונטית — אלמנטים שנגללים למטה אינם מוסתרים דרך קבע
          if (r.top > innerHeight * 0.4) return;
          if (inScrolledContent(el, modal)) return;
          var overlap = !(r.right < xr.left - 4 || r.left > xr.right + 4 ||
                          r.bottom < xr.top - 4 || r.top > xr.bottom + 4);
          if (!overlap) return;
          // מיכל השורה: העלייה הראשונה במעלה העץ שרוחבה קרוב לרוחב הפופאפ
          var cont = el.parentElement;
          while (cont && cont !== modal && cont.getBoundingClientRect().width < mr.width * 0.7) cont = cont.parentElement;
          if (!cont || cont === modal || cont === document.body) cont = el.parentElement;
          if (!cont) return;
          var need = Math.round(clearLeft - cont.getBoundingClientRect().left);
          var cur = parseFloat(cont.dataset.luxPadFix || "0");
          if (need > cur) {
            cont.style.paddingLeft = need + "px";
            cont.dataset.luxPadFix = need;
          }
        });
      } catch (e) {}
    }
    function tick() {
      if (document.hidden) return;
      // ניקוי X יתומים — הפופאפ שלהם נסגר או הוסתר
      document.querySelectorAll("body > .lux-ux").forEach(function (x) {
        var m = x.__luxFor;
        if (!m || !m.isConnected || m.classList.contains("hidden") || !isVisible(m)) x.remove();
      });
      document.querySelectorAll(SEL).forEach(function (modal) {
        // חלון באמצע יציאה (script.js: _uxExit) — לא נוגעים: בלי הזרקת X ובלי ריפוד כותרת בזמן התנועה
        if (modal.__uxClosing || modal.__uxExitFinish) return;
        if (modal.classList.contains("hidden") || !isVisible(modal)) { modal.__luxUx = null; modal.__luxUxOwn = null; return; }
        // רק שכבות-על אמיתיות (מכסות את רוב המסך) — פופאפים קטנים עם X משלהם לא רלוונטיים
        var cs = getComputedStyle(modal);
        if (cs.position !== "fixed") return;
        var r = modal.getBoundingClientRect();
        if (r.width < innerWidth * 0.55 || r.height < innerHeight * 0.55) return;
        // לפופאפ יש כרגע כפתור X/חזור עליון מובהק משלו? נבדק מחדש בכל סבב,
        // כי תצוגות-משנה (קורא/רשימת סעיפים) מתחלפות בתוך אותו פופאפ.
        var ownX = null;
        if (modal.__luxUxOwn && modal.contains(modal.__luxUxOwn) && isVisible(modal.__luxUxOwn) && inTopBand(modal.__luxUxOwn, modal)) {
          ownX = modal.__luxUxOwn;
        } else {
          modal.__luxUxOwn = topStrictClose(modal);
          ownX = modal.__luxUxOwn;
        }
        if (ownX) {
          // יש X עצמי — אם קודם הוזרק X (בתצוגת-משנה בלי X עצמי) מסירים אותו,
          // אחרת מתקבלים שני כפתורי X זה לצד זה
          if (modal.__luxUx && modal.__luxUx.parentElement === document.body && modal.__luxUx.__luxFor === modal) {
            modal.__luxUx.remove();
          }
          modal.__luxUx = null;
          return;
        }
        // X קיים — מוזרק על body (משויך למודאל הזה) או מובנה בתוך יריעת luxSheet
        if (modal.__luxUx && modal.__luxUx.isConnected && modal.__luxUx.__luxFor === modal) {
          // בכל סבב מוודאים שיש ל-X מקום פנוי (התוכן/הכותרת השתנו)
          ensureRoomForX(modal, modal.__luxUx);
          return;
        }
        var builtin = modal.querySelector(".lux-ux");
        if (builtin) { modal.__luxUx = builtin; return; }
        modal.__luxUx = inject(modal);
      });
    }
    // סריקה מיד כשמתווסף/נגרע פופאפ + קצב קבוע כרשת ביטחון (זול: רק כשיש שכבה פתוחה)
    var pend = null;
    window.__luxUxTick = function () { try { schedTick(); } catch (e) {} };
    // סריקה באותו פריים, לפני הציור — אחרי כל מעבר תצוגה בתוך פופאפ (pushModalState /
    // חזור). עד 09/2026 ה-X הוזרק רק ~150ms אחרי כניסה לספר: ה-X של הספרייה נעלם
    // וה-X הכללי הופיע רק אחר כך ("הבהוב" של הכפתור), ובחזרה לספרייה היו לרגע שני X
    var nowPend = false;
    // סריקה מיידית (סינכרונית) — אנימציית הפתיחה ב-script.js (_uxEnter) קוראת לה רגע לפני
    // שהתוכן מתחיל לזוז, כדי שהמדידות (מקום פנוי ל-X) ייעשו על המיקום הסופי ולא באמצע התנועה
    var syncAt = 0;
    window.__luxUxTickSync = function () { syncAt = performance.now(); try { tick(); } catch (e) {} };
    window.__luxUxTickNow = function () {
      if (nowPend) return;
      nowPend = true;
      requestAnimationFrame(function () {
        nowPend = false;
        // סריקה סינכרונית כבר רצה באותה משימה (פתיחת חלון) — אין צורך בשנייה לפני אותו ציור
        if (performance.now() - syncAt < 40) return;
        try { tick(); } catch (e) {}
      });
    };
    function schedTick() {
      if (pend) return;
      pend = setTimeout(function () { pend = null; tick(); }, 120);
    }
    try { new MutationObserver(schedTick).observe(document.body, { childList: true }); } catch (e) {}
    setInterval(tick, 900);
    setTimeout(tick, 1200);
  });
  /* ── 45. מצב ערב שבת / ערב חג — מעלות השחר של ערב השבת/החג ──────────────
     הכותרת והרקע מתחלפים לאווירת שבת, וגריד התפילות הרגיל מוחלף בכפתורים
     שרלוונטיים לשבת (שיר השירים, שניים מקרא, פרשה, זמנים...). הספירה לאחור
     נשארת במקומה. שבת+חג יחד (חג שחל בשבת / חלונות צמודים) → "שבת שלום וחג שמח";
     יום כיפור → "גמר חתימה טובה"; ראש השנה → "שנה טובה ומתוקה".
     (10/2026) בעל האתר: "כל העיצוב של שבתות וחגים מתחיל מעלות השחר" — המצב נכנס
     בעלות השחר של ערב השבת/החג (זמן האתר), לא 3 שעות לפני ההדלקה, ונמשך עד צאת היום
     הקדוש האחרון (צאת ההלכתית של האתר — משם רקע מוצאי שבת וכפתור "סדר מוצאי שבת וחג" הקיים
     ב-script.js, שמופיע מאותו רגע). מתחת לגריד "עוד תפילות וספרים" פותח את כל כפתורי הגריד
     הרגיל שחסרים בגריד השבת (בלי כפילויות). החלון מחושב מהלוח העברי (Intl) ומזמני
     האתר (_prayerZman) — עד אז SHABBAT_CANDLES_TIME קפץ בשבת עצמה לשישי הבא והמצב נעלם
     בכל טעינה ביום השבת. כמו ב-sky.js: שבת ויום טוב צמודים = בלוק אחד. הנרות — קנבס בסגנון
     הדמו (פמוטים, להבה חיה, נר נשמה ביום כיפור), דולקים כל הזמן ונשרפים לאט אחרי ההדלקה.
     בדיקה ידנית: ?erev=shabbat / ?erev=chag / ?erev=both בכתובת (?erev=0 מבטל). */
  safe("erevShabbatMode", function () {
    var AFTER_MS = 25.5 * 3600000;     // גיבוי (בלי זמני האתר): עד אחרי ההבדלה
    var END_EXTRA = 0;                 // נגמר בדיוק בצאת השבת/החג ההלכתית — משם רקע מוצאי שבת וכפתור "סדר מוצאי שבת וחג"
    var MOB = false, RED = false;
    try { MOB = matchMedia("(max-width: 768px), (pointer: coarse)").matches; RED = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    var force = null;
    try {
      var q = new URLSearchParams(location.search).get("erev");
      if (q === "shabbat" || q === "chag" || q === "both") force = q;
    } catch (e) {}

    // תאריך מקומי בפורמט של ALL_EVENTS (YYYY-MM-DD)
    function isoOf(d) {
      var m = d.getMonth() + 1, dd = d.getDate();
      return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
    }
    // אירוע יום-טוב אמיתי בתאריך נתון — לזיהוי "חג שחל בשבת". משתמש בפרדיקט
    // המשותף מ-script.js: type:"major" לבדו תופס בטעות גם חנוכה, פורים, ערבי-חגים
    // וחול-המועד (כולם subcat major בהזנת hebcal) — ואז כל שבת חנוכה הייתה
    // מוצגת כ"שבת שלום וחג שמח" בלי פרשת השבוע.
    function holidayEventOn(iso) {
      var pred = window._isYomTovHavdalaEvent;
      if (typeof pred !== "function") return null; // שמרני: בלי הפרדיקט אין שילוב
      var evs = window.ALL_EVENTS_FULL || window.ALL_EVENTS || [];
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (ev && ev.date === iso && pred(ev)) return ev;
      }
      return null;
    }
    // ── חלון השבת/החג מהלוח העברי + זמני האתר (מקור האמת; אותו היגיון כמו sky.js) ──
    var _hebF = null, _hebM = {};
    function hebOfDay(d) {
      var k = isoOf(d);
      if (_hebM[k] !== undefined) return _hebM[k];
      var r = null;
      try {
        if (!_hebF) _hebF = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric" });
        var m = "", dd = 0;
        _hebF.formatToParts(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)).forEach(function (p) { if (p.type === "month") m = p.value; else if (p.type === "day") dd = parseInt(p.value, 10); });
        if (m && dd) r = { m: m, d: dd };
      } catch (e) {}
      return (_hebM[k] = r);
    }
    // ימים טובים בארץ ישראל (יום אחד, חוץ מראש השנה)
    var YT_NAME = { rh: "ראש השנה", yk: "יום הכיפורים", sukkot: "סוכות", st: "שמיני עצרת ושמחת תורה", pesach: "פסח", pesach7: "שביעי של פסח", shavuot: "שבועות" };
    function ytOfDay(h) {
      if (!h) return null;
      if (h.m === "Tishri") return h.d === 1 || h.d === 2 ? "rh" : h.d === 10 ? "yk" : h.d === 15 ? "sukkot" : h.d === 22 ? "st" : null;
      if (h.m === "Nisan") return h.d === 15 ? "pesach" : h.d === 21 ? "pesach7" : null;
      return h.m === "Sivan" && h.d === 6 ? "shavuot" : null;
    }
    function zmanOf(d, key) {
      try { var t = typeof window._prayerZman === "function" ? window._prayerZman(d, key) : null; return t && !isNaN(t.getTime()) ? t : null; } catch (e) { return null; }
    }
    function hhmm(t) { return t ? (t.getHours() < 10 ? "0" : "") + t.getHours() + ":" + (t.getMinutes() < 10 ? "0" : "") + t.getMinutes() : ""; }
    // הבלוק הקדוש שעכשיו בתוכו: מעלות השחר של הערב ועד צאת היום האחרון (+40 דק'). null = אין / אין זמנים עדיין
    function holyBlock(now) {
      var base = new Date(now.getFullYear(), now.getMonth(), now.getDate()), D = [], k;
      for (k = -3; k <= 2; k++) {
        var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k), yt = ytOfDay(hebOfDay(d));
        D.push({ d: d, yt: yt, shab: d.getDay() === 6, holy: !!yt || d.getDay() === 6 });
      }
      for (var i = 1; i < D.length; i++) {
        if (!D[i].holy || D[i - 1].holy) continue;
        var j = i; while (j + 1 < D.length && D[j + 1].holy) j++;
        var start = zmanOf(D[i - 1].d, "alotHaShachar"), end = zmanOf(D[j].d, "tzeit7083deg");
        if (!start || !end) return null;
        if (now >= start && now.getTime() <= end.getTime() + END_EXTRA) {
          var cand = zmanOf(D[i - 1].d, "candleLighting"), hasS = false, yt = null;
          for (var q = i; q <= j; q++) { if (D[q].shab) hasS = true; if (D[q].yt && !yt) yt = D[q].yt; }
          return {
            kind: hasS ? "shabbat" : "chag", both: hasS && !!yt,
            candles: cand || new Date(start.getTime() + 13 * 3600000), entered: cand ? now >= cand : false,
            holEvent: null, holName: yt ? YT_NAME[yt] : "", ytKey: yt,
            enterStr: hhmm(cand), exitStr: hhmm(end)
          };
        }
        i = j;
      }
      return { none: true };
    }
    // ערב שבת/חג מחצות היום ועד הדלקת הנרות (25/10/2026, בקשת המשתמש): באפליקציה לא קופצות
    // תזכורות זמנים ("שקיעת החמה בעוד…" — criticalZman) — רק הספירה לכניסת השבת/החג נשארת
    window.__luxErevQuiet = function () {
      var now = new Date(), hb = holyBlock(now);
      if (!hb || hb.none || hb.entered || !hb.candles) return false;
      var c = hb.candles, ch = zmanOf(new Date(c.getFullYear(), c.getMonth(), c.getDate()), "chatzot");
      return !!ch && now >= ch && now < c;
    };
    // גיבוי כשזמני האתר עוד לא זמינים: עלות השחר של יום ההדלקה (או 13 שעות לפניה)
    function leadStart(t) {
      var a = zmanOf(new Date(t.getFullYear(), t.getMonth(), t.getDate()), "alotHaShachar");
      return a && a < t ? a.getTime() : t.getTime() - 13 * 3600000;
    }
    // מחזיר {kind:"shabbat"|"chag", candles:Date, entered:bool, both:bool, holEvent} או null.
    // both=true כששבת וחג חלים יחד (חג שחל בשבת, או חלונות שבת+חג צמודים פעילים בו-זמנית).
    function state() {
      var now = new Date();
      if (force) return { kind: force === "chag" ? "chag" : "shabbat", candles: new Date(now.getTime() + 47 * 60000), entered: false, both: force === "both", holEvent: null };
      var hb = holyBlock(now);
      if (hb) return hb.none ? null : hb;
      var sc = window.SHABBAT_CANDLES_TIME, hc = window.HOLIDAY_CANDLES_TIME;
      var best = null, saw = { shabbat: null, chag: null };
      function consider(kind, t) {
        if (!(t instanceof Date) || isNaN(t)) return;
        var d = t - now;
        if (now.getTime() < leadStart(t) || d < -AFTER_MS) return;
        var cand = { kind: kind, candles: t, entered: d <= 0, both: false, holEvent: null };
        saw[kind] = cand;
        if (!best || Math.abs(d) < Math.abs(best.candles - now)) best = cand;
      }
      // שבת — רק אם ההדלקה היא ביום שישי (SHABBAT_CANDLES_TIME הוא תמיד שישי הקרוב)
      if (sc && sc.getDay() === 5) consider("shabbat", sc);
      if (hc) consider("chag", hc);
      if (best) {
        // חלונות שבת וחג פעילים יחד (למשל שבת שאחריה חג במוצאה, או חג ביום שישי)
        if (saw.shabbat && saw.chag) best.both = true;
        // חג שחל בשבת עצמה: נרות שבת בלבד (נרות-חג מסוננים בימי שישי), אבל יום
        // השבת הוא יום-טוב — למשל סוכות א' או שמיני עצרת שחלים בשבת
        if (best.kind === "shabbat") {
          var satIso = isoOf(new Date(best.candles.getTime() + 24 * 3600000));
          var ev = holidayEventOn(satIso);
          if (ev) { best.both = true; best.holEvent = ev; }
        }
      }
      return best;
    }

    // ── נרות השבת (10/2026, בסגנון הדמו): קנבס עם פמוטי כסף (שבת, יום כיפור, פסח) או זהב (ראש השנה,
    //    סוכות, שמחת תורה, שבועות), נרות שעווה עם טפטוף, להבה חיה (ליבה כחולה, הילה, הבהוב), נר נשמה ביום
    //    כיפור. דולקים מהרגע שהפאנל מופיע (עלות השחר) ונשרפים לאט אחרי זמן ההדלקה. ציור עד 30fps בטלפון;
    //    עוצר כשהפאנל מחוץ למסך, כשחלון פתוח (lux-modal-open) או כשהלשונית מוסתרת. ──
    var CV = { el: null, ctx: null, raf: 0, st: null, last: 0, W: 0, H: 0, dpr: 1, vis: true, io: null, t0: 0 };
    var GOLD_HOL = { rh: 1, sukkot: 1, st: 1, shavuot: 1 };
    function cvHash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
    function cvNoise(x) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return cvHash(i) * (1 - u) + cvHash(i + 1) * u; }
    function cvRR(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
    function cvMetal(c, x0, x1, gold) {
      var g = c.createLinearGradient(x0, 0, x1, 0), stops = gold ? ["#6f4a0e", "#f6dc93", "#b8862f", "#fff1c1", "#7a5410"] : ["#3f4652", "#e7eaee", "#8f97a3", "#f9fafb", "#525a66"];
      stops.forEach(function (v, i) { g.addColorStop(i / (stops.length - 1), v); });
      return g;
    }
    function cvHolder(c, x, base, s, gold) {
      c.fillStyle = cvMetal(c, x - 24 * s, x + 24 * s, gold);
      c.beginPath();
      c.moveTo(x - 23 * s, base); c.quadraticCurveTo(x - 23 * s, base - 5 * s, x - 14 * s, base - 7 * s); c.quadraticCurveTo(x - 5 * s, base - 9 * s, x - 3.2 * s, base - 15 * s);
      c.lineTo(x - 3.2 * s, base - 22 * s); c.quadraticCurveTo(x - 8 * s, base - 24 * s, x - 3.2 * s, base - 26 * s); c.lineTo(x - 3.2 * s, base - 34 * s);
      c.quadraticCurveTo(x - 5 * s, base - 37 * s, x - 11 * s, base - 40 * s); c.lineTo(x - 13 * s, base - 43 * s); c.lineTo(x + 13 * s, base - 43 * s); c.lineTo(x + 11 * s, base - 40 * s);
      c.quadraticCurveTo(x + 5 * s, base - 37 * s, x + 3.2 * s, base - 34 * s); c.lineTo(x + 3.2 * s, base - 26 * s); c.quadraticCurveTo(x + 8 * s, base - 24 * s, x + 3.2 * s, base - 22 * s);
      c.lineTo(x + 3.2 * s, base - 15 * s); c.quadraticCurveTo(x + 5 * s, base - 9 * s, x + 14 * s, base - 7 * s); c.quadraticCurveTo(x + 23 * s, base - 5 * s, x + 23 * s, base); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(x, base - 43 * s, 13 * s, 2.6 * s, 0, 0, 6.2832); c.fill();
      c.strokeStyle = gold ? "rgba(255,244,214,.55)" : "rgba(255,255,255,.55)"; c.lineWidth = s; c.beginPath(); c.ellipse(x, base - 43 * s, 12 * s, 2.2 * s, 0, Math.PI, 6.2832); c.stroke();
      return base - 43 * s;
    }
    function cvCandle(c, x, top, s, hgt, burn, litK) {
      var w = 12 * s, hh = hgt * s, y0 = top - hh;
      var g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, "#d9ccb0"); g.addColorStop(.32, "#fffdf7"); g.addColorStop(.7, "#f3e9d4"); g.addColorStop(1, "#c4b494");
      c.fillStyle = g; cvRR(c, x - w / 2, y0, w, hh, [2 * s, 2 * s, 1, 1]); c.fill();
      c.fillStyle = "#fffaf0"; c.beginPath(); c.ellipse(x, y0 + s, w / 2 - .4 * s, 1.8 * s, 0, 0, 6.2832); c.fill();
      if (burn > .15) { c.fillStyle = "rgba(255,252,240,.95)"; cvRR(c, x + w / 2 - 2.6 * s, y0, 2.4 * s, (3 + burn * 10) * s, 1.2 * s); c.fill(); }
      if (litK > 0) {
        var gg = c.createRadialGradient(x, y0, 0, x, y0, 9 * s);
        gg.addColorStop(0, "rgba(255,200,110," + (.55 * Math.min(1, litK)).toFixed(3) + ")"); gg.addColorStop(1, "rgba(255,200,110,0)");
        c.fillStyle = gg; c.beginPath(); c.arc(x, y0, 9 * s, 0, 6.2832); c.fill();
      }
      c.strokeStyle = "#2a2018"; c.lineWidth = 1.4 * s; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y0 + .5 * s); c.quadraticCurveTo(x + .6 * s, y0 - 2.5 * s, x + .2 * s, y0 - 5 * s); c.stroke();
      if (litK > 0) { c.fillStyle = "rgba(255,120,40," + Math.min(1, litK).toFixed(3) + ")"; c.beginPath(); c.arc(x + .2 * s, y0 - 5 * s, s, 0, 6.2832); c.fill(); }
      return y0 - 4 * s;
    }
    function cvMemorial(c, x, base, s) {
      var w = 20 * s, h = 30 * s, y0 = base - h;
      c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(x - w / 2, y0, w, h);
      c.fillStyle = "rgba(250,246,236,.92)"; c.fillRect(x - w / 2 + 1.2 * s, y0 + h * .35, w - 2.4 * s, h * .65 - s);
      c.fillStyle = "rgba(255,190,90,.28)"; c.fillRect(x - w / 2, y0, w, h);
      c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = s; c.strokeRect(x - w / 2, y0, w, h);
      c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(x - w / 2 + 2 * s, y0 + 2 * s, 1.6 * s, h - 4 * s);
      c.strokeStyle = "#2a2018"; c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(x, y0 + h * .35); c.lineTo(x, y0 + h * .35 - 3.5 * s); c.stroke();
      return y0 + h * .35 - 3 * s;
    }
    function cvFlame(c, x, y, s, now, seed, k) {
      if (k <= .01) return;
      var t = RED ? seed : now / 1000, f1 = cvNoise(t * 3.1 + seed), f2 = cvNoise(t * 5.7 + seed * 1.7), f3 = cvNoise(t * 1.4 + seed * 2.9);
      var h = s * (25 + 7 * f1) * k, w = s * (6 + 1.4 * f2) * k, sw = (f3 - .5) * s * 4.5 * k;
      var gx = x + sw * .35, gy = y - h * .45, R = s * (52 + 8 * f1) * k;
      c.save(); c.globalCompositeOperation = "lighter";
      var g = c.createRadialGradient(gx, gy, 0, gx, gy, R);
      g.addColorStop(0, "rgba(255,196,96,.5)"); g.addColorStop(.3, "rgba(255,150,50,.16)"); g.addColorStop(1, "rgba(255,120,30,0)");
      c.fillStyle = g; c.beginPath(); c.arc(gx, gy, R, 0, 6.2832); c.fill();
      c.beginPath(); c.moveTo(x, y + s * 1.2);
      c.bezierCurveTo(x - w, y - h * .1, x - w * .75 + sw * .3, y - h * .6, x + sw, y - h);
      c.bezierCurveTo(x + w * .75 + sw * .3, y - h * .6, x + w, y - h * .1, x, y + s * 1.2);
      g = c.createRadialGradient(x + sw * .12, y - h * .26, 0, x + sw * .12, y - h * .3, h * .9);
      g.addColorStop(0, "rgba(255,255,244,1)"); g.addColorStop(.26, "rgba(255,236,164,.98)"); g.addColorStop(.6, "rgba(255,166,58,.9)"); g.addColorStop(1, "rgba(255,80,20,0)");
      c.fillStyle = g; c.fill();
      g = c.createRadialGradient(x, y - h * .06, 0, x, y - h * .06, w * .95);
      g.addColorStop(0, "rgba(96,140,255,.55)"); g.addColorStop(1, "rgba(96,140,255,0)");
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y - h * .05, w * .8, Math.max(h * .13, .1), 0, 0, 6.2832); c.fill();
      c.restore();
    }
    // הדלקה בכניסת הפאנל: הלהבה "נתפסת" (easeOutBack), הנר השני אחרי הראשון
    function cvIgnite(now, delay) {
      if (RED) return 1;
      var k = Math.max(0, Math.min(1, (now - CV.t0 - delay) / 650));
      if (k <= 0) return 0;
      var c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
    }
    function cvDraw(now) {
      var c = CV.ctx, W = CV.W, H = CV.H, st = CV.st || {};
      c.setTransform(CV.dpr, 0, 0, CV.dpr, 0, 0); c.clearRect(0, 0, W, H);
      var s = H / 140, base = H - 3 * s, gold = !!GOLD_HOL[st.ytKey];
      // אחרי זמן ההדלקה הנרות מתקצרים לאט (עד ~38% בתוך 5 שעות)
      var burn = st.candles && !force ? Math.max(0, Math.min(300 / 330, (Date.now() - st.candles.getTime()) / (330 * 60000))) : 0;
      var xs = [W / 2 - 38 * s, W / 2 + 38 * s], hgt = 46 * (1 - .42 * burn);
      var ka = cvIgnite(now, 0), kb = cvIgnite(now, 420);
      var fa = cvCandle(c, xs[0], cvHolder(c, xs[0], base, s, gold), s, hgt, burn, ka);
      var fb = cvCandle(c, xs[1], cvHolder(c, xs[1], base, s, gold), s, hgt, burn, kb);
      if (st.ytKey === "yk") cvFlame(c, W / 2, cvMemorial(c, W / 2, base, s), s * .6, now, 4.1, cvIgnite(now, 800));
      cvFlame(c, xs[0], fa, s, now, 1.3, ka); cvFlame(c, xs[1], fb, s, now, 7.7, kb);
    }
    function cvSize() {
      if (!CV.el) return;
      var r = CV.el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      CV.W = r.width; CV.H = r.height; CV.dpr = Math.min(window.devicePixelRatio || 1, 2);
      CV.el.width = Math.round(CV.W * CV.dpr); CV.el.height = Math.round(CV.H * CV.dpr);
    }
    function cvKick() { if (!CV.raf && CV.el) CV.raf = requestAnimationFrame(cvLoop); }
    function cvLoop(now) {
      CV.raf = 0;
      if (!CV.el || !CV.el.isConnected) { CV.el = null; if (CV.io) { CV.io.disconnect(); CV.io = null; } return; }
      if (document.hidden || !CV.vis || document.documentElement.classList.contains("lux-modal-open")) return; // cvKick מחדש
      if (!CV.W) cvSize();
      if (CV.W && now - CV.last >= (MOB ? 33 : 16)) { CV.last = now; try { cvDraw(now); } catch (e) {} }
      if (!RED || now - CV.t0 < 1500) CV.raf = requestAnimationFrame(cvLoop);
    }
    function cvMount(panel, st) {
      CV.st = st;
      var el = panel && panel.querySelector(".lux-erev-cv");
      if (!el) return;
      if (CV.el !== el) {
        CV.el = el; CV.ctx = el.getContext("2d"); CV.t0 = performance.now(); CV.vis = true; CV.W = 0; cvSize();
        if (CV.io) CV.io.disconnect();
        if ("IntersectionObserver" in window) {
          CV.io = new IntersectionObserver(function (es) { CV.vis = !!(es[0] && es[0].isIntersecting); cvKick(); });
          CV.io.observe(el);
        }
      }
      cvKick();
    }
    document.addEventListener("visibilitychange", cvKick);
    try { new MutationObserver(cvKick).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
    window.addEventListener("resize", function () { if (CV.el) { cvSize(); cvKick(); } });
    function txt(id) { var el = document.getElementById(id); return el ? (el.textContent || "").trim() : ""; }
    function parshaName() {
      var p = (window.SHABBAT_PARASHA_NAME || txt("stat-parasha") || "").replace(/^פרשת\s+/, "").trim();
      return (p && p !== "--") ? p : "";
    }
    function holName() { return window.HOLIDAY_NAME_HE || "חג"; }
    // HOLIDAY_NAME_HE מגיע לעיתים באנגלית (למשל "Erev Yom Kippur" מפריט hebcal ללא
    // שדה עברי) — מתרגמים לשמות עבריים לתצוגה ולזיהוי סוג הברכה
    function _holHebName(n) {
      n = String(n || "");
      if (!/[A-Za-z]/.test(n)) return n; // כבר בעברית
      if (/Kippur/i.test(n)) return "יום הכיפורים";
      if (/Rosh Hashana/i.test(n)) return "ראש השנה";
      if (/Simchat Torah/i.test(n)) return "שמחת תורה";
      if (/Shmini Atzeret/i.test(n)) return "שמיני עצרת";
      if (/Sukkot/i.test(n)) return "סוכות";
      if (/Pesach|Passover/i.test(n)) return "פסח";
      if (/Shavuot/i.test(n)) return "שבועות";
      return n;
    }
    // שם החג לתצוגה — כשחג חל בשבת עצמה שם החג מגיע מהאירוע שנמצא ב-state()
    // (צינור נרות-החג מסנן הדלקות של ימי שישי ולכן HOLIDAY_NAME_HE עלול להיות ריק/ישן)
    function dispHolName(st) {
      if (st && st.holName) return st.holName; // מהלוח העברי (holyBlock)
      // name (המנורמל) עדיף על heb — שדה heb של hebcal כולל לעיתים את מספר השנה
      // ("ראש השנה 5787"); בסוף מוסר גם ספיח-שנה אם נשאר
      var raw = st && st.holEvent ? (st.holEvent.name || st.holEvent.heb || holName()) : holName();
      return _holHebName(String(raw).replace(/\s+\d{4,4}\s*$/, ""));
    }
    // סוג הברכה לפי החג: ביום כיפור אין "חג שמח" אלא "גמר חתימה טובה"; בראש השנה "שנה טובה"
    function holGreetKind(st) {
      var n = String(dispHolName(st));
      if (/כיפור|כפור/.test(n)) return "yk";
      if (/ראש השנה/.test(n)) return "rh";
      return "chag";
    }
    function chagGreetWord(st) {
      var gk = holGreetKind(st);
      return gk === "yk" ? "גמר חתימה טובה" : gk === "rh" ? "שנה טובה ומתוקה" : "חג שמח";
    }
    function hasDvarTorah(name) {
      try { var k = window._matchMoad && window._matchMoad(name); return !!(k && window._DT && window._DT[k]); } catch (e) { return false; }
    }

    // ── הכפתורים ──
    function btn(icon, label, action, cls) {
      return '<button type="button" class="prayer-btn lux-erev-btn' + (cls ? " " + cls : "") + '" data-erev="' + action + '">' +
        '<span class="lux-erev-ico">' + icon + '</span><span class="prayer-label">' + esc(label) + '</span></button>';
    }
    var ACTIONS = {
      shir: function () { if (typeof openShirHashirimPage === "function") openShirHashirimPage(); },
      shnayim: function () {
        var p = window.SHABBAT_PARASHA_NAME, e = window.SHABBAT_PARASHA_ETITLE;
        if (e && typeof openShnayimMikraModal === "function") openShnayimMikraModal(p || e, e);
        else { var l = document.getElementById("shnayim-mikra-link"); if (l) l.click(); }
      },
      parsha: function () { if (typeof window._openShabbatParasha === "function") window._openShabbatParasha(); },
      times: function () { if (typeof openShabbatInfoModal === "function") openShabbatInfoModal(); },
      // השם שהגריד הציג (census א49) — לא HOLIDAY_NAME_HE הגולמי (אנגלית / ריק ביום טוב עצמו)
      dvar: function () { if (typeof window._openMoadByName === "function") window._openMoadByName(dispHolName(_gridSt)); },
      hamazon: function () { openPrayer("birkat-hamazon", "ברכת המזון", "Birkat Hamazon"); },
      mincha: function () { openPrayer("mincha", "תפילת מנחה", "Mincha"); },
      shema: function () { openPrayer("shema", "שמע ישראל", "Shema"); },
      tehillim: function () { if (typeof openTehillimPage === "function") openTehillimPage(); },
      birkot: function () { if (typeof openBirkotBoardPage === "function") openBirkotBoardPage(); },
      almichya: function () { openPrayer("al-hamichya", "ברכת מעין שלוש", "Al HaMichya"); },
      sefarim: function () { if (typeof openSefarimNosafimPage === "function") openSefarimNosafimPage(); },
      motzei: function () { if (typeof openMotzeiShabbatModal === "function") openMotzeiShabbatModal(); },
      more: function () { moreOpen = !moreOpen; renderMore(); }
    };
    // ── "עוד תפילות וספרים" (10/2026, בקשת בעל האתר): מתחת לגריד השבת — כל כפתורי הגריד הרגיל
    //    (שורה עליונה + "תפילות נוספות") שחסרים בגריד הזה, בלי כפילויות. הכפתורים משוכפלים מהגריד
    //    הרגיל עצמו (אותו onclick, אותו עיצוב), ולכן כל שינוי עתידי שם מופיע גם כאן. ──
    var moreOpen = false;
    var EREV_KEY = { hamazon: "birkat-hamazon", mincha: "mincha", shema: "shema", tehillim: "openTehillimPage", birkot: "openBirkotBoardPage", almichya: "al-hamichya", sefarim: "openSefarimNosafimPage", motzei: "openMotzeiShabbatModal" };
    function btnKey(b) {
      var oc = b.getAttribute("onclick") || "", m = oc.match(/openPrayer\(\s*'([^']+)'/);
      if (m) return m[1];
      m = oc.match(/^\s*([\w$.]+)\s*\(/);
      return m ? m[1] : (b.textContent || "").trim();
    }
    function renderMore() {
      var grid = document.getElementById("lux-erev-grid");
      if (!grid) return;
      var btn = grid.querySelector(".lux-erev-more"), box = grid.querySelector(".lux-erev-more-grid");
      if (!btn || !box) return;
      btn.setAttribute("aria-expanded", moreOpen ? "true" : "false");
      var lbl = btn.querySelector(".lux-erev-more-lbl");
      if (lbl) lbl.textContent = moreOpen ? "פחות" : "עוד תפילות וספרים";
      if (!moreOpen) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      var have = {}, out = [];
      grid.querySelectorAll("[data-erev]").forEach(function (b) { var k = EREV_KEY[b.getAttribute("data-erev")]; if (k) have[k] = 1; });
      document.querySelectorAll("#prayer-grid-wrap > :not(#lux-erev-grid) .prayer-btn").forEach(function (b) {
        var k = btnKey(b);
        if (have[k]) return;
        have[k] = 1;
        var c = b.cloneNode(true);
        c.removeAttribute("id");
        c.classList.remove("hidden");
        out.push(c.outerHTML);
      });
      box.innerHTML = out.join("");
      box.classList.remove("hidden");
    }
    var _gridSt = null;
    function gridHtml(st) {
      _gridSt = st;
      var b = [];
      if (st.kind === "shabbat" || st.both) {
        var p = parshaName();
        b.push(btn("🌹", "שיר השירים", "shir", "lux-erev-hot"));
        b.push(btn("📜", "שניים מקרא ואחד תרגום", "shnayim", "lux-erev-hot"));
        b.push(btn("📖", p ? "פרשת " + p : "פרשת השבוע", "parsha", "lux-erev-hot"));
        b.push(btn("🕯️", "זמני כניסת ויציאת שבת", "times"));
        b.push(btn("🌤️", "מנחה של ערב שבת", "mincha"));
        b.push(btn("🍞", "ברכת המזון", "hamazon"));
        b.push(btn("🎵", "תהילים", "tehillim"));
        b.push(btn("🍎", "לוח ברכות הנהנין", "birkot"));
        b.push(btn(st.entered ? "✨" : "🍇", st.entered ? "סדר מוצאי שבת" : "ברכת מעין שלוש", st.entered ? "motzei" : "almichya"));
      } else {
        var h = dispHolName(st);
        b.push(btn("🕯️", "זמני כניסת ויציאת " + h, "times", "lux-erev-hot"));
        if (hasDvarTorah(h)) b.push(btn("📖", "דבר תורה ל" + h, "dvar", "lux-erev-hot"));
        else b.push(btn("📖", "פרשת השבוע", "parsha", "lux-erev-hot"));
        b.push(btn("🎵", "תהילים", "tehillim", "lux-erev-hot"));
        b.push(btn("🌤️", "מנחה של ערב חג", "mincha"));
        b.push(btn("🍞", "ברכת המזון", "hamazon"));
        b.push(btn("✡️", "שמע ישראל", "shema"));
        b.push(btn("🍎", "לוח ברכות הנהנין", "birkot"));
        b.push(btn("🍇", "ברכת מעין שלוש", "almichya"));
        b.push(btn("📚", "ספרים נוספים", "sefarim"));
      }
      return '<div class="lux-erev-grid-head">' +
          (st.both ? "🕯️ לכבוד שבת קודש ו" + esc(dispHolName(st)) :
           st.kind === "shabbat" ? "🕯️ לכבוד שבת קודש" : "🕯️ לכבוד " + esc(dispHolName(st))) +
        "</div>" +
        '<div class="grid grid-cols-3 gap-2">' + b.join("") + "</div>" +
        '<div class="lux-erev-more-wrap"><button type="button" class="lux-erev-more" data-erev="more" aria-expanded="false" aria-controls="lux-erev-more-grid">' +
          '<span class="lux-erev-more-lbl">עוד תפילות וספרים</span>' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" d="M19 9l-7 7-7-7"/></svg>' +
        "</button></div>" +
        '<div id="lux-erev-more-grid" class="lux-erev-more-grid grid grid-cols-3 gap-2 hidden"></div>';
    }
    // החלק הדינמי של הפאנל (כותרת, פרשה, זמנים) — מוחלף לבדו כשהנתונים מתעדכנים,
    // כדי שהעיטורים המונפשים (אבק, נרות, הילה) לא ייבנו מחדש ולא ירצדו
    function panelDynHtml(st) {
      var isS = st.kind === "shabbat";
      var showShabbat = isS || st.both; // בשילוב שבת+חג — זמני השבת הם הקובעים בתצוגה
      // זמני הבלוק הנוכחי (הדלקה בערב, צאת היום האחרון) — גם ביום השבת עצמו, כשהנתונים הכלליים כבר על השבוע הבא
      var enter = st.enterStr || (showShabbat ? (window.SHABBAT_CANDLES_STR || txt("shabbat-enter")) : (window.HOLIDAY_CANDLES_STR || ""));
      var exit = st.exitStr || (showShabbat ? (window.SHABBAT_HAVDALAH_STR || txt("shabbat-exit")) : (window.HOLIDAY_HAVDALAH_STR || ""));
      var p = showShabbat && !st.both ? parshaName() : "";
      var hn = dispHolName(st);
      var gk = holGreetKind(st);
      var chagWord = st.both ? (gk === "rh" ? "שנה טובה" : gk === "yk" ? "גמר חתימה טובה" : "חג שמח") : chagGreetWord(st);
      var title = st.both ? "שבת שלום ו" + chagWord : (isS ? "שבת שלום" : chagWord);
      // כשחג חל בשבת אין פרשת-שבוע רגילה (קוראים בחג) — מציגים את שם החג
      var sub = st.both ? (hn !== "חג" ? hn : "") : (isS ? (p ? "פרשת " + p : "") : (hn !== "חג" ? hn : ""));
      var tag = st.both ? "בואי כלה שבת המלכה — ומועדים לשמחה" :
        isS ? "בואי כלה, שבת המלכה" :
        gk === "yk" ? "יהי רצון שתיחתמו בספר החיים" :
        gk === "rh" ? "כתיבה וחתימה טובה" :
        "מועדים לשמחה, חגים וזמנים לששון";
      var entered = st.both ? "שבת שלום ו" + chagWord + " 🕊️" :
        isS ? "שבת שלום ומבורך 🕊️" :
        gk === "yk" ? "גמר חתימה טובה 🕊️" :
        gk === "rh" ? "שנה טובה ומתוקה 🕊️" :
        "מועדים לשמחה 🕊️";
      return '<div class="lux-erev-title">' + title + "</div>" +
        '<div class="lux-erev-orn" aria-hidden="true"><span>✡</span></div>' +
        (sub ? '<div class="lux-erev-sub">' + esc(sub) + "</div>" : "") +
        '<div class="lux-erev-tag">' + tag + "</div>" +
        '<div class="lux-erev-times">' +
          (enter && enter !== "--:--" ? '<span>🕯️ הדלקת נרות <b dir="ltr">' + esc(enter) + "</b></span>" : "") +
          (exit && exit !== "--:--" ? '<span>✨ ' + (showShabbat ? "הבדלה" : "צאת החג") + ' <b dir="ltr">' + esc(exit) + "</b></span>" : "") +
        "</div>" +
        (st.entered && entered ? '<div class="lux-erev-entered">' + entered + "</div>" : "");
    }
    function panelHtml(st) {
      var dust = "";
      for (var di = 0; di < 12; di++) {
        // מיקומים דטרמיניסטיים — בנייה חוזרת של הפאנל לא "מקפיצה" את החלקיקים
        var f1 = Math.sin(di * 127.1) * 43758.5453; f1 -= Math.floor(f1);
        var f2 = Math.sin(di * 311.7) * 12543.2171; f2 -= Math.floor(f2);
        dust += '<i style="left:' + (4 + f1 * 92).toFixed(2) + "%;animation-delay:" + (f2 * 6).toFixed(2) + "s;animation-duration:" + (5 + f1 * 5).toFixed(2) + 's;"></i>';
      }
      return '<div class="lux-erev-dust" aria-hidden="true">' + dust + "</div>" +
        '<span class="lux-erev-corner c1" aria-hidden="true">✦</span><span class="lux-erev-corner c2" aria-hidden="true">✦</span>' +
        '<span class="lux-erev-corner c3" aria-hidden="true">✦</span><span class="lux-erev-corner c4" aria-hidden="true">✦</span>' +
        '<div class="lux-erev-halo" aria-hidden="true"></div>' +
        '<div class="lux-erev-candles"><canvas class="lux-erev-cv" aria-hidden="true"></canvas></div>' +
        '<div class="lux-erev-dyn">' + panelDynHtml(st) + "</div>";
    }

    var lastKey = "";
    function apply() {
      var st = state();
      var body = document.body;
      var wrap = document.getElementById("shabbat-countdown-wrap");
      var gridWrap = document.getElementById("prayer-grid-wrap");
      var panel = document.getElementById("lux-erev-panel");
      var grid = document.getElementById("lux-erev-grid");
      if (!st) {
        if (panel) panel.remove();
        if (grid) grid.remove();
        // classList.remove של מחלקות שאינן קיימות עדיין כותב את מאפיין ה-class
        // (מוטציית DOM על ה-body כל 3/30 שניות) — מסירים רק כשבאמת יש מה להסיר
        if (body.classList.contains("lux-erev") || body.classList.contains("lux-erev-chag") || body.classList.contains("lux-erev-entered"))
          body.classList.remove("lux-erev", "lux-erev-chag", "lux-erev-entered");
        lastKey = "";
        return;
      }
      if (!wrap || !gridWrap) return;
      body.classList.add("lux-erev");
      // בשילוב שבת+חג — עיצוב השבת (הזהוב) קובע
      body.classList.toggle("lux-erev-chag", st.kind === "chag" && !st.both);
      body.classList.toggle("lux-erev-entered", !!st.entered);
      // במצב כפוי לבדיקה — הספירה לאחור מוצגת עם ערך דמו (startShabbatCountdown מסתיר אותה כשאין יעד אמיתי)
      if (force && wrap.classList.contains("hidden")) {
        wrap.classList.remove("hidden");
        wrap.style.opacity = "1";
        var dd = document.getElementById("countdown-display"), tt = document.getElementById("countdown-event-type");
        if (dd) dd.textContent = "00:47:12";
        if (tt) tt.textContent = st.both ? "כניסת שבת וחג" : st.kind === "chag" ? "כניסת החג" : "כניסת שבת";
      }
      var key = [st.kind, st.both ? 1 : 0, st.entered ? 1 : 0, parshaName(), dispHolName(st), st.enterStr, st.exitStr, window.SHABBAT_CANDLES_STR, window.SHABBAT_HAVDALAH_STR, window.HOLIDAY_CANDLES_STR, window.HOLIDAY_HAVDALAH_STR].join("|");
      if (panel && grid && key === lastKey) { cvMount(panel, st); return; }
      lastKey = key;
      if (!panel) {
        panel = document.createElement("div");
        panel.id = "lux-erev-panel";
        wrap.insertAdjacentElement("beforebegin", panel);
        panel.innerHTML = panelHtml(st);
        cvMount(panel, st);
      } else {
        // עדכון נקודתי של הטקסטים בלבד — בנייה מלאה מחדש מאתחלת את כל
        // האנימציות (אבק, הילה, נרות) וגורמת לריצוד בכל הגעת נתון חדש
        var dyn = panel.querySelector(".lux-erev-dyn");
        if (dyn) dyn.innerHTML = panelDynHtml(st);
        else panel.innerHTML = panelHtml(st);
        cvMount(panel, st);
      }
      if (!grid) {
        grid = document.createElement("div");
        grid.id = "lux-erev-grid";
        gridWrap.insertAdjacentElement("afterbegin", grid);
        grid.addEventListener("click", function (e) {
          var b = e.target.closest("[data-erev]");
          if (!b) return;
          var fn = ACTIONS[b.getAttribute("data-erev")];
          if (fn) { try { fn(); } catch (err) { console.warn("erev action:", err); } }
        });
      }
      grid.innerHTML = gridHtml(st);
      if (moreOpen) renderMore(); // רענון הנתונים לא סוגר את "עוד תפילות וספרים" שנפתח
    }
    setTimeout(apply, 1500);
    setInterval(apply, 30000);
    // הנתונים מגיעים אחרי טעינת הדשבורד — בודקים בתדירות גבוהה בדקה הראשונה
    var n = 0, fast = setInterval(function () { apply(); if (++n > 20) clearInterval(fast); }, 3000);
  });

  /* ═══════════════════════════════════════════════════════════════
     LUX 9 — טבעת עומר זהב, מצבי אווירה למועדים, ניצוצות, הדרן
     ═══════════════════════════════════════════════════════════════ */

  /* ── 46. ספירת העומר — טבעת זהב תכשיטית ─────────────────────────
     גרדיאנט זהב על הטבעת, נקודת ל"ג בעומר (✦ ביום 33), מספר מוזהב.
     בדיקה ידנית: ?omer=33 בכתובת מציג את הכרטיס עם יום 33. */
  safe("omerGoldRing", function () {
    var forceDay = 0;
    try {
      var q = new URLSearchParams(location.search).get("omer");
      if (q) forceDay = Math.max(1, Math.min(49, parseInt(q, 10) || 0));
    } catch (e) {}
    var SVG_NS = "http://www.w3.org/2000/svg";
    function decorate() {
      var svg = document.querySelector(".omer-ring-svg");
      if (!svg || svg.querySelector("#lux-omer-grad")) return;
      var defs = document.createElementNS(SVG_NS, "defs");
      var grad = document.createElementNS(SVG_NS, "linearGradient");
      grad.setAttribute("id", "lux-omer-grad");
      grad.setAttribute("x1", "0%"); grad.setAttribute("y1", "0%");
      grad.setAttribute("x2", "100%"); grad.setAttribute("y2", "100%");
      [["0%", "#fff3c4"], ["45%", "#f2d98a"], ["100%", "#dfa933"]].forEach(function (st) {
        var s = document.createElementNS(SVG_NS, "stop");
        s.setAttribute("offset", st[0]); s.setAttribute("stop-color", st[1]);
        grad.appendChild(s);
      });
      defs.appendChild(grad);
      svg.insertBefore(defs, svg.firstChild);
      var ring = svg.querySelector("#omer-ring-progress");
      if (ring) ring.style.stroke = "url(#lux-omer-grad)";
      // נקודת ל"ג בעומר — כוכב קטן על הטבעת ביום 33
      // ה-SVG מסובב 90°- כך שההתחלה למעלה; זווית יום 33 מחושבת מתחילת הקשת
      var ang = (33 / 49) * 2 * Math.PI;
      var cx = 48 + 42 * Math.cos(ang), cy = 48 + 42 * Math.sin(ang);
      var lag = document.createElementNS(SVG_NS, "circle");
      lag.setAttribute("cx", cx.toFixed(1)); lag.setAttribute("cy", cy.toFixed(1));
      lag.setAttribute("r", "3.4");
      lag.setAttribute("class", "lux-omer-lag");
      lag.setAttribute("title", 'ל"ג בעומר');
      svg.appendChild(lag);
      var cont = document.querySelector(".omer-ring-container");
      if (cont && !cont.querySelector(".lux-omer-sparkle")) {
        var sp = document.createElement("span");
        sp.className = "lux-omer-sparkle";
        sp.textContent = "✨";
        cont.appendChild(sp);
      }
    }
    function applyForce() {
      if (!forceDay) return;
      var c = document.getElementById("omer-container");
      if (!c) return;
      c.classList.remove("hidden");
      c.classList.add("flex");
      var n = document.getElementById("omer-day-num");
      if (n) n.textContent = forceDay;
      try { if (typeof window.generateOmerText === "function") window.generateOmerText(forceDay); } catch (e) {}
      try { if (typeof window.updateOmerRing === "function") window.updateOmerRing(forceDay); } catch (e) {}
    }
    setTimeout(function () { decorate(); applyForce(); }, 1500);
    setTimeout(function () { decorate(); applyForce(); }, 5000);
  });

  /* ── 47. מצבי אווירה למועדים — חנוכה, פורים, אלול, ימי תשובה, ט' באב ─
     רצועת אווירה עדינה מתחת לכותרת ההירו + גוון רקע לכל תקופה.
     לא רץ כשמצב ערב שבת/חג פעיל (הוא חזק ממנו). בדיקה: ?season=chanuka|purim|elul|teshuva|av9 */
  safe("seasonalMoods", function () {
    var force = null;
    try {
      var q = new URLSearchParams(location.search).get("season");
      if (["chanuka", "purim", "av9"].indexOf(q) >= 0) force = q;
    } catch (e) {}
    var _fmt = null;
    function hebOf(d) {
      try {
        if (!_fmt) _fmt = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric" });
        var m = "", day = 0;
        _fmt.formatToParts(d).forEach(function (p) { if (p.type === "month") m = p.value; if (p.type === "day") day = parseInt(p.value, 10); });
        return { m: m, d: day };
      } catch (e) { return null; }
    }
    // מזהה את מצב האווירה הנוכחי; חנוכה מחזירה גם את מספר הנר של היום
    function detect() {
      if (force) return { mood: force, night: force === "chanuka" ? 4 : 0 };
      var now = new Date();
      var h = hebOf(now);
      if (!h) return null;
      // חנוכה — היום של חנוכה עכשיו (script.js: מתחלף בצאת הכוכבים, בשישי בהדלקת נרות שבת; 12/2026)
      var chDay = typeof window._chanukahDayNow === "function" ? window._chanukahDayNow() : 0;
      if (chDay > 0) return { mood: "chanuka", night: chDay };
      if (/^Adar/.test(h.m) && !/Adar I$/.test(h.m) && (h.d === 14 || h.d === 15)) return { mood: "purim", night: 0 };
      if (/^Av/.test(h.m) && (h.d === 9 || (h.d === 10 && now.getDay() === 0))) return { mood: "av9", night: 0 };
      return null;
    }
    function stripHtml(st) {
      if (st.mood === "chanuka") {
        var candles = "";
        for (var i = 8; i >= 1; i--) {
          candles += '<span class="lux-chan-c' + (i <= st.night ? " lux-chan-lit" : "") + '"><i></i></span>';
          if (i === 5) candles += '<span class="lux-chan-c lux-chan-shamash lux-chan-lit"><i></i></span>';
        }
        return '<div class="lux-chan-row" aria-hidden="true">' + candles + "</div>" +
          '<div class="lux-season-lbl">חנוכה שמח · נר ' + ["", "ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שביעי", "שמיני"][st.night] + "</div>";
      }
      if (st.mood === "purim") return '<div class="lux-season-lbl">🎭 פורים שמח! ונהפוך הוא 🎉</div>';
      if (st.mood === "av9") return '<div class="lux-season-lbl">🕯️ תשעה באב — צום קל ומועיל · יהפך לששון ולשמחה</div>';
      return "";
    }
    var cur = "";
    function apply() {
      var body = document.body;
      var st = body.classList.contains("lux-erev") ? null : detect();
      var el = document.getElementById("lux-season-strip");
      ["lux-season-chanuka", "lux-season-purim", "lux-season-av9"].forEach(function (c) {
        body.classList.toggle(c, !!st && c === "lux-season-" + st.mood);
      });
      if (!st) { if (el) el.remove(); cur = ""; return; }
      var key = st.mood + "|" + st.night;
      if (el && key === cur) return;
      cur = key;
      if (!el) {
        var orn = document.querySelector("#hero-section .hero-ornament");
        if (!orn) return;
        el = document.createElement("div");
        el.id = "lux-season-strip";
        orn.insertAdjacentElement("afterend", el);
      }
      el.className = "lux-season-" + st.mood;
      el.innerHTML = stripHtml(st);
      // החנוכייה בחנוכה — לחיצה פותחת את סדר הדלקת הנרות (openChanukahPage, 12/2026)
      if (st.mood === "chanuka") {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", "חנוכה שמח · פתיחת סדר הדלקת נרות חנוכה");
      } else {
        ["role", "tabindex", "aria-label"].forEach(function (k) { el.removeAttribute(k); });
      }
      if (!el.__chanWired) {
        el.__chanWired = true;
        var open = function () { if (el.classList.contains("lux-season-chanuka") && typeof window.openChanukahPage === "function") window.openChanukahPage(); };
        el.addEventListener("click", open);
        el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      }
    }
    setTimeout(apply, 1200);
    setTimeout(apply, 4000); // script.js (_chanukahDayNow) נטען אחרי lux.js בחלק מהטעינות
    setInterval(apply, 60000);
  });

  /* ── 48. ניצוצות קודש — התפרצות ניצוצות זהב בלחיצת "למדתי" ────── */
  safe("holySparks", function () {
    function burst(x, y) {
      // תנועה מופחתת — בלי ניצוצות (עם animation:none הן נשארו נקודות קבועות שנייה שלמה)
      try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) {}
      var box = document.createElement("div");
      box.className = "lux-sparks";
      box.setAttribute("aria-hidden", "true");
      for (var i = 0; i < 12; i++) {
        var s = document.createElement("i");
        var ang = (i / 12) * 2 * Math.PI + Math.random() * 0.5;
        var dist = 34 + Math.random() * 40;
        s.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(0) + "px");
        s.style.setProperty("--dy", (Math.sin(ang) * dist - 18).toFixed(0) + "px");
        s.style.animationDelay = (Math.random() * 0.08).toFixed(2) + "s";
        box.appendChild(s);
      }
      box.style.left = x + "px";
      box.style.top = y + "px";
      document.body.appendChild(box);
      setTimeout(function () { box.remove(); }, 1000);
    }
    window.luxSparkBurst = burst;
    document.addEventListener("click", function (e) {
      if (!e.target.closest) return;
      var b = e.target.closest("#lux-pl-done, #lux-tr-done");
      // ניצוצות רק בסימון (לא בביטול — אז הכפתור כבר במצב "הושלם")
      if (b && !b.classList.contains("lux-tr-done-on")) burst(e.clientX || (innerWidth / 2), e.clientY || (innerHeight / 2));
    }, true);
  });

  /* ── 49. הדרן עלך — חגיגת סיום ספר ─────────────────────────────
     נקרא מסדר הלימוד האישי כשהספר הושלם. בדיקה: window.luxSiyum("מסילת ישרים") */
  safe("siyum", function () {
    window.luxSiyum = function (bookName) {
      var old = document.getElementById("lux-siyum");
      if (old) old.remove();
      var ov = document.createElement("div");
      ov.id = "lux-siyum";
      ov.setAttribute("role", "dialog");
      ov.setAttribute("aria-label", "חגיגת סיום " + bookName);
      ov.innerHTML =
        '<div class="lux-siyum-card">' +
          '<div class="lux-siyum-rays" aria-hidden="true"></div>' +
          '<div class="lux-siyum-crown" aria-hidden="true">👑</div>' +
          '<div class="lux-siyum-mazal">מזל טוב!</div>' +
          '<div class="lux-siyum-hadran">הַדְרָן עֲלָךְ</div>' +
          '<div class="lux-siyum-book">' + esc(bookName) + "</div>" +
          '<p class="lux-siyum-text">הֲדַרַן עֲלָךְ וְהַדְרָךְ עֲלָן, דַּעְתָּן עֲלָךְ וְדַעְתָּךְ עֲלָן,<br>לָא נִתְנְשֵׁי מִינָךְ וְלָא תִתְנְשֵׁי מִינָן</p>' +
          '<p class="lux-siyum-note">סיימתם ספר שלם בסדר הלימוד האישי — זכות עצומה! 🙌</p>' +
          '<button type="button" class="lux-siyum-btn">לחיים! 🥂</button>' +
        "</div>";
      document.body.appendChild(ov);
      luxModalOpen("lux-siyum");
      function close() { luxModalClose("lux-siyum"); }
      ov.querySelector(".lux-siyum-btn").addEventListener("click", close);
      ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      try { luxConfetti(); setTimeout(luxConfetti, 900); } catch (e) {}
    };
  });

  /* ── 55. נגישות דיאלוגים: role/aria-modal/שם נגיש לכל פופאפ שנוצר דינמית ──
     script.js ו-lux.js בונים עשרות מודאלים ב-JS בלי סמנטיקת dialog. כאן משלימים
     את המאפיינים בלבד (בלי ניהול פוקוס/Escape — אלה קיימים במנגנוני הסגירה)
     ברגע שאלמנט-שכבה נוסף ל-body: id שמסתיים ב-"-modal" או .lux-sheet-overlay. */
  safe("dialogA11y", function () {
    if (!("MutationObserver" in window)) return;
    // (10/2026) שם נגיש לחלון: כותרת h1–h4, ואם אין — אלמנט כותרת (‎*title*), ואם
    // התוכן עוד לא נבנה ברגע ההוספה — ניסיון חוזר; לחלונות בלי כותרת בכלל — שם קבוע לפי id
    // (בדיקת axe מצאה "dialog בלי שם" בדבר התורה למועד, בפרטי השבת ובמוצאי שבת)
    var DIALOG_NAMES = {
      "moad-torah-modal": "דבר תורה למועד",
      "shabbat-info-modal": "פרטי השבת והחג",
      "motzei-shabbat-modal": "סדר מוצאי שבת וחג",
    };
    function nameDialog(target, overlay, tries) {
      if (target.hasAttribute("aria-label") || target.hasAttribute("aria-labelledby")) return;
      var h = target.querySelector("h1, h2, h3, h4") ||
        target.querySelector("[class*='title'], [id*='title']");
      var txt = h && (h.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) { target.setAttribute("aria-label", txt.slice(0, 120)); return; }
      if (tries < 3) { setTimeout(function () { nameDialog(target, overlay, tries + 1); }, 250); return; }
      target.setAttribute("aria-label", DIALOG_NAMES[overlay.id] || "חלון");
    }
    function decorate(el) {
      try {
        if (!el || el.nodeType !== 1 || el.__luxA11yDone) return;
        var isOverlay =
          (el.id && /-modal$/.test(el.id)) || el.classList.contains("lux-sheet-overlay");
        if (!isOverlay) return;
        el.__luxA11yDone = true;
        // מודאל סטטי שכבר מסומן role="dialog" (למשל #sefaria-modal) — משלימים רק שם נגיש
        if (el.getAttribute("role") === "dialog") {
          nameDialog(el, el, 0);
          return;
        }
        // היעד: הכרטיס הפנימי אם יש (השכבה החיצונית היא רק רקע), אחרת השכבה עצמה
        var card = el.querySelector(".lux-sheet, .modal-inner, [id$='-card'], [id$='-inner']") || el;
        if (card.getAttribute("role") && card.getAttribute("role") !== "dialog") return;
        if (!card.getAttribute("role")) card.setAttribute("role", "dialog");
        if (!card.hasAttribute("aria-modal")) card.setAttribute("aria-modal", "true");
        nameDialog(card, el, 0);
      } catch (e) {}
    }
    document.querySelectorAll("body > [id$='-modal'], body > .lux-sheet-overlay").forEach(decorate);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var k = 0; k < added.length; k++) decorate(added[k]);
      }
    }).observe(document.body, { childList: true });
  });

  /* ── ניווט בחיצי המקלדת (10/2026) — טלפונים עם מקלדת (Qin F22 Pro) וגם בלי מסך מגע ──
     "שגם בטלפונים שהמסך שלהם לא מגע זה יעבוד עם החצים". במכשיר בלי עכבר: החיצים מזיזים
     מסגרת זהב בין הכפתורים לפי המיקום במסך, OK/Enter לוחץ, וכשאין כפתור בכיוון — הדף או
     החלון נגללים (כך קוראים ספר בחיצים). מקש "חזור" של אנדרואיד סוגר חלונות כרגיל (history).
     במחשב עם עכבר (pointer: fine) החיצים נשארים לגלילה הרגילה — הקוד לא מתערב.
     שכבה פעילה = החלון העליון הפתוח (ילד fixed של body שמכסה חלק ניכר מהמסך), אחרת הדף.
     "תוכן" = מה שבתוך הגלילה הראשית של השכבה; "כרום" = סרגלים קבועים (הסרגל העליון, הניווט
     התחתון, סרגל הכלים של קורא) — מגיעים אליהם רק כשאין לאן לגלול, אחרת חץ למטה בספר היה
     קופץ לסרגל הכלים במקום לגלול את הטקסט. כרטיס שיש בתוכו כפתורים — מנווטים לכפתורים עצמם. */
  safe("keypadNav", function () {
    var fine = window.matchMedia ? window.matchMedia("(pointer: fine)") : null;
    var de = document.documentElement;
    var NATIVE = "a[href], button, input:not([type=hidden]), select, textarea, summary, [onclick], " +
      "[role=button], [role=tab], [role=link], [role=switch], [role=checkbox], [role=menuitem], [role=option], label[for]";
    var SEL = NATIVE + ", [tabindex]";
    var DIRS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" };
    var SKIP_IDS = { "lux-topbar": 1, "lux-bottom-nav": 1, "toast-container": 1, "lux-sky": 1, "pwa-install-banner": 1,
      "fab-top": 1, "scroll-top-btn": 1, "lux-ptr": 1, "lux-splash": 1 };
    var lastIn = typeof WeakMap === "function" ? new WeakMap() : null, lastRoot = null;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setMode(onOff) { de.classList.toggle("lux-keynav", onOff); }
    document.addEventListener("pointerdown", function () { setMode(false); }, true);
    document.addEventListener("touchstart", function () { setMode(false); }, { capture: true, passive: true });

    function activeRoot() {
      var best = null, bz = -1e9, kids = document.body.children, area = innerWidth * innerHeight;
      for (var i = 0; i < kids.length; i++) {
        var el = kids[i];
        if ((el.id && SKIP_IDS[el.id]) || /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(el.tagName)) continue;
        if (el.__uxClosing || el.__uxExitFinish) continue;
        var cs = getComputedStyle(el);
        if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05 || cs.pointerEvents === "none") continue;
        var r = el.getBoundingClientRect();
        if (r.width * r.height < area * 0.18) continue;
        var z = parseInt(cs.zIndex, 10);
        if (isNaN(z)) z = 0;
        if (z >= bz) { bz = z; best = el; }
      }
      return best || document.body;
    }
    function fixedAnc(el, stop) {
      for (var n = el; n && n !== stop && n !== document.body; n = n.parentElement) {
        var p = getComputedStyle(n).position;
        if (p === "fixed" || p === "sticky") return n;
      }
      return null;
    }
    function canScrollY(n) {
      var cs = getComputedStyle(n);
      return (cs.overflowY === "auto" || cs.overflowY === "scroll") && n.scrollHeight > n.clientHeight + 2;
    }
    function mainScroller(root) {
      if (root === document.body) return document.scrollingElement || de;
      var best = canScrollY(root) ? root : null, ba = best ? root.clientWidth * root.clientHeight : 0;
      var all = root.querySelectorAll("*");
      for (var i = 0; i < all.length; i++) {
        var n = all[i];
        if (n.clientHeight < 80 || n.clientWidth * n.clientHeight <= ba) continue;
        if (canScrollY(n)) { best = n; ba = n.clientWidth * n.clientHeight; }
      }
      return best;
    }
    function isContent(el, root, sc) {
      if (!sc) return false;
      if (sc === document.scrollingElement || sc === de) return !fixedAnc(el, null);
      if (!sc.contains(el)) return false;
      var f = fixedAnc(el, sc);
      return !f || f === sc;
    }
    // הכפתור לא מכוסה (סרגל קבוע / שכבה אחרת מעליו) — בודקים את מרכזו ושתי נקודות בצדדים
    function unhidden(el, r) {
      var vw = innerWidth, vh = innerHeight, cy = Math.min(Math.max(r.top + r.height / 2, 1), vh - 1);
      var xs = [r.left + r.width / 2, r.left + r.width * 0.25, r.left + r.width * 0.75];
      for (var i = 0; i < xs.length; i++) {
        var h = document.elementFromPoint(Math.min(Math.max(xs[i], 1), vw - 1), cy);
        if (h && (h === el || el.contains(h))) return true;
      }
      return false;
    }
    function collect(root) {
      var out = [], vw = innerWidth, vh = innerHeight;
      var all = root.querySelectorAll("*");
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        // ילדי SVG — רק כשהם מוגדרים לחיצים בעצמם (tabindex, כמו סמלי החגים בגלגל השנה)
        if (el.namespaceURI === "http://www.w3.org/2000/svg" && el.tagName !== "svg" && !el.hasAttribute("tabindex")) continue;
        var r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom <= 2 || r.top >= vh - 2 || r.right <= 2 || r.left >= vw - 2) continue;
        var ok = el.matches(SEL) && !el.disabled;
        if (ok && el.getAttribute("tabindex") === "-1" && !el.__luxKn && !el.matches(NATIVE)) ok = false;
        if (!ok) {
          // לחיצים שנבנו ב-addEventListener מזוהים לפי סמן היד; ילד שיורש אותו מההורה הוא חלק מהכפתור
          if (getComputedStyle(el).cursor !== "pointer") continue;
          var p = el.parentElement;
          if (p && getComputedStyle(p).cursor === "pointer") continue;
        }
        if (el.closest("[inert], [aria-hidden='true'], .sr-only")) continue;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        if (!unhidden(el, r)) continue;
        out.push(el);
      }
      // כרטיס שיש בתוכו כפתורים — מנווטים לכפתורים עצמם, לא לכרטיס
      return out.filter(function (el) {
        for (var j = 0; j < out.length; j++) if (out[j] !== el && el.contains(out[j])) return false;
        return true;
      });
    }
    function gap(a1, a2, b1, b2) { return b2 < a1 ? a1 - b2 : b1 > a2 ? b1 - a2 : 0; }
    function pick(cur, cands, dir) {
      var a = cur.getBoundingClientRect(), acx = a.left + a.width / 2, acy = a.top + a.height / 2;
      var best = null, bs = Infinity;
      for (var i = 0; i < cands.length; i++) {
        var c = cands[i];
        if (c === cur || c.contains(cur) || cur.contains(c)) continue;
        var b = c.getBoundingClientRect(), bcx = b.left + b.width / 2, bcy = b.top + b.height / 2, main, cross, off;
        if (dir === "d") { if (bcy <= acy + 1 || b.bottom <= a.bottom + 1) continue; main = Math.max(0, b.top - a.bottom); cross = gap(a.left, a.right, b.left, b.right); off = Math.abs(bcx - acx); }
        else if (dir === "u") { if (bcy >= acy - 1 || b.top >= a.top - 1) continue; main = Math.max(0, a.top - b.bottom); cross = gap(a.left, a.right, b.left, b.right); off = Math.abs(bcx - acx); }
        else if (dir === "r") { if (bcx <= acx + 1 || b.right <= a.right + 1) continue; main = Math.max(0, b.left - a.right); cross = gap(a.top, a.bottom, b.top, b.bottom); off = Math.abs(bcy - acy); }
        else { if (bcx >= acx - 1 || b.left >= a.left - 1) continue; main = Math.max(0, a.left - b.right); cross = gap(a.top, a.bottom, b.top, b.bottom); off = Math.abs(bcy - acy); }
        // ימינה/שמאלה — רק באותה "שורה" (חפיפה אנכית, עם מרווח של חצי גובה); אחרת סוף השורה
        // היה קופץ לכפתור רחוק בסרגל העליון
        if ((dir === "l" || dir === "r") && cross > Math.max(a.height, b.height) * 0.5) continue;
        var s = main + cross * 2.5 + off * 0.2;
        if (s < bs) { bs = s; best = c; }
      }
      return best;
    }
    // סדר קריאה: מלמעלה למטה, ובאותה שורה — מימין לשמאל
    function firstOf(list) {
      var best = null, bt = 0, br = 0;
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (!best || r.top < bt - 8 || (Math.abs(r.top - bt) <= 8 && r.right > br)) { best = list[i]; bt = r.top; br = r.right; }
      }
      return best;
    }
    function focusEl(el, root) {
      if (!el.matches(SEL) || el.getAttribute("tabindex") === "-1") { if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1"); el.__luxKn = 1; }
      try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
      if (lastIn) lastIn.set(root, el);
    }
    function hScroller(el, stop) {
      for (var n = el.parentElement; n && n !== stop && n !== document.body; n = n.parentElement) {
        var cs = getComputedStyle(n);
        if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && n.scrollWidth > n.clientWidth + 2) return n;
      }
      return null;
    }
    function scrollStep(sc, dir, cur, root) {
      if (dir === "l" || dir === "r") {
        var hs = cur && hScroller(cur, root);
        if (!hs) return false;
        var bx = hs.scrollLeft;
        hs.scrollBy({ left: (dir === "l" ? -1 : 1) * hs.clientWidth * 0.6, behavior: "auto" });
        return Math.abs(hs.scrollLeft - bx) > 1;
      }
      if (!sc) return false;
      var doc = sc === document.scrollingElement || sc === de;
      var top = doc ? window.scrollY : sc.scrollTop;
      var max = (doc ? de.scrollHeight - innerHeight : sc.scrollHeight - sc.clientHeight);
      if ((dir === "d" && top >= max - 2) || (dir === "u" && top <= 1)) return false;
      var h = doc ? innerHeight : sc.clientHeight, dy = (dir === "d" ? 1 : -1) * Math.max(60, h * 0.6);
      (doc ? window : sc).scrollBy({ top: dy, behavior: reduce ? "auto" : "smooth" });
      return true;
    }
    // הכפתור התחתון ביותר בכרום (סרגל הכלים / הניווט התחתון), ובשורה — הימני
    function lowestOf(list) {
      var best = null, bb = 0, br = 0;
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (!best || r.bottom > bb + 8 || (Math.abs(r.bottom - bb) <= 8 && r.right > br)) { best = list[i]; bb = r.bottom; br = r.right; }
      }
      return best;
    }
    function move(dir) {
      var root = activeRoot();
      var sc = mainScroller(root);
      var cands = collect(root);
      var cur = document.activeElement;
      var back = root !== lastRoot;
      lastRoot = root;
      if (!cur || cur === document.body || cur === de || !root.contains(cur) || cands.indexOf(cur) < 0) {
        // חזרה לשכבה (אחרי סגירת חלון) — ממשיכים מהכפתור האחרון שנבחר בה
        var prev = back && lastIn && lastIn.get(root);
        if (prev && prev.isConnected && cands.indexOf(prev) >= 0) { focusEl(prev, root); return; }
        // הכפתור שפתח את החלון נשאר מאחוריו — משחררים אותו (אחרת OK היה לוחץ עליו שוב)
        if (cur && cur !== document.body && cur !== de) { try { cur.blur(); } catch (e) {} }
        cur = null;
      }
      var content = [], chrome = [];
      for (var i = 0; i < cands.length; i++) (isContent(cands[i], root, sc) ? content : chrome).push(cands[i]);
      var f;
      if (!cur) {
        // בלי בחירה: ימינה/שמאלה — לסרגל הכלים התחתון (בקורא: מהירות, גודל כתב...);
        // למעלה/למטה — הכפתור הראשון בתוכן, ואם אין — גלילה (קריאה), ורק בקצה — הכרום
        if (dir === "l" || dir === "r") f = lowestOf(chrome) || firstOf(content);
        else f = firstOf(content);
        if (f) { focusEl(f, root); return; }
        if (scrollStep(sc, dir, null, root)) return;
        f = firstOf(chrome);
        if (f) focusEl(f, root);
        return;
      }
      var inContent = content.indexOf(cur) >= 0;
      var next = pick(cur, inContent ? content : cands, dir);
      // מהכרום למעלה/למטה כשבכיוון יש רק עוד כרום (למשל מסרגל הכלים של קורא אל הכותרת) — חוזרים
      // לגלילת הטקסט במקום לקפוץ על פניו
      if (!inContent && next && content.indexOf(next) < 0 && (dir === "u" || dir === "d")) {
        try { cur.blur(); } catch (e) {}
        if (scrollStep(sc, dir, null, root)) return;
        try { cur.focus({ preventScroll: true }); } catch (e) {}
      }
      if (next) { focusEl(next, root); return; }
      if (scrollStep(sc, dir, cur, root)) return;
      if (inContent) { next = pick(cur, chrome, dir); if (next) focusEl(next, root); }
    }
    function activate(el, e) {
      var tag = el.tagName, type = (el.type || "").toLowerCase();
      if (tag === "TEXTAREA" || el.isContentEditable) return;
      if (tag === "INPUT" && !/^(checkbox|radio|button|submit|reset|range|color|file)$/.test(type)) return;
      if (tag === "SELECT") { e.preventDefault(); try { el.showPicker(); } catch (x) { el.click(); } return; }
      if (tag === "INPUT" && (type === "checkbox" || type === "radio")) { e.preventDefault(); el.click(); return; }
      if (tag === "BUTTON" || (tag === "A" && el.hasAttribute("href")) || tag === "SUMMARY" || tag === "INPUT") return;
      e.preventDefault();
      el.click();
    }
    window.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (fine && fine.matches) return;
      var t = document.activeElement;
      if (e.key === "Enter") {
        if (!de.classList.contains("lux-keynav") || !t || t === document.body || t === de) return;
        // כפתור שנשאר מאחורי חלון פתוח — לא לוחצים עליו (גם לא בלחיצה המקורית של הדפדפן)
        if (!activeRoot().contains(t)) { e.preventDefault(); try { t.blur(); } catch (x) {} return; }
        activate(t, e);
        return;
      }
      var dir = DIRS[e.key];
      if (!dir) return;
      if (t && t !== document.body) {
        var tag = t.tagName, type = (t.type || "").toLowerCase();
        var textual = tag === "TEXTAREA" || t.isContentEditable || (tag === "INPUT" && !/^(checkbox|radio|button|submit|reset|range|color|file)$/.test(type));
        // בשדה טקסט ימינה/שמאלה מזיזים את הסמן; בתיבת טקסט רב-שורתית גם למעלה/למטה, עד הקצה
        if (textual && (dir === "l" || dir === "r")) return;
        if (tag === "TEXTAREA" && ((dir === "u" && t.selectionStart > 0) || (dir === "d" && t.selectionEnd < t.value.length))) return;
        if (tag === "INPUT" && type === "range" && (dir === "l" || dir === "r")) return;
      }
      // חלון דבר התורה למועד מחליף פריטים בימינה/שמאלה בעצמו
      if ((dir === "l" || dir === "r") && document.getElementById("moad-torah-modal")) return;
      e.preventDefault();
      setMode(true);
      move(dir);
    });
  });

  // מסך הפתיחה (index.html) נעלם רק אחרי הדגל הזה — כשהדף מתחתיו כבר בנוי. lux.js הוא
  // הקוד האחרון שנטען; ה-350ms נותנים לכרטיסי הדשבורד לסיים את כניסתם (fadeSlideUp).
  setTimeout(function () { window.__appReady = true; }, 350);
})();
