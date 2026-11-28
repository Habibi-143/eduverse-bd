/* Admin → Homepage content. One card per settings key, each with Save and Cancel. */
import { CONTACT_PHONE, WHATSAPP, conf, httpUrl, videoInfo, orientationState } from "./content.js";

const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const text = (k, label, o = {}) => ({ k, label, type: "text", ...o });
const area = (k, label, o = {}) => ({ k, label, type: "area", ...o });
const bool = (k, label, o = {}) => ({ k, label, type: "bool", ...o });
const num = (k, label, min, max) => ({ k, label, type: "number", min, max });
const select = (k, label, options) => ({ k, label, type: "select", options });
const pair = (k, label, make = text) => [make(k + "_en", label + " (English)"), make(k + "_bn", label + " (বাংলা)")];

const DESTINATIONS = [["#orient", "Free orientation form"], ["#classes", "Class cards"], ["#why", "Why families choose us"], ["#approach", "Teaching approach"], ["#whyvideo", "Why Choose Us video"], ["share", "Share the website"], ["about.html", "About page"], ["custom", "Another web address…"]];
const COLORS = [["gold", "Gold"], ["red", "Red"], ["lavender", "Lavender"], ["teal", "Teal"]];

const CARDS = [
  { key: "orientation", title: "Orientation: ON / OFF and date", help: "Switching this OFF hides the popup and closes orientation registration. A date that has passed is never shown as upcoming.", fields: [
    bool("open", "Show Orientation (ON = registration open)"), bool("show_date", "Show the date and time on the website"),
    { k: "date", label: "Orientation date", type: "date" }, text("time", "Time (for example 10:30 AM)"), text("start", "Countdown target, optional (YYYY-MM-DD HH:MM)"),
    ...pair("desc", "Description", area), ...pair("expired", "Message after the date has passed"), ...pair("closed", "Message when OFF"), text("gift", "Welcome gift line (leave empty if none)"), ...pair("confirm", "Message after an orientation application is sent (includes the 12-hour promise)", area)] },
  { key: "popup", title: "Orientation popup", help: "Appears on the homepage after the delay. It never appears while orientation is OFF.", fields: [
    bool("enabled", "Show the popup"), { k: "image", label: "Banner image (optional)", type: "image" }, ...pair("title", "Title"), ...pair("text", "Supporting text", area), ...pair("cta", "Button label"),
    { k: "link", label: "Button goes to", type: "dest" }, num("delay", "Delay in seconds", 1, 30),
    select("frequency", "How often", [["session", "Once per visit"], ["daily", "Once per day"], ["always", "Every time the homepage opens"]])] },
  { key: "enrollment", title: "Enrollment payment (bKash, Nagad, Rocket)", help: "Switch a method ON only after you have confirmed that its number really receives money on that service. A submitted payment is only “Pending verification” until your team checks it. The free orientation never asks for payment.", fields: [
    bool("require_payment", "Class enrollment asks for payment (only when at least one method is ON)"), { k: "methods", label: "Methods and receiving numbers", type: "methods" },
    ...pair("instructions", "Payment instructions shown to students (optional)", area), ...pair("confirm", "Message after a class application is sent (includes the 12-hour promise)", area), bool("receipt_enabled", "Let students attach a screenshot or receipt (optional for them)")] },
  { key: "hero", title: "Hero (first screen)", fields: [...pair("eyebrow", "Small label above the headline"), ...pair("title1", "Headline, first line"), ...pair("title2", "Headline, second line"),
    text("tagline", "Tagline"), ...pair("text", "Supporting text", area), select("orbit", "Small planets and orbit line", [["normal", "Show"], ["off", "Hide"]])] },
  { key: "ticker", title: "Scrolling announcement", help: "Moves from right to left.", fields: [bool("on", "Show the announcement"), bool("paused", "Keep it still"), ...pair("", "Text", area).map((f, i) => ({ ...f, k: i ? "bn" : "en" })),
    num("speed", "Speed (pixels per second; lower is slower)", 15, 120), { k: "from", label: "Show from (optional)", type: "date" }, { k: "to", label: "Show until (optional)", type: "date" }] },
  { key: "badges", title: "Hero circle badges", help: "Up to four badges around the logo. They jump in order, two seconds apart. Reorder them to change their positions.", fields: [
    { k: "items", label: "Badges", type: "list", max: 4, noun: "badge", name: v => v.en, blank: { en: "New badge", bn: "", sub_en: "", sub_bn: "", color: "gold", link: "#orient", visible: true }, fields: [
      bool("visible", "Visible"), text("en", "Text (English)"), text("bn", "Text (বাংলা)"), text("sub_en", "Second line, optional (English)"), text("sub_bn", "Second line, optional (বাংলা)"), select("color", "Colour", COLORS), { k: "link", label: "Goes to", type: "dest" }] }] },
  { key: "class_categories", title: "Class cards and what each class offers", help: "Only what you enter here appears on a class page. Tick the courses that belong to a class (create courses under Learning → Courses and publish them), or type the subjects. Fees are not displayed on the website.", fields: [
    { k: "items", label: "Class cards", type: "list", max: 12, noun: "class card", name: v => v.en, blank: () => ({ key: "class-" + Date.now().toString(36), short: "", en: "New class", bn: "", classes: "", color: "gold", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" }), fields: [
      bool("visible", "Visible"), text("en", "Card label (English)"), text("bn", "Card label (বাংলা)"), text("short", "Big number on the tile (for example 9)"), select("color", "Colour", COLORS),
      text("classes", "Classes included, comma separated (Class 6, Class 7)"), area("about_en", "Short introduction (English)"), area("about_bn", "Short introduction (বাংলা)"),
      { k: "courses", label: "Courses shown for this class", type: "courses" }, area("subjects", "Extra subjects: one per line, “English | বাংলা”"), area("support", "Support, class format and services: one per line, “English | বাংলা”")] }] },
  { key: "why", title: "Why families choose Eduverse", help: "Use only points you can show to be true.", fields: [bool("visible", "Show this section"), ...pair("title", "Title"), ...pair("lead", "Introduction"),
    { k: "items", label: "Points", type: "list", max: 9, noun: "point", name: v => v.en, blank: { en: "", bn: "" }, fields: [text("en", "Point (English)"), text("bn", "Point (বাংলা)")] }] },
  { key: "why_video", title: "“Why Choose Us?” video", help: "YouTube, Vimeo, or an uploaded MP4 / WebM file. The section stays hidden until a valid video is saved.", fields: [bool("visible", "Show this section"), { k: "url", label: "Video link or upload", type: "video" }] },
  { key: "gallery", title: "Teaching approach photos", help: "One photo at a time, changing every 3 seconds. Use landscape photos. Only use photos you have permission to publish.", fields: [
    bool("visible", "Show the gallery"), bool("show_placeholder", "Show a message while there are no photos"), ...pair("placeholder", "Message"),
    { k: "items", label: "Photos", type: "list", max: 20, noun: "photo", name: v => v.caption_en || v.alt, blank: { url: "", alt: "", caption_en: "", caption_bn: "", visible: true }, fields: [
      bool("visible", "Visible"), { k: "url", label: "Photo", type: "image" }, text("alt", "Describe the photo (for screen readers)"), text("caption_en", "Caption (English)"), text("caption_bn", "Caption (বাংলা)")] }] },
  { key: "visibility", title: "Show or hide optional features", help: "All of these are OFF until you switch them on.", fields: [
    bool("testimonials", "“Voices from Students and Their Families” (only approved entries appear)"), bool("student_voices_nav", "Menu item “See what enrolled students say” (needs the section above and at least one approved entry)"),
    bool("facebook", "Facebook link"), bool("youtube", "YouTube link"), bool("about_map", "Public map and address (homepage and About page)"), bool("stats", "Number highlights saved earlier. Switch on only if every number is true")] },
  { key: "contact", title: "Contact, social links and public location", help: "The public WhatsApp and call buttons both use " + CONTACT_PHONE + ".", fields: [text("whatsapp", "WhatsApp number", { fixed: CONTACT_PHONE }), text("phone", "Call number", { fixed: CONTACT_PHONE }), text("facebook", "Facebook page link", { url: true }), text("youtube", "YouTube channel link", { url: true }),
    text("address_en", "Address (English)"), text("address_bn", "Address (বাংলা)"), text("landmarks_en", "Landmarks (English)"), text("landmarks_bn", "Landmarks (বাংলা)"), text("map_url", "Google Maps link", { url: true })] }
];

let dirty = new Set();
export const unsavedChanges = () => dirty.size > 0;
export const discardUnsaved = () => dirty.clear();
export const markDirty = k => dirty.add(k);
export const clearDirty = k => dirty.delete(k);
addEventListener("beforeunload", e => { if (dirty.size) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- uploads ---------- */
const RULES = {
  image: { types: /^image\/(jpeg|png|webp|avif|gif)$/, max: 12e6, hint: "JPG, PNG, WebP, AVIF or GIF, up to 12 MB" },
  video: { types: /^video\/(mp4|webm|quicktime)$/, max: 50 * 1048576, hint: "MP4, WebM or MOV, up to 50 MB" }
};
/* photos are resized to at most 1600px and saved as WebP so phones load them quickly */
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file), r = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, "image/webp", 0.84));
    return blob && blob.type === "image/webp" && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }) : file;
  } catch (e) { return file; }
}
function send(file, progress) {
  return new Promise((resolve, reject) => {
    const s = window.EV.sess(), name = "u-" + Date.now() + "-" + file.name.replace(/[^\w.]/g, "_").slice(-80);
    const x = new XMLHttpRequest();
    x.open("POST", window.EV.SB + "/storage/v1/object/site-media/" + name);
    x.setRequestHeader("apikey", window.EV.KEY); x.setRequestHeader("Authorization", "Bearer " + (s && s.access_token)); x.setRequestHeader("Content-Type", file.type);
    x.upload.onprogress = e => e.lengthComputable && progress(Math.round(e.loaded / e.total * 100));
    x.onload = () => x.status < 300 ? resolve(window.EV.SB + "/storage/v1/object/public/site-media/" + name) : reject(new Error(x.status === 401 ? "Your session expired. Sign in again." : "Upload failed: " + x.responseText.slice(0, 160)));
    x.onerror = () => reject(new Error("Upload failed. Check your internet connection."));
    x.send(file);
  });
}

