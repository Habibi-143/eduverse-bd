/* Admin → Overview, Applications, Payment verification, Orientation, and secure CSV export.
   Every rule that matters (who may read, when approval is allowed, the history log)
   is enforced by the database. This file only presents it. */
import { conf, httpUrl, orientationState } from "./content.js";
import { renderHomeAdmin, markDirty, clearDirty } from "./admin-home.js";

const E = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const when = d => d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const STATUS = { submitted: ["⏳", "Submitted"], payment_pending: ["💳", "Payment pending"], under_review: ["🔎", "Under review"], needs_info: ["✏️", "Needs more information"], approved: ["✓", "Approved"], rejected: ["✕", "Rejected"] };
const PAY = { pending: ["⏳", "Pending verification"], verified: ["✓", "Verified"], rejected: ["✕", "Rejected"] };
/* status is always shown with a symbol and words, never colour alone */
const chip = (map, s) => `<span class="ax-chip ax-${E(s)}"><span aria-hidden="true">${(map[s] || ["•"])[0]}</span> ${E((map[s] || ["", s])[1])}</span>`;
const kindName = a => a.kind === "orientation" ? "Free orientation" : "Class enrollment";
const PAGE = 20;
const options = (list, value) => list.map(([v, l]) => `<option value="${E(v)}" ${v === value ? "selected" : ""}>${E(l)}</option>`).join("");

