/* Eduverse Excellence · homepage blocks: badges, class cards, trust section, gallery, popup. */
import { bilingualLines, formatDate, httpUrl, orientationState, safeDestination, videoInfo } from "./content.js";

const { $, $$, E, emb } = window.EV;
const L = (en, bn) => `<span class="e">${en}</span><span class="b">${bn}</span>`;
/* text that comes from Admin: escaped, and marked so the visual text editor leaves it alone */
const LD = (en, bn) => `<span class="e" data-db>${E(en || bn)}</span><span class="b" data-db>${E(bn || en)}</span>`;
const heading = (eyebrow, title, lead) => `<div class="sh rv"><span class="eb">${eyebrow}</span><br><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ""}</div>`;
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- hero badges ---------- */
export function badgesHtml(cfg, sectionIds) {
  const COLORS = { gold: "bd0", red: "bd1", lavender: "bd2", teal: "bd3" };
  return (cfg.items || []).filter(b => b.visible !== false && (b.en || b.bn)).slice(0, 4).map(b => {
    const to = safeDestination(b.link, sectionIds);
    const inner = `<span>${LD(b.en, b.bn)}</span>${b.sub_en || b.sub_bn ? `<span class="bsub">${LD(b.sub_en, b.sub_bn)}</span>` : ""}`;
    const cls = `bd ${COLORS[b.color] || "bd0"}`;
    return to === "share"
      ? `<button type="button" class="${cls}" data-share>${inner}</button>`
      : `<a class="${cls}" href="${E(to)}"${/^https?:/.test(to) ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
  }).join("");
}

/* ---------- class categories: the public site never lists a full course catalogue ---------- */
const visibleCategories = cfg => (cfg.items || []).filter(c => c.visible !== false && /^[\w-]+$/.test(c.key || "") && (c.en || c.bn));

export function classesHtml(cfg) {
  const cats = visibleCategories(cfg);
  if (!cats.length) return "";
  return `<section id="classes" class="sec"><div class="w">${heading(L("Classes", "শ্রেণি"), L("Choose your class", "তোমার শ্রেণি বেছে নাও"), L("Tap a class to see what we offer for it.", "কোন শ্রেণির জন্য কী আছে দেখতে ট্যাপ করো।"))}
<div class="cats">${cats.map(c => `<a class="cat cat-${E(c.color || "gold")}" href="#class-${c.key}" data-cat="${c.key}" aria-controls="classpanel"><span class="cat-n" aria-hidden="true">${E(c.short || "")}</span><span class="cat-t">${LD(c.en, c.bn)}</span><span class="cat-go" aria-hidden="true">→</span></a>`).join("")}</div>
<div id="classpanel" class="cpanel" tabindex="-1" aria-live="polite" hidden></div></div></section>`;
}

export function categoryDetailHtml(c, courses) {
  const picked = (c.courses || []).map(slug => courses.find(k => k.slug === slug)).filter(Boolean);
  const extra = bilingualLines(c.subjects), support = bilingualLines(c.support);
  const empty = !picked.length && !extra.length;
  return `<div class="cp-head"><h3>${LD(c.en, c.bn)}</h3><button type="button" class="ib" data-cat-close aria-label="Close · বন্ধ করুন">✕</button></div>
${c.about_en || c.about_bn ? `<p class="lead">${LD(c.about_en, c.about_bn)}</p>` : ""}
<div class="cp-grid">${picked.map(k => `<div class="cp-box"><b>${LD(k.name_en, k.name_bn)}</b>${(k.subjects || []).length ? `<div class="ch">${k.subjects.map(s => `<span>${E(s)}</span>`).join("")}</div>` : ""}</div>`).join("")}
${extra.length ? `<div class="cp-box"><b>${L("Subjects", "বিষয়সমূহ")}</b><div class="ch">${extra.map(s => `<span>${LD(s.en, s.bn)}</span>`).join("")}</div></div>` : ""}
${support.length ? `<div class="cp-box"><b>${L("What is included", "যা যা থাকছে")}</b><ul class="ticks">${support.map(s => `<li>${LD(s.en, s.bn)}</li>`).join("")}</ul></div>` : ""}</div>
${empty ? `<p class="cp-empty">${L("Subjects and class details for this class will be shared by our team.", "এই শ্রেণির বিষয় ও ক্লাসের বিস্তারিত আমাদের টিম জানাবে।")}</p>` : ""}
<p class="cp-act"><button type="button" class="btn g" data-enroll="${c.key}">${L("Enroll Now", "এনরোল করুন")}</button></p>`;
}

export function wireClasses(cfg, courses, onEnroll) {
  const panel = $("#classpanel");
  if (!panel) return;
  const cats = visibleCategories(cfg);
  const show = () => {
    const key = location.hash.startsWith("#class-") ? location.hash.slice(7) : "";
    const c = cats.find(x => x.key === key);
    $$("[data-cat]").forEach(a => { const on = !!c && a.dataset.cat === c.key; a.classList.toggle("on", on); a.setAttribute("aria-expanded", String(on)); });
    panel.hidden = !c;
    if (!c) return;
    panel.innerHTML = categoryDetailHtml(c, courses);
    setTimeout(() => { panel.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "nearest" }); panel.focus({ preventScroll: true }); }, 60);
  };
  panel.addEventListener("click", e => {
    if (e.target.closest("[data-cat-close]")) {
      const key = location.hash.slice(7).replace(/[^w-]/g, "");
      history.replaceState(null, "", location.pathname + location.search);
      show();
      const card = $(`[data-cat="${key}"]`); card && card.focus();
    }
    const en = e.target.closest("[data-enroll]");
    if (en) onEnroll(cats.find(x => x.key === en.dataset.enroll));
  });
  $$("[data-cat]").forEach(a => a.addEventListener("click", () => { if (location.hash === "#class-" + a.dataset.cat) show(); }));
  addEventListener("hashchange", show);
  show();
}

/* ---------- trust section and video ---------- */
export function whyHtml(cfg, icon) {
  const items = (cfg.items || []).filter(x => x.en || x.bn);
  if (cfg.visible === false || !items.length) return "";
  const icons = ["book", "chat", "users", "test", "note", "star"];
  return `<section id="why" class="sec alt"><div class="w">${heading(L("Why Eduverse", "কেন এডুভার্স"), LD(cfg.title_en, cfg.title_bn), cfg.lead_en || cfg.lead_bn ? LD(cfg.lead_en, cfg.lead_bn) : "")}
<div class="why-grid">${items.map((x, i) => `<div class="cd why-i rv" style="--i:${i % 3}"><div class="ico${i % 2 ? " gd" : ""}">${icon(icons[i % icons.length])}</div><p>${LD(x.en, x.bn)}</p></div>`).join("")}</div></div></section>`;
}

export function whyVideoHtml(cfg, editing) {
  if (cfg.visible === false) return "";
  const ok = videoInfo(cfg.url);
  if (!ok && !editing) return "";
  return `<section id="whyvideo" class="sec"><div class="w narrow">${heading(L("Watch", "দেখুন"), L("Why Choose Us?", "কেন আমাদের বেছে নেবেন?"), "")}
<div class="rv" data-edit="vid" data-vid="why_video.url">${ok ? emb(cfg.url) : `<div class="ph">${L("Add a video in Admin → Homepage", "অ্যাডমিন → হোমপেজ থেকে ভিডিও দিন")}</div>`}</div></div></section>`;
}

/* ---------- teaching approach: photo gallery ---------- */
const slides = cfg => cfg.visible === false ? [] : (cfg.items || []).filter(x => x.visible !== false && httpUrl(x.url));

export function galleryHtml(cfg) {
  const list = slides(cfg);
  if (!list.length) return cfg.visible !== false && cfg.show_placeholder ? `<div class="ph rv">${LD(cfg.placeholder_en, cfg.placeholder_bn)}</div>` : "";
  const many = list.length > 1;
  return `<div class="gal rv" id="gal" role="group" aria-roledescription="carousel" aria-label="Teaching photos · শিক্ষণের ছবি">
<div class="gal-view" tabindex="0"><div class="gal-track">${list.map((x, i) => `<figure class="gal-slide" aria-label="${i + 1} / ${list.length}"><img src="${E(x.url)}" alt="${E(x.alt || x.caption_en || "Eduverse Excellence classroom")}" width="1600" height="900" loading="lazy" draggable="false">${x.caption_en || x.caption_bn ? `<figcaption>${LD(x.caption_en, x.caption_bn)}</figcaption>` : ""}</figure>`).join("")}</div></div>
${many ? `<div class="gal-ctl"><button type="button" class="ib" data-g="-1" aria-label="Previous photo · আগের ছবি">‹</button><div class="gal-dots">${list.map((_, i) => `<button type="button" data-gi="${i}" aria-label="Photo ${i + 1}"></button>`).join("")}</div><button type="button" class="ib" data-g="1" aria-label="Next photo · পরের ছবি">›</button><button type="button" class="ib" data-gp aria-pressed="false" aria-label="Pause slideshow · থামান">❚❚</button></div>` : ""}</div>`;
}

export function wireGallery(interval = 3000) {
  const g = $("#gal");
  if (!g) return;
  const view = $(".gal-view", g), track = $(".gal-track", g), all = $$(".gal-slide", g), n = all.length;
  let i = 0, timer = null, userPaused = reduced(), hover = false, focus = false, visible = true, drag = null;
  const paint = () => {
    track.style.transform = `translateX(${-i * 100}%)`;
    all.forEach((s, j) => { s.inert = j !== i; });
    $$("[data-gi]", g).forEach((d, j) => d.setAttribute("aria-current", String(j === i)));
  };
  const schedule = () => {
    clearTimeout(timer);
    if (n < 2 || userPaused || hover || focus || drag || !visible || document.hidden) return;
    timer = setTimeout(() => { go(i + 1); }, interval);
  };
  const go = to => { i = (to + n) % n; paint(); schedule(); };
  const pauseBtn = $("[data-gp]", g);
  const paintPause = () => { if (pauseBtn) { pauseBtn.textContent = userPaused ? "▶" : "❚❚"; pauseBtn.setAttribute("aria-pressed", String(userPaused)); pauseBtn.setAttribute("aria-label", userPaused ? "Play slideshow · চালান" : "Pause slideshow · থামান"); } };
  g.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.g) go(i + +b.dataset.g);
    else if (b.dataset.gi !== undefined) go(+b.dataset.gi);
    else if (b.hasAttribute("data-gp")) { userPaused = !userPaused; paintPause(); schedule(); }
  });
  view.addEventListener("keydown", e => { if (e.key === "ArrowLeft") go(i - 1); if (e.key === "ArrowRight") go(i + 1); });
  g.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hover = true; schedule(); } });
  g.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hover = false; schedule(); } });
  /* pause only for keyboard focus, so a tap on an arrow does not stop the slideshow forever */
  g.addEventListener("focusin", e => { focus = e.target.matches(":focus-visible"); schedule(); });
  g.addEventListener("focusout", () => { focus = false; schedule(); });
  view.addEventListener("pointerdown", e => {
    if (n < 2 || e.button > 0) return;
    drag = { x: e.clientX, dx: 0, w: view.clientWidth };
    view.setPointerCapture(e.pointerId);
    track.classList.add("dragging");
    schedule();
  });
  view.addEventListener("pointermove", e => { if (drag) { drag.dx = e.clientX - drag.x; track.style.transform = `translateX(calc(${-i * 100}% + ${drag.dx}px))`; } });
  const end = () => {
    if (!drag) return;
    const { dx, w } = drag; drag = null;
    track.classList.remove("dragging");
    go(Math.abs(dx) > Math.min(70, w * 0.18) ? i + (dx < 0 ? 1 : -1) : i);
  };
  view.addEventListener("pointerup", end);
  view.addEventListener("pointercancel", end);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; schedule(); }, { threshold: 0.3 }).observe(g);
  document.addEventListener("visibilitychange", schedule);
  paint(); paintPause(); schedule();
}

/* ---------- testimonials (off until Admin switches them on; only approved entries are returned) ---------- */
export function voicesHtml(visibility, rows) {
  if (!visibility.testimonials || !rows.length) return "";
  return `<section id="testimonials" class="sec"><div class="w">${heading(L("Voices", "মতামত"), L("Voices from Students and Their Families", "শিক্ষার্থী ও পরিবারের কথা"), "")}
<div class="grid">${rows.map(t => `<div class="cd qt rv"><p class="q">${LD(t.quote_en, t.quote_bn)}</p><div class="who">${httpUrl(t.photo_url) ? `<img class="ph2" src="${E(t.photo_url)}" alt="" loading="lazy">` : `<div class="ico">${E((t.name || "?")[0])}</div>`}<div><b>${E(t.name)}</b><small>${LD(t.role_en, t.role_bn)}</small></div></div></div>`).join("")}</div></div></section>`;
}

/* ---------- orientation wording ---------- */
export function orientationLine(o, lang) {
  const s = orientationState(o);
  if (!s.upcoming) return "";
  return [formatDate(o.date, lang), o.time].filter(Boolean).join(" · ");
}
export function orientationStatusHtml(o) {
  const s = orientationState(o);
  if (!s.on) return `<p>${LD(o.closed_en, o.closed_bn)}</p>`;
  if (s.upcoming) return `<p><b>${L("Next orientation", "পরবর্তী ওরিয়েন্টেশন")}:</b> <span class="e" data-db>${E(orientationLine(o, "en"))}</span><span class="b" data-db>${E(orientationLine(o, "bn"))}</span></p>`;
  if (s.expired) return `<p>${LD(o.expired_en, o.expired_bn)}</p>`;
  return `<p>${L("Our team will confirm the date, time and place with you.", "তারিখ, সময় ও স্থান আমাদের টিম আপনাকে জানাবে।")}</p>`;
}

/* ---------- first-visit orientation popup ---------- */
export function setupPopup(cfg, orient, sectionIds) {
  if (cfg.enabled === false || !orientationState(orient).on) return;
  const KEY = "ev-popup";
  const store = cfg.frequency === "daily" ? "localStorage" : "sessionStorage";
  const stamp = () => cfg.frequency === "daily" ? new Date().toDateString() : "1";
  if (cfg.frequency !== "always") { try { if (window[store].getItem(KEY) === stamp()) return; } catch (e) { } }
  const delay = Math.min(30, Math.max(1, +cfg.delay || 3)) * 1000;
  let tries = 0;
  const open = () => {
    /* never interrupt: the menu is open, the visitor is typing, or already at the form */
    const typing = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (location.hash === "#orient" || location.hash.startsWith("#class-")) return;
    if (typing || document.querySelector("dialog[open]") || document.body.classList.contains("nav-open") || document.getElementById("intro")) {
      if (++tries < 20) setTimeout(open, 1500);
      return;
    }
    let to = safeDestination(cfg.link, sectionIds);
    const d = document.createElement("dialog");
    d.className = "pop";
    d.setAttribute("aria-labelledby", "pop-title");
    const body = `<span>${LD(cfg.cta_en, cfg.cta_bn)}</span>`;
    d.innerHTML = `<button type="button" class="pop-x" aria-label="Close · বন্ধ করুন">✕</button>
${httpUrl(cfg.image) ? `<img class="pop-img" src="${E(cfg.image)}" alt="${E(cfg.title_en)}">` : `<div class="pop-banner" aria-hidden="true"><img src="/logo/header-logo.webp?v=3" alt="" width="240" height="80"></div>`}
<div class="pop-body"><h2 id="pop-title">${LD(cfg.title_en, cfg.title_bn)}</h2><p>${LD(cfg.text_en, cfg.text_bn)}</p>
${to === "share" ? `<button type="button" class="btn g" data-share>${body}</button>` : `<a class="btn g" data-pop-go href="${E(to)}"${/^https?:/.test(to) ? ' target="_blank" rel="noopener"' : ""}>${body}</a>`}</div>`;
    document.body.append(d);
    const close = () => { d.close(); d.remove(); };
    d.addEventListener("cancel", e => { e.preventDefault(); close(); });
    d.addEventListener("click", e => {
      if (e.target === d || e.target.closest(".pop-x,[data-pop-go]")) {
        if (e.target.closest("[data-pop-go]")) setTimeout(close, 0); else close();
      }
    });
    d.showModal();
    try { window[store].setItem(KEY, stamp()); } catch (e) { }
  };
  setTimeout(open, delay);
}