/* ---------- form building ---------- */
const preview = (type, url) => !httpUrl(url) ? "<small>Nothing added yet.</small>" : type === "image" ? `<img class="hm-thumb" src="${E(url)}" alt="Preview">` : videoInfo(url) ? `<a href="${E(url)}" target="_blank" rel="noopener">Open the current video</a>` : "<small class='bad'>This link cannot be shown. Use YouTube, Vimeo, MP4 or WebM.</small>";

function control(f, v, courses, id) {
  const x = v?.[f.k];
  if (f.type === "bool") return `<label class="hm-check"><input type="checkbox" data-k="${f.k}" ${x ? "checked" : ""}> <span>${E(f.label)}</span></label>`;
  const lab = `<label for="${id}">${E(f.label)}</label>`;
  if (f.type === "area") return `<div class="hm-f wide">${lab}<textarea id="${id}" rows="3" data-k="${f.k}">${E(x)}</textarea></div>`;
  if (f.type === "select") return `<div class="hm-f">${lab}<select id="${id}" data-k="${f.k}">${f.options.map(o => `<option value="${o[0]}" ${o[0] === x ? "selected" : ""}>${E(o[1])}</option>`).join("")}</select></div>`;
  if (f.type === "dest") {
    const known = DESTINATIONS.some(o => o[0] === x && o[0] !== "custom");
    return `<div class="hm-f" data-dest="${f.k}">${lab}<select id="${id}">${DESTINATIONS.map(o => `<option value="${o[0]}" ${o[0] === (known ? x : "custom") ? "selected" : ""}>${E(o[1])}</option>`).join("")}</select><input aria-label="Web address" placeholder="https://…" value="${known ? "" : E(x)}" ${known ? "hidden" : ""}></div>`;
  }
  if (f.type === "methods") return `<div class="hm-f wide" data-methods="${f.k}"><label>${E(f.label)}</label>${["bKash", "Nagad", "Rocket"].map(m => { const r = (x || {})[m] || {}; return `<div class="hm-row hm-method" data-m="${m}"><label class="hm-check"><input type="checkbox" ${r.enabled ? "checked" : ""}> <span><b>${m}</b> ON</span></label><input aria-label="${m} receiving number" inputmode="tel" value="${E(r.number || "")}" placeholder="01XXXXXXXXX"></div>`; }).join("")}</div>`;
  if (f.type === "courses") return `<div class="hm-f wide" data-courses="${f.k}"><label>${E(f.label)}</label>${courses.length ? courses.map(c => `<label class="hm-check"><input type="checkbox" value="${E(c.slug)}" ${(x || []).includes(c.slug) ? "checked" : ""}> <span>${E(c.name_en)} <small>(${E(c.class_group || "no class group")}${c.published ? "" : " · NOT published, will not show"})</small></span></label>`).join("") : "<small>No courses yet.</small>"}</div>`;
  if (f.type === "image" || f.type === "video") return `<div class="hm-f wide hm-media" data-media="${f.type}">${lab}<input id="${id}" data-k="${f.k}" value="${E(x)}" placeholder="https://…"><div class="hm-row"><label class="hm-file">${x ? "Replace file" : "Upload file"}<input type="file" accept="${f.type === "image" ? "image/jpeg,image/png,image/webp,image/avif,image/gif" : "video/mp4,video/webm,video/quicktime"}"></label><button type="button" data-clear>Remove</button><small>${RULES[f.type].hint}</small></div><progress max="100" value="0" hidden></progress><div class="hm-prev">${preview(f.type, x)}</div></div>`;
  return `<div class="hm-f">${lab}<input id="${id}" data-k="${f.k}" type="${f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}" ${f.type === "number" ? `min="${f.min}" max="${f.max}"` : ""} ${f.fixed ? "readonly" : ""} value="${E(f.fixed ?? x)}"></div>`;
}