/* the database returns at most 1000 rows per request: read page by page so nothing is silently left out */
async function all(api, path) {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const rows = await api(path + (path.includes("?") ? "&" : "?") + "limit=1000&offset=" + offset) || [];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
const load = async api => {
  const [apps, pays, profiles] = await Promise.all([
    all(api, "enrollment_applications?select=*&order=created_at.desc"),
    all(api, "enrollment_payments?select=*&order=created_at.desc"),
    all(api, "profiles?select=id,username,full_name,student_code&order=username")]);
  return { apps, pays, prof: Object.fromEntries(profiles.map(p => [p.id, p])) };
};
const payFor = (d, appId) => d.pays.filter(p => p.application_id === appId);

/* ---------- CSV export: logged first, safe to open in a spreadsheet ---------- */
const PHONE_COLS = new Set(["student_phone", "guardian_phone", "payment_sender_number"]);
export function csvCell(value, column) {
  let s = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                 // stops a typed value from running as a formula
  else if (PHONE_COLS.has(column) && s) s = "\t" + s;      // keeps the leading zero in Excel
  return '"' + s.replace(/"/g, '""') + '"';
}
export const toCsv = (columns, rows) => "﻿" + [columns.join(","), ...rows.map(r => columns.map(c => csvCell(r[c], c)).join(","))].join("\r\n");
export async function exportCsv(api, { name, what, filters, columns, rows }) {
  /* if the export cannot be recorded, nothing is downloaded */
  await api("rpc/log_export", { m: "POST", b: { p_what: what, p_filters: filters, p_rows: rows.length } });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const COLUMNS = ["application_number", "submitted_at", "type", "status", "student_id", "student_name", "student_phone", "guardian_name", "guardian_phone", "email", "school", "class", "class_category", "course_or_subjects_asked", "area", "heard_from", "heard_other", "assigned_class", "assigned_course", "assigned_subjects", "shift", "payment_status", "payment_method", "payment_sender_number", "payment_transaction_id", "payment_amount"];
const record = (d, a) => {
  const p = payFor(d, a.id)[0] || {};
  return { application_number: a.application_number, submitted_at: a.created_at, type: kindName(a), status: (STATUS[a.status] || ["", a.status])[1], student_id: d.prof[a.user_id]?.student_code || "",
    student_name: a.student_name, student_phone: a.student_phone, guardian_name: a.guardian_name, guardian_phone: a.guardian_phone, email: a.email, school: a.school, class: a.class_label, class_category: a.category_key || "",
    course_or_subjects_asked: a.offering || "", area: a.area, heard_from: a.heard_from, heard_other: a.heard_other || "", assigned_class: a.assigned_class || "", assigned_course: a.assigned_course_slug || "", assigned_subjects: a.assigned_subjects || [], shift: a.shift || "",
    payment_status: p.status || (a.payment_required ? "not sent" : "not required"), payment_method: p.method || "", payment_sender_number: p.sender_number || "", payment_transaction_id: p.transaction_id || "", payment_amount: p.amount ?? "" };
};

/* ---------- overview ---------- */
export async function renderOverview(root, api, go) {
  const count = async path => (await api(path) || []).length;
  const [d, settingRows, centre, pw, bills, appts, help, addons, reviews] = await Promise.all([
    load(api), api("settings?select=*"), api("centre_info?select=*"),
    count("password_requests?select=id&status=eq.pending"), count("bill_payments?select=id&status=eq.under_review"),
    count("support_requests?select=id&status=eq.received"), count("student_problems?select=id&status=eq.received"),
    count("addon_requests?select=id&status=eq.requested"), count("testimonials?select=id&published=eq.false")]);
  const s = Object.fromEntries(settingRows.map(r => [r.key, r.value || {}]));
  const waiting = d.apps.filter(a => ["submitted", "under_review"].includes(a.status));
  /* the 12-hour promise counts from when it was sent; "under review" means the team has picked it up */
  const late = waiting.filter(a => a.status === "submitted" && Date.now() - new Date(a.created_at) > 12 * 36e5).length;
  const toVerify = d.pays.filter(p => p.status === "pending").length;
  const enrolled = d.apps.filter(a => a.kind === "class" && a.status === "approved").sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 5);
  const o = conf(s, "orientation"), os = orientationState(o), enr = conf(s, "enrollment"), cats = conf(s, "class_categories"), gal = conf(s, "gallery"), vis = conf(s, "visibility");
  const venue = k => { const v = (centre.find(x => x.key === k) || {}).value || {}; return v.location_en || v.location_bn || v.map_url; };
  const todo = [];
  if (os.expired) todo.push(["orientation", "The orientation date has passed. Set the next date or hide the date."]);
  else if (os.on && !o.show_date) todo.push(["orientation", "Orientation is ON but no date is shown on the website."]);
  if (!venue("orientation_venue")) todo.push(["orientation", "No orientation venue yet. Applicants are told the team will share it."]);
  if (!venue("centre_location")) todo.push(["orientation", "No centre location or map yet for enrolled students."]);
  if (!Object.values(enr.methods || {}).some(m => m.enabled)) todo.push(["home", "All payment methods are OFF. Class applications do not ask for payment."]);
  const bare = (cats.items || []).filter(c => c.visible !== false && !(c.courses || []).length && !c.subjects);
  if (bare.length) todo.push(["home", `${bare.length} class card(s) have no courses or subjects yet.`]);
  if (!(gal.items || []).length) todo.push(["home", "No teaching approach photos yet. The gallery is hidden."]);
  if (reviews && vis.testimonials) todo.push(["tm", `${reviews} testimonial(s) waiting for approval.`]);
  const stat = (n, label, to, hot) => `<button type="button" class="card ax-stat ${n && hot ? "hot" : ""}" data-go="${to}"><b>${n}</b><span>${E(label)}</span></button>`;
  root.innerHTML = `<div class="st">${stat(waiting.length, "Applications waiting for review", "apps:waiting", 1)}${stat(toVerify, "Payments to verify", "payq", 1)}${stat(late, "Waiting more than 12 hours", "apps:waiting", 1)}${stat(d.apps.filter(a => a.status === "payment_pending").length, "Payment not yet sent", "apps:payment_pending")}</div>
<h3 class="ax-h">Other requests</h3><div class="st">${stat(pw, "Password requests", "pw", 1)}${stat(bills, "Monthly bill payments", "pay", 1)}${stat(appts, "Appointments", "ap")}${stat(help, "Help requests", "pb")}${stat(addons, "Add-on requests", "adr")}</div>
<div class="ax-two"><div class="card"><h3>Recently enrolled</h3>${enrolled.length ? enrolled.map(a => `<p class="ax-line"><button type="button" class="ax-link" data-go="app:${a.id}">${E(a.student_name)}</button> <small>${E(d.prof[a.user_id]?.student_code || "")} · ${E(a.assigned_class)} · ${E(a.shift)}</small></p>`).join("") : "<small>No one has been enrolled yet.</small>"}</div>
<div class="card"><h3>Needs your attention</h3>${todo.length ? todo.map(t => `<p class="ax-line"><span aria-hidden="true">⚠️</span> ${E(t[1])} <button type="button" class="ax-link" data-go="${t[0]}">Open</button></p>`).join("") : "<small>Nothing to fix right now.</small>"}</div></div>`;
  root.onclick = e => { const b = e.target.closest("[data-go]"); if (b) go(b.dataset.go); };
}

/* ---------- applications: list ---------- */
const filters = { q: "", status: "all", kind: "all", cls: "all", from: "", to: "", sort: "new", page: 0 };
export function presetApplications(status) { Object.assign(filters, { q: "", status: status || "all", kind: "all", cls: "all", from: "", to: "", page: 0 }); }
export function presetKind(kind) { presetApplications("all"); filters.kind = kind; }
const bdDay = iso => new Date(new Date(iso).getTime() + 6 * 36e5).toISOString().slice(0, 10);
function matching(d) {
  const q = filters.q.trim().toLowerCase(), digits = q.replace(/\D/g, "");
  const out = d.apps.filter(a => {
    if (filters.status === "waiting" ? !["submitted", "under_review"].includes(a.status) : filters.status !== "all" && a.status !== filters.status) return false;
    if (filters.kind !== "all" && a.kind !== filters.kind) return false;
    if (filters.cls !== "all" && a.class_label !== filters.cls) return false;
    if (filters.from && bdDay(a.created_at) < filters.from) return false;
    if (filters.to && bdDay(a.created_at) > filters.to) return false;
    if (!q) return true;
    const text = [a.student_name, a.guardian_name, a.application_number, a.class_label, a.school, a.area, d.prof[a.user_id]?.student_code].join(" ").toLowerCase();
    return text.includes(q) || (digits.length >= 4 && (a.student_phone + " " + a.guardian_phone).includes(digits));
  });
  if (filters.sort === "old") out.reverse();
  if (filters.sort === "name") out.sort((a, b) => a.student_name.localeCompare(b.student_name));
  return out;
}
export async function renderApplications(root, api, openId) {
  let d = await load(api);
  if (!root.isConnected) return;
  const list = () => {
    clearDirty("application");
    const classes = [...new Set(d.apps.map(a => a.class_label))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    root.innerHTML = `<form class="card ax-filters" onsubmit="return false"><div class="ax-f wide"><label for="ax-q">Search name, phone, application number, student ID, school</label><input id="ax-q" type="search" value="${E(filters.q)}"></div>
<div class="ax-f"><label for="ax-status">Status</label><select id="ax-status">${options([["all", "All statuses"], ["waiting", "Waiting for review"], ...Object.entries(STATUS).map(([k, v]) => [k, v[1]])], filters.status)}</select></div>
<div class="ax-f"><label for="ax-kind">Type</label><select id="ax-kind">${options([["all", "All types"], ["orientation", "Free orientation"], ["class", "Class enrollment"]], filters.kind)}</select></div>
<div class="ax-f"><label for="ax-cls">Class</label><select id="ax-cls">${options([["all", "All classes"], ...classes.map(c => [c, c])], filters.cls)}</select></div>
<div class="ax-f"><label for="ax-from">Submitted from</label><input id="ax-from" type="date" value="${E(filters.from)}"></div>
<div class="ax-f"><label for="ax-to">Submitted until</label><input id="ax-to" type="date" value="${E(filters.to)}"></div>
<div class="ax-f"><label for="ax-sort">Sort</label><select id="ax-sort">${options([["new", "Newest first"], ["old", "Oldest first"], ["name", "Student name"]], filters.sort)}</select></div></form>
<div class="ax-bar"><b id="ax-count" role="status"></b><span><button type="button" data-clear>Clear filters</button> <button type="button" class="p" data-export>Export these as CSV</button></span></div><div id="ax-rows"></div><p class="ax-pages" id="ax-pages"></p>`;
    rows();
  };
  const rows = () => {
    const found = matching(d), pages = Math.max(1, Math.ceil(found.length / PAGE));
    filters.page = Math.min(filters.page, pages - 1);
    root.querySelector("#ax-count").textContent = `${found.length} application(s)`;
    root.querySelector("#ax-rows").innerHTML = found.slice(filters.page * PAGE, filters.page * PAGE + PAGE).map(a => {
      const p = payFor(d, a.id)[0];
      return `<button type="button" class="card ax-row" data-open="${a.id}"><span class="ax-row-h"><b>${E(a.student_name)}</b> ${chip(STATUS, a.status)}</span><small>${E(a.application_number)} · ${kindName(a)} · ${E(a.class_label)} · ${E(a.student_phone)}</small><small>${when(a.created_at)}${p ? ` · Payment: ${E(PAY[p.status][1])}` : ""}</small></button>`;
    }).join("") || `<div class="card"><small>No applications match.</small></div>`;
    root.querySelector("#ax-pages").innerHTML = pages > 1 ? `<button type="button" data-page="-1" ${filters.page ? "" : "disabled"}>← Previous</button> <span>Page ${filters.page + 1} of ${pages}</span> <button type="button" data-page="1" ${filters.page < pages - 1 ? "" : "disabled"}>Next →</button>` : "";
  };

  /* ---------- one application ---------- */
  const detail = async id => {
    const a = d.apps.find(x => x.id === id);
    if (!a) { list(); return; }
    const [courses, subjects, events, notes] = await Promise.all([
      api("courses?select=slug,name_en,class_group&order=sort"), api("course_subjects?select=course_slug,name_en&order=sort"),
      api("application_events?select=*&application_id=eq." + id + "&order=created_at"),
      api("internal_notes?select=*&entity_id=eq." + id + "&order=created_at")]);
    const pays = payFor(d, id), prof = d.prof[a.user_id] || {};
    const next = [0, 1].map(i => (a.next_classes || [])[i] || {});
    const item = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
    const tel = p => `<a href="tel:${E(p)}">${E(p)}</a>`;
    const hint = slug => subjects.filter(s => s.course_slug === slug).map(s => s.name_en).join(", ");
    root.innerHTML = `<div class="ax-bar"><button type="button" data-back>← All applications</button><span><button type="button" data-one>Download this record (CSV)</button></span></div>
<div class="card"><div class="ax-row-h"><h3>${E(a.student_name)}</h3> ${chip(STATUS, a.status)}</div><small>${E(a.application_number)} · ${kindName(a)} · sent ${when(a.created_at)}${prof.student_code ? " · Student ID " + E(prof.student_code) : ""}</small>
<dl class="ax-dl">${item("Student phone", `${tel(a.student_phone)} · <a href="https://wa.me/88${E(a.student_phone)}" target="_blank" rel="noopener">WhatsApp</a>`)}${item("Guardian", E(a.guardian_name))}${item("Guardian phone", tel(a.guardian_phone))}${item("Email", `<a href="mailto:${E(a.email)}">${E(a.email)}</a>`)}${item("School / college", E(a.school))}${item("Class", E(a.class_label))}${item("Class card", E(a.category_key || "—"))}${item("Course or subjects asked", E(a.offering || "—"))}${item("Coming from", E(a.area))}${item("Heard about us", E(a.heard_from) + (a.heard_other ? ": " + E(a.heard_other) : ""))}${item("Login account", E(prof.username || "—"))}${item("Payment needed", a.payment_required ? "Yes" : "No")}</dl></div>
${pays.length ? `<div class="card"><h3>Payment</h3>${pays.map(p => paymentCard(p, null)).join("")}</div>` : a.payment_required ? `<div class="card"><h3>Payment</h3><small>No payment has been sent yet.</small></div>` : ""}
<form class="card" id="ax-review" novalidate><h3>Review</h3>
${a.kind === "class" ? `<div class="ax-grid"><div class="ax-f"><label for="rv-class">Assigned class *</label><input id="rv-class" value="${E(a.assigned_class || a.class_label)}"></div>
<div class="ax-f"><label for="rv-course">Assigned course * <small>(decides which materials the student sees)</small></label><select id="rv-course">${options([["", "— choose —"], ...courses.map(c => [c.slug, `${c.name_en} (${c.class_group || "no class group"})`])], a.assigned_course_slug || "")}</select></div>
<div class="ax-f"><label for="rv-shift">Shift *</label><input id="rv-shift" value="${E(a.shift || "")}" placeholder="Morning" list="rv-shifts"><datalist id="rv-shifts"><option>Morning</option><option>Afternoon</option><option>Evening</option></datalist></div>
<div class="ax-f"><label for="rv-subjects">Assigned subjects, comma separated <small>(shown to the student; access is by course)</small></label><input id="rv-subjects" value="${E((a.assigned_subjects || []).join(", "))}"><small id="rv-hint">${hint(a.assigned_course_slug) ? "In this course: " + E(hint(a.assigned_course_slug)) : ""}</small></div>
<div class="ax-f"><label for="rv-code">Student ID <small>(left empty, one like EE-26-0001 is created on approval)</small></label><input id="rv-code" value="${E(prof.student_code || "")}"></div></div>
<h4>Next two classes</h4>${next.map((x, i) => `<div class="ax-next"><input aria-label="Class ${i + 1} date" data-n="${i}" data-p="date" value="${E(x.date || "")}" placeholder="Date, e.g. Sat 5 Dec"><input aria-label="Class ${i + 1} time" data-n="${i}" data-p="time" value="${E(x.time || "")}" placeholder="Time"><input aria-label="Class ${i + 1} subject" data-n="${i}" data-p="subject" value="${E(x.subject || "")}" placeholder="Subject"></div>`).join("")}
${a.payment_required && !pays.some(p => p.status === "verified") && a.status !== "approved" ? `<label class="hm-check"><input type="checkbox" id="rv-waive"> <span>Approve without a verified payment (fee waived or paid another way). This is recorded in the history.</span></label>` : ""}` : ""}
<div class="ax-f"><label for="rv-msg">Message to the applicant (they can read this). Required for “Needs more information”.</label><textarea id="rv-msg" rows="3">${E(a.admin_message || "")}</textarea></div>
<p class="ax-actions">
<button type="submit" class="p" data-to="approved">${a.status === "approved" ? "Save changes" : a.kind === "class" ? "Approve and enroll" : "Approve orientation seat"}</button>
${a.status === "approved" ? `<button type="submit" data-to="under_review">Withdraw approval</button>` : `<button type="submit" data-to="under_review">Mark under review</button><button type="submit" data-to="">Save without changing status</button>`}
<button type="submit" data-to="needs_info">Ask for more information</button>
<button type="submit" class="dl" data-to="rejected">Reject</button>
<button type="button" data-reset>Cancel changes</button></p>
<p id="rv-out" class="ax-out" role="status" aria-live="polite"></p>
<small>Nothing is sent by SMS or email automatically. Contact the applicant yourself and use the message box so they also see it on the website.</small></form>
<div class="card"><h3>Internal notes <small>(staff only)</small></h3>${notes.map(n => `<p class="ax-line">${E(n.note)} <small>${when(n.created_at)}</small></p>`).join("") || "<small>No notes.</small>"}<form class="ax-note" data-entity="application" data-id="${a.id}"><input aria-label="New note" placeholder="Add a note" maxlength="1000"><button type="submit">Add note</button></form></div>
<div class="card"><h3>History</h3>${events.map(v => `<p class="ax-line"><small>${when(v.created_at)}</small> ${E(v.event)}${v.from_value ? ": " + E(v.from_value) + " → " : ": "}<b>${E(v.to_value)}</b> <small>by ${v.actor === a.user_id ? "applicant" : E(d.prof[v.actor]?.username || (v.actor ? "admin " + v.actor.slice(0, 8) : "system"))}</small></p>`).join("") || "<small>No history.</small>"}</div>`;
    root.dataset.current = id;
    root.scrollIntoView({ block: "start" });
    const course = root.querySelector("#rv-course");
    if (course) course.onchange = () => root.querySelector("#rv-hint").textContent = hint(course.value) ? "In this course: " + hint(course.value) : "";
  };

  const reload = async () => { d = await load(api); };
  const review = async (to, button) => {
    const id = root.dataset.current, a = d.apps.find(x => x.id === id), out = root.querySelector("#rv-out");
    const g = s => (root.querySelector(s)?.value || "").trim();
    const say = (msg, ok) => { out.className = "ax-out " + (ok ? "ok" : "bad"); out.textContent = msg; };
    const status = to || a.status;
    const body = { status, admin_message: g("#rv-msg") || null };
    if (a.kind === "class") {
      Object.assign(body, { assigned_class: g("#rv-class") || null, assigned_course_slug: g("#rv-course") || null, shift: g("#rv-shift") || null,
        assigned_subjects: g("#rv-subjects").split(",").map(x => x.trim()).filter(Boolean),
        next_classes: [0, 1].map(i => Object.fromEntries(["date", "time", "subject"].map(p => [p, g(`[data-n="${i}"][data-p="${p}"]`)]))).filter(x => x.date || x.time || x.subject) });
      if (status === "approved" && (!body.assigned_class || !body.assigned_course_slug || !body.shift)) return say("Choose the class, course and shift before approving.");
      if (status === "approved" && root.querySelector("#rv-waive")?.checked) body.payment_required = false;
    }
    if (status === "needs_info" && !body.admin_message) return say("Write what the applicant needs to add or correct.");
    const question = to === "approved" && a.status !== "approved" ? (a.kind === "class" ? `Enroll ${a.student_name}? They will see “You are enrolled” and get course access.` : `Confirm the orientation seat for ${a.student_name}?`)
      : to === "rejected" ? `Reject the application of ${a.student_name}?` : to && a.status === "approved" && to !== "approved" ? "Withdraw the approval? The student loses course access." : "";
    if (question && !confirm(question)) return;
    button.disabled = true; say("Saving…", true);
    try {
      const code = g("#rv-code").toUpperCase();
      if (a.kind === "class" && code && code !== (d.prof[a.user_id]?.student_code || "")) {
        if (!/^[A-Z0-9-]{4,20}$/.test(code)) throw new Error("A student ID can use letters, numbers and hyphens (4 to 20).");
        const r = await api("profiles?id=eq." + a.user_id, { m: "PATCH", b: { student_code: code } });
        if (!r?.length) throw new Error("The student ID was not saved.");
      }
      const saved = await api("enrollment_applications?id=eq." + id, { m: "PATCH", b: body });
      if (!saved?.length) throw new Error("The database did not accept the change. Check that you are signed in as admin.");
      await reload();
      if (!root.isConnected) return;
      clearDirty("application"); await detail(id);
      const o = root.querySelector("#rv-out"); o.className = "ax-out ok"; o.textContent = "Saved ✓ " + STATUS[status][1];
    } catch (err) { button.disabled = false; say(explain(err)); }
  };

  root.onclick = async e => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.open) await detail(t.dataset.open);
    else if (t.hasAttribute("data-back")) { await reload(); list(); }
    else if (t.hasAttribute("data-reset")) { clearDirty("application"); await detail(root.dataset.current); }
    else if (t.hasAttribute("data-clear")) { presetApplications("all"); filters.sort = "new"; list(); }
    else if (t.dataset.page) { filters.page += +t.dataset.page; rows(); }
    else if (t.hasAttribute("data-export")) {
      const found = matching(d);
      if (!found.length) return alert("There is nothing to export with these filters.");
      if (!confirm(`Export ${found.length} record(s)? The file contains private student and guardian details. This export is recorded.`)) return;
      const { page, sort, ...used } = filters;
      try { await exportCsv(api, { name: `eduverse-applications-${bdDay(new Date().toISOString())}.csv`, what: "applications", filters: used, columns: COLUMNS, rows: found.map(a => record(d, a)) }); }
      catch (err) { alert("Export stopped: " + explain(err)); }
    } else if (t.hasAttribute("data-one")) {
      const a = d.apps.find(x => x.id === root.dataset.current);
      try { await exportCsv(api, { name: `eduverse-${a.application_number}.csv`, what: "one application", filters: { application: a.application_number }, columns: COLUMNS, rows: [record(d, a)] }); }
      catch (err) { alert("Export stopped: " + explain(err)); }
    } else if (t.dataset.pay || t.dataset.receipt) await paymentAction(api, t, async () => { await reload(); await detail(root.dataset.current); });
  };
  root.oninput = e => {
    if (e.target.closest(".ax-filters")) { const k = e.target.id.slice(3); filters[k] = e.target.value; filters.page = 0; rows(); }
    else if (e.target.closest("#ax-review")) markDirty("application");
  };
  root.onsubmit = async e => {
    e.preventDefault();
    if (e.target.id === "ax-review") await review(e.submitter?.dataset.to ?? "", e.submitter);
    else if (e.target.classList.contains("ax-note")) await addNote(api, e.target, () => detail(root.dataset.current));
  };
  if (openId) await detail(openId); else list();
}

const explain = err => {
  let m = String(err?.message || err);
  try { m = JSON.parse(m).message || m; } catch (e) { }
  if (m.includes("approval_needs_class_course_shift")) return "Choose the class, course and shift before approving.";
  if (m.includes("approval_needs_verified_payment")) return "Verify the payment first, or tick “Approve without a verified payment”.";
  if (m.includes("enrollment_payments_trx_key")) return "Another payment already uses this transaction ID.";
  if (m.includes("profiles_student_code_key")) return "Another student already has this student ID.";
  return m.slice(0, 220);
};

async function addNote(api, form, after) {
  const input = form.querySelector("input"), note = input.value.trim();
  if (!note) return;
  try { await api("internal_notes", { m: "POST", pr: "return=minimal", b: { entity_type: form.dataset.entity, entity_id: form.dataset.id, note } }); await after(); }
  catch (err) { alert("Note not saved: " + explain(err)); }
}

/* ---------- payments ---------- */
function paymentCard(p, extra) {
  return `<div class="ax-pay" data-payment="${p.id}"><div class="ax-row-h"><b>${E(p.method)} · ${E(p.transaction_id)}</b> ${chip(PAY, p.status)}</div>${extra || ""}
<dl class="ax-dl"><div><dt>Sent from</dt><dd>${E(p.sender_number)}</dd></div><div><dt>Transaction ID</dt><dd>${E(p.transaction_id)}</dd></div><div><dt>Amount</dt><dd>${p.amount == null ? "not given" : "৳ " + E(p.amount)}</dd></div><div><dt>Sent</dt><dd>${when(p.created_at)}</dd></div>${p.reviewed_at ? `<div><dt>Reviewed</dt><dd>${when(p.reviewed_at)}</dd></div>` : ""}</dl>
${p.receipt_path ? `<p><button type="button" data-receipt="${E(p.receipt_path)}">Show receipt</button></p>` : ""}
<p class="ax-actions">${p.status !== "verified" ? `<button type="button" class="p" data-pay="verified" data-id="${p.id}" data-trx="${E(p.transaction_id)}">Mark verified</button>` : ""}${p.status !== "rejected" ? `<button type="button" class="dl" data-pay="rejected" data-id="${p.id}" data-trx="${E(p.transaction_id)}">Reject payment</button>` : ""}</p></div>`;
}
async function paymentAction(api, button, after) {
  if (button.dataset.receipt) {
    button.disabled = true;
    try {
      /* receipts are private: ask for a link that stops working after two minutes */
      const path = button.dataset.receipt.split("/").map(encodeURIComponent).join("/");
      const s = JSON.parse(localStorage.getItem("ev-s") || "null");
      const r = await fetch(window.EV.SB + "/storage/v1/object/sign/payment-receipts/" + path, { method: "POST", headers: { apikey: window.EV.KEY, Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 120 }) });
      const j = await r.json();
      if (!r.ok || !j.signedURL) throw new Error(j.message || "Could not open the receipt.");
      button.outerHTML = `<a class="btn-top" href="${E(window.EV.SB + "/storage/v1" + j.signedURL)}" target="_blank" rel="noopener noreferrer">Open receipt (link works for 2 minutes)</a>`;
    } catch (err) { button.disabled = false; alert(explain(err)); }
    return;
  }
  const to = button.dataset.pay, trx = button.dataset.trx;
  if (!confirm(to === "verified" ? `Mark payment ${trx} as VERIFIED? Only do this after you see the money in your bKash / Nagad / Rocket account.` : `Reject payment ${trx}? The applicant will be asked to send payment details again.`)) return;
  button.disabled = true;
  try {
    const r = await api("enrollment_payments?id=eq." + button.dataset.id, { m: "PATCH", b: { status: to } });
    if (!r?.length) throw new Error("The database did not accept the change.");
    await after();
  } catch (err) { button.disabled = false; alert("Not saved: " + explain(err)); }
}