let uid = 0;
const fieldsHtml = (fields, v, courses) => fields.map(f => f.type === "list" ? listHtml(f, v?.[f.k] || [], courses) : control(f, v, courses, "hm" + (++uid))).join("");
const itemHtml = (f, item, courses, open) => `<details class="hm-item" ${open ? "open" : ""} data-raw="${E(JSON.stringify(item))}"><summary><span class="hm-name">${E(f.name(item) || "(no name)")}</span>${item.visible === false ? "<em>hidden</em>" : ""}</summary><div class="hm-grid">${fieldsHtml(f.fields, item, courses)}</div><p class="hm-row"><button type="button" data-move="-1">↑ Move up</button><button type="button" data-move="1">↓ Move down</button><button type="button" class="dl" data-remove>Remove ${E(f.noun)}</button></p></details>`;
const listHtml = (f, items, courses) => `<div class="hm-list wide" data-list="${f.k}"><b>${E(f.label)}</b><div class="hm-items">${items.map(i => itemHtml(f, i, courses)).join("")}</div><p><button type="button" data-add>+ Add ${E(f.noun)}</button></p></div>`;

/* read the form back; keys that have no control (such as a class card's key) are kept */
function read(box, fields, base) {
  const out = Object.assign({}, base);
  for (const f of fields) {
    if (f.type === "list") {
      const items = [...box.querySelector(`[data-list="${f.k}"] .hm-items`).children];
      out[f.k] = items.map(d => read(d.querySelector(".hm-grid"), f.fields, JSON.parse(d.dataset.raw)));
    } else if (f.type === "dest") {
      const d = box.querySelector(`[data-dest="${f.k}"]`), s = d.querySelector("select").value;
      out[f.k] = s === "custom" ? d.querySelector("input").value.trim() : s;
    } else if (f.type === "methods") {
      out[f.k] = Object.fromEntries([...box.querySelectorAll(`[data-methods="${f.k}"] [data-m]`)].map(r => [r.dataset.m, { enabled: r.querySelector("[type=checkbox]").checked, number: r.querySelector("input:not([type])").value.replace(/[\s-]/g, "") }]));
    } else if (f.type === "courses") {
      out[f.k] = [...box.querySelectorAll(`[data-courses="${f.k}"] input:checked`)].map(i => i.value);
    } else {
      const i = box.querySelector(`[data-k="${f.k}"]`);
      out[f.k] = f.type === "bool" ? i.checked : f.type === "number" ? Math.min(f.max, Math.max(f.min, +i.value || f.min)) : i.value.trim();
    }
  }
  return out;
}