let payFilter = "pending", payQuery = "", payPage = 0;
export async function renderPayments(root, api, go) {
  let d = await load(api), notes = [];
  const loadNotes = async () => { notes = await api("internal_notes?select=*&entity_type=eq.payment&order=created_at"); };
  await loadNotes();
  const shell = () => {
    root.innerHTML = `<form class="card ax-filters" onsubmit="return false"><div class="ax-f"><label for="py-status">Show</label><select id="py-status">${options([["pending", "Waiting for verification"], ["verified", "Verified"], ["rejected", "Rejected"], ["all", "All payments"]], payFilter)}</select></div><div class="ax-f wide"><label for="py-q">Search transaction ID, sender number or student</label><input id="py-q" type="search" value="${E(payQuery)}"></div></form>
<p><small>These are enrollment payments. Monthly bill payments are under Money → Monthly bill payments.</small></p><div id="py-rows"></div><p class="ax-pages" id="py-pages"></p>`;
    rows();
  };
  const rows = () => {
    const byApp = Object.fromEntries(d.apps.map(a => [a.id, a])), q = payQuery.trim().toLowerCase();
    const found = d.pays.filter(p => (payFilter === "all" || p.status === payFilter) && (!q || [p.transaction_id, p.sender_number, byApp[p.application_id]?.student_name, byApp[p.application_id]?.application_number].join(" ").toLowerCase().includes(q)));
    if (payFilter === "pending") found.reverse();
    const pages = Math.max(1, Math.ceil(found.length / PAGE)); payPage = Math.min(payPage, pages - 1);
    root.querySelector("#py-rows").innerHTML = found.slice(payPage * PAGE, payPage * PAGE + PAGE).map(p => {
      const a = byApp[p.application_id] || {};
      const mine = notes.filter(n => n.entity_id === p.id);
      return `<div class="card">${paymentCard(p, `<p>For <button type="button" class="ax-link" data-app="${p.application_id}">${E(a.student_name)} · ${E(a.application_number)}</button> <small>${E(a.class_label || "")} · application: ${E(STATUS[a.status]?.[1] || "")}</small></p>`)}${mine.map(n => `<p class="ax-line">📝 ${E(n.note)} <small>${when(n.created_at)}</small></p>`).join("")}<form class="ax-note" data-entity="payment" data-id="${p.id}"><input aria-label="Internal note" placeholder="Internal note (staff only)" maxlength="1000"><button type="submit">Add note</button></form></div>`;
    }).join("") || `<div class="card"><small>No payments here.</small></div>`;
    root.querySelector("#py-pages").innerHTML = pages > 1 ? `<button type="button" data-page="-1" ${payPage ? "" : "disabled"}>← Previous</button> <span>Page ${payPage + 1} of ${pages}</span> <button type="button" data-page="1" ${payPage < pages - 1 ? "" : "disabled"}>Next →</button>` : "";
  };
  root.onclick = async e => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.app) go("app:" + t.dataset.app);
    else if (t.dataset.page) { payPage += +t.dataset.page; rows(); }
    else if (t.dataset.pay || t.dataset.receipt) await paymentAction(api, t, async () => { d = await load(api); rows(); });
  };
  root.oninput = e => { if (e.target.id === "py-status") payFilter = e.target.value; else if (e.target.id === "py-q") payQuery = e.target.value; else return; payPage = 0; rows(); };
  root.onsubmit = async e => { e.preventDefault(); if (e.target.classList.contains("ax-note")) await addNote(api, e.target, async () => { await loadNotes(); rows(); }); };
  shell();
}