const validLink = v => v === "share" || /^#[\w-]+$/.test(v) || /^about\.html(#[\w-]+)?$/.test(v) || !!httpUrl(v);
function problems(key, v) {
  const out = [], dest = (x, where) => { if (!validLink(x)) out.push(where + ": the destination must be a page choice or a full https:// address."); };
  if (key === "popup") { dest(v.link, "Popup button"); if (v.image && !httpUrl(v.image)) out.push("The banner image link is not a web address."); if (!v.cta_en && !v.cta_bn) out.push("The popup button needs a label."); }
  if (key === "badges") v.items.forEach((b, i) => { if (!b.en && !b.bn) out.push(`Badge ${i + 1} needs text.`); dest(b.link, `Badge ${i + 1}`); });
  if (key === "why_video" && v.url && !videoInfo(v.url)) out.push("Use a YouTube or Vimeo link, or an https link to an MP4 / WebM file.");
  if (key === "gallery") v.items.forEach((p, i) => { if (!httpUrl(p.url)) out.push(`Photo ${i + 1} has no picture.`); });
  if (key === "class_categories") v.items.forEach((c, i) => { if (!c.en && !c.bn) out.push(`Class card ${i + 1} needs a label.`); });
  if (key === "orientation" && v.show_date && !v.date) out.push("Choose a date, or switch off “Show the date”.");
  if (key === "orientation" && v.start && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v.start)) out.push("Write the countdown target as YYYY-MM-DD HH:MM.");
  if (key === "enrollment") Object.entries(v.methods || {}).forEach(([m, r]) => { if (r.enabled && !/^01[3-9]\d{8}$/.test(r.number)) out.push(`${m}: enter the 11-digit receiving number before switching it ON.`); });
  if (key === "contact") {
    v.whatsapp = WHATSAPP;
    v.phone = CONTACT_PHONE;
    for (const k of ["facebook", "youtube", "map_url"]) if (v[k] && !httpUrl(v[k])) out.push(k.replace("_", " ") + ": paste the full address starting with https://");
  }
  return out;
}

export async function renderHomeAdmin(root, api, only) {
  const cardsShown = only ? CARDS.filter(c => only.includes(c.key)) : CARDS;
  const [rows, courses] = await Promise.all([api("settings?select=*"), api("courses?select=slug,name_en,class_group,published&order=sort")]);
  if (!root.isConnected) return;
  const saved = Object.fromEntries(rows.map(r => [r.key, r.value || {}]));
  const value = key => {
    const v = conf(saved, key);
    /* carry over the video that was saved under the old setting */
    if (key === "why_video" && !saved.why_video) v.url = saved.media?.video_url || "";
    return v;
  };
  const state = o => { const s = orientationState(o); return !s.on ? ["OFF", "bad"] : s.expired ? ["ON · the date has passed", "bad"] : ["ON", "ok"]; };
  root.innerHTML = `<p><a class="btn-l" href="/index.html" target="_blank" rel="noopener">Open the website</a> <small>Open a card, change it, press Save. Reload the website to see the result.</small></p>` +
    cardsShown.map((c, i) => `<details class="card hm-card" data-card="${c.key}" ${i === 0 ? "open" : ""}><summary><b>${E(c.title)}</b><span class="hm-flag"></span></summary><div class="hm-body"></div></details>`).join("");
  const paint = card => {
    const def = CARDS.find(c => c.key === card.dataset.card), v = value(def.key);
    card.querySelector(".hm-body").innerHTML = `${def.help ? `<p class="hm-help">${E(def.help)}</p>` : ""}<form novalidate><div class="hm-grid">${fieldsHtml(def.fields, v, courses)}</div><p class="hm-row hm-save"><button type="submit" class="p">Save</button><button type="button" data-cancel>Cancel changes</button><span class="hm-msg" role="status" aria-live="polite"></span></p></form>`;
    if (def.key === "orientation") { const [t, cls] = state(v), f = card.querySelector(".hm-flag"); f.textContent = t; f.className = "hm-flag " + cls; }
    dirty.delete(def.key); card.classList.remove("dirty");
  };
  const cards = [...root.querySelectorAll(".hm-card")];
  cards.forEach(card => {
    paint(card);
    const def = CARDS.find(c => c.key === card.dataset.card);
    const mark = () => { dirty.add(def.key); card.classList.add("dirty"); const m = card.querySelector(".hm-msg"); m.className = "hm-msg"; m.textContent = "Unsaved changes"; };
    card.addEventListener("input", e => {
      if (e.target.type === "file") return;
      const media = e.target.closest(".hm-media");
      if (media) media.querySelector(".hm-prev").innerHTML = preview(media.dataset.media, e.target.value.trim());
      mark();
    });
    card.addEventListener("change", async e => {
      const d = e.target.closest("[data-dest]");
      if (d && e.target.tagName === "SELECT") d.querySelector("input").hidden = e.target.value !== "custom";
      if (e.target.type !== "file") { mark(); return; }
      const media = e.target.closest(".hm-media"), kind = media.dataset.media, file = e.target.files[0], out = media.querySelector(".hm-prev"), bar = media.querySelector("progress");
      if (!file) return;
      if (!RULES[kind].types.test(file.type) || file.size > RULES[kind].max) { out.innerHTML = `<span class="bad">This file cannot be used. ${RULES[kind].hint}.</span>`; e.target.value = ""; return; }
      const button = card.querySelector("[type=submit]");
      try {
        button.disabled = true; bar.hidden = false; bar.value = 0; out.textContent = "Preparing…";
        const ready = kind === "image" ? await shrink(file) : file;
        const url = await send(ready, p => { bar.value = p; out.textContent = "Uploading " + p + "%"; });
        media.querySelector("[data-k]").value = url;
        out.innerHTML = preview(kind, url); mark();
        card.querySelector(".hm-msg").textContent = "Uploaded. Press Save to publish it.";
      } catch (err) { out.innerHTML = `<span class="bad">${E(err.message)}</span>`; }
      finally { bar.hidden = true; button.disabled = false; e.target.value = ""; }
    });
    card.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-cancel")) paint(card);
      else if (b.hasAttribute("data-clear")) { const media = b.closest(".hm-media"); media.querySelector("[data-k]").value = ""; media.querySelector(".hm-prev").innerHTML = preview(media.dataset.media, ""); mark(); }
      else if (b.hasAttribute("data-add")) {
        const list = b.closest("[data-list]"), f = def.fields.find(x => x.k === list.dataset.list), items = list.querySelector(".hm-items");
        if (items.children.length >= f.max) { alert(`You can add up to ${f.max}.`); return; }
        items.insertAdjacentHTML("beforeend", itemHtml(f, typeof f.blank === "function" ? f.blank() : { ...f.blank }, courses, true)); mark();
      } else if (b.hasAttribute("data-remove")) {
        if (confirm("Remove this item? It is only removed after you press Save.")) { b.closest(".hm-item").remove(); mark(); }
      } else if (b.dataset.move) {
        const item = b.closest(".hm-item"), other = b.dataset.move === "-1" ? item.previousElementSibling : item.nextElementSibling;
        if (other) { b.dataset.move === "-1" ? other.before(item) : other.after(item); mark(); }
      }
    });
    card.addEventListener("submit", async e => {
      e.preventDefault();
      const form = e.target, msg = form.querySelector(".hm-msg"), button = form.querySelector("[type=submit]");
      const next = read(form, def.fields, Object.assign({}, saved[def.key] || {}));
      const bad = problems(def.key, next);
      if (bad.length) { msg.className = "hm-msg bad"; msg.textContent = bad.join(" "); return; }
      button.disabled = true; msg.className = "hm-msg"; msg.textContent = "Saving…";
      try {
        await api("settings?on_conflict=key", { m: "POST", pr: "resolution=merge-duplicates,return=minimal", b: [{ key: def.key, value: next, updated_at: new Date().toISOString() }] });
        /* read it back: only claim success if the database really holds the new value */
        const back = await api("settings?key=eq." + def.key + "&select=value");
        if (!back?.[0] || Object.keys(next).some(k => JSON.stringify(sortKeys(back[0].value[k])) !== JSON.stringify(sortKeys(next[k])))) throw new Error("The database did not keep the change. Check that you are signed in as admin.");
        saved[def.key] = back[0].value; paint(card);
        const m = card.querySelector(".hm-msg"); m.className = "hm-msg ok"; m.textContent = "Saved ✓";
      } catch (err) { button.disabled = false; msg.className = "hm-msg bad"; msg.textContent = "Not saved: " + String(err.message).slice(0, 200); }
    });
  });
}
/* the database may return object keys in another order */
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