/* ---------- orientation management ---------- */
const VENUES = [
  { key: "orientation_venue", audience: "applicant", title: "Orientation venue", help: "Private. Only people who have sent an application can see this, after they submit." },
  { key: "centre_location", audience: "enrolled", title: "Centre location and map for enrolled students", help: "Private. Only students you have approved can see this." }];
export async function renderOrientation(root, api, go) {
  const [apps, centre] = await Promise.all([all(api, "enrollment_applications?select=id,status&kind=eq.orientation"), api("centre_info?select=*")]);
  const saved = Object.fromEntries(centre.map(r => [r.key, r.value || {}]));
  const n = s => apps.filter(a => s.includes(a.status)).length;
  root.innerHTML = `<div class="card"><h3>Orientation applications</h3><p>${apps.length} in total · ${n(["submitted", "under_review"])} waiting for review · ${n(["approved"])} confirmed</p><p><button type="button" class="p" data-go="apps:orientation">Open the orientation list</button></p></div>
${VENUES.map(v => { const x = saved[v.key] || {}; return `<form class="card ax-venue" data-venue="${v.key}" novalidate><h3>${v.title}</h3><p class="hm-help">${v.help}</p><div class="ax-grid">
<div class="ax-f"><label for="${v.key}-name">Centre name</label><input id="${v.key}-name" data-k="name" value="${E(x.name || "")}" placeholder="Eduverse Excellence"></div>
<div class="ax-f"><label for="${v.key}-en">Venue / location (English)</label><input id="${v.key}-en" data-k="location_en" value="${E(x.location_en || "")}"></div>
<div class="ax-f"><label for="${v.key}-bn">Venue / location (বাংলা)</label><input id="${v.key}-bn" data-k="location_bn" value="${E(x.location_bn || "")}"></div>
<div class="ax-f"><label for="${v.key}-map">Google Maps link</label><input id="${v.key}-map" data-k="map_url" value="${E(x.map_url || "")}" placeholder="https://maps.app.goo.gl/…"></div></div>
<p class="ax-actions"><button type="submit" class="p">Save</button><button type="button" data-undo>Cancel changes</button></p><p class="ax-out" role="status" aria-live="polite"></p></form>`; }).join("")}
<div id="ax-cards"></div>`;
  await renderHomeAdmin(root.querySelector("#ax-cards"), api, ["orientation", "popup"]);
  root.onclick = e => {
    const g = e.target.closest("[data-go]"); if (g) return go(g.dataset.go);
    const u = e.target.closest("[data-undo]");
    if (u) { const f = u.closest("form"); f.querySelectorAll("[data-k]").forEach(i => i.value = (saved[f.dataset.venue] || {})[i.dataset.k] || ""); f.querySelector(".ax-out").textContent = ""; clearDirty(f.dataset.venue); }
  };
  root.querySelectorAll(".ax-venue").forEach(f => {
    f.oninput = () => { markDirty(f.dataset.venue); const o = f.querySelector(".ax-out"); o.className = "ax-out"; o.textContent = "Unsaved changes"; };
    f.onsubmit = async e => {
      e.preventDefault();
      const out = f.querySelector(".ax-out"), button = f.querySelector("[type=submit]"), key = f.dataset.venue;
      const value = Object.fromEntries([...f.querySelectorAll("[data-k]")].map(i => [i.dataset.k, i.value.trim()]));
      if (value.map_url && !httpUrl(value.map_url)) { out.className = "ax-out bad"; out.textContent = "Paste the full map link starting with https://"; return; }
      button.disabled = true;
      try {
        await api("centre_info?on_conflict=key", { m: "POST", pr: "resolution=merge-duplicates,return=minimal", b: [{ key, audience: VENUES.find(v => v.key === key).audience, value, updated_at: new Date().toISOString() }] });
        const back = await api("centre_info?select=value&key=eq." + key);
        if (!back?.length) throw new Error("The database did not keep the change.");
        saved[key] = back[0].value;
        if (root.isConnected) clearDirty(key);
        out.className = "ax-out ok"; out.textContent = "Saved ✓";
      } catch (err) { out.className = "ax-out bad"; out.textContent = "Not saved: " + explain(err); }
      button.disabled = false;
    };
  });
}
