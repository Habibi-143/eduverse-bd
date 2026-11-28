/* Student portal screens: overview, routine, notices, teachers and moderated feedback.
   Which records a student receives is decided by the database (row-level security),
   not by this file. These functions only display them. */
import { httpUrl } from "./content.js";

const { E, emb } = window.EV;
const t = (en, bn) => `<span class="e">${en}</span><span class="b">${bn}</span>`;
const LD = (en, bn) => `<span class="e" data-db>${E(en || bn)}</span><span class="b" data-db>${E(bn || en)}</span>`;
const muted = (en, bn) => `<p class="pm">${t(en, bn)}</p>`;
const row = (ED, table, id) => ED ? `data-edit="row" data-row="${table}:${id}"` : "";
const addButton = (ED, table, en, bn, preset) => ED ? `<p><button class="btn s edonly" data-edit="add" data-add="${table}"${preset ? ` data-pre='${E(JSON.stringify(preset))}'` : ""}>+ ${t(en, bn)}</button></p>` : "";

/* "Class 6–8" covers 6, 7 and 8. "Class 9, 10" covers 9 and 10. A row without numbers is for everyone. */
export function matchesClass(group, classLabel) {
  const bnToAscii = s => String(s || "").replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d));
  const mine = +(bnToAscii(classLabel).match(/\d+/) || [])[0];
  const text = bnToAscii(group);
  if (!mine || !/\d/.test(text)) return true;
  let covered = false;
  const rest = text.replace(/(\d+)\s*(?:–|—|-|to)\s*(\d+)/g, (_, a, b) => { if (mine >= +a && mine <= +b) covered = true; return " "; });
  return covered || (rest.match(/\d+/g) || []).some(n => +n === mine);
}

export const myRoutine = (st, ED) => st.rt.filter(r => (ED || r.published !== false) && matchesClass(r.class_group, (st.a || {}).class_label));
export const myNotices = (st, ED) => st.nt.filter(n => ED || n.published !== false).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.created_at).localeCompare(String(a.created_at)));
const myTeachers = (st, ED) => st.tc.filter(x => ED || x.published !== false);

const routineTable = (rows, ED) => `<div class="p-scroll"><table class="p-rt"><thead><tr><th>${t("Day", "দিন")}</th><th>${t("Time", "সময়")}</th><th>${t("Subject", "বিষয়")}</th></tr></thead><tbody>${rows.map(r => `<tr ${row(ED, "routine", r.id)}><td><b>${E(r.day)}</b></td><td>${E(r.time)}</td><td>${LD(r.subject_en, r.subject_bn)}${r.note ? `<br><small class="pm">${E(r.note)}</small>` : ""}</td></tr>`).join("")}</tbody></table></div>`;

const noticeItem = (n, ED) => `<div class="p-notice" ${row(ED, "notices", n.id)}>${n.pinned ? `<span class="tag">📌 ${t("Pinned", "গুরুত্বপূর্ণ")}</span>` : ""}<b>${LD(n.title_en, n.title_bn)}</b>${n.created_at ? ` <small class="pm">${new Date(n.created_at).toLocaleDateString("en-GB")}</small>` : ""}${n.body_en || n.body_bn ? `<p class="pm">${LD(n.body_en, n.body_bn)}</p>` : ""}</div>`;

export function routineView(st, ED) {
  const rows = myRoutine(st, ED);
  return `<div class="mvg" id="v-routine"><div class="cd"><h2>${t("Class routine", "ক্লাস রুটিন")}</h2>${rows.length ? routineTable(rows, ED) : muted("Your routine will appear here once the centre adds it.", "কেন্দ্র যোগ করলে তোমার রুটিন এখানে দেখা যাবে।")}${addButton(ED, "routine", "Add routine row", "রুটিন যোগ করো")}</div></div>`;
}
export function noticesView(st, ED) {
  const rows = myNotices(st, ED);
  return `<div class="mvg" id="v-notices"><div class="cd"><h2>${t("Notices", "নোটিশ")}</h2>${rows.length ? rows.map(n => noticeItem(n, ED)).join("") : muted("No notices right now.", "এখন কোনো নোটিশ নেই।")}${addButton(ED, "notices", "Add notice", "নোটিশ যোগ করো")}</div></div>`;
}
export function teachersView(st, ED) {
  const rows = myTeachers(st, ED);
  return `<div class="mvg" id="v-teachers"><div class="cd"><h2>${t("Teachers", "শিক্ষকগণ")}</h2>${rows.length ? "" : muted("Teacher profiles will appear here.", "শিক্ষকদের তথ্য এখানে দেখা যাবে।")}</div>
${rows.length ? `<div class="p-teachers">${rows.map(x => `<article class="cd p-teacher" ${row(ED, "teachers", x.id)}>${httpUrl(x.photo_url) ? `<img class="ph2" src="${E(x.photo_url)}" alt="" loading="lazy">` : `<div class="ico" aria-hidden="true">${E((x.full_name || "?")[0])}</div>`}<h3>${LD(x.full_name, x.full_name_bn)}</h3>${x.university ? `<p class="tag">${LD(x.university, x.university_bn)}</p>` : ""}${(x.subjects || []).length ? `<div class="ch">${x.subjects.map(s => `<span>${E(s)}</span>`).join("")}</div>` : ""}${x.bio_en || x.bio_bn ? `<p class="pm">${LD(x.bio_en, x.bio_bn)}</p>` : ""}</article>`).join("")}</div>` : ""}${addButton(ED, "teachers", "Add teacher", "শিক্ষক যোগ করো")}</div>`;
}

/* ---------- application status (also what a not-yet-enrolled account sees) ---------- */
const STATUS = {
  submitted: ["Submitted · waiting for review", "জমা হয়েছে · যাচাইয়ের অপেক্ষায়"], under_review: ["Under review", "যাচাই চলছে"], payment_pending: ["Payment needed", "পেমেন্ট বাকি"],
  needs_info: ["More information needed", "আরও তথ্য প্রয়োজন"], approved: ["Approved", "অনুমোদিত"], rejected: ["Not approved", "অনুমোদিত হয়নি"]
};
const applications = st => st.apps.length ? st.apps.map(a => {
  const s = STATUS[a.status] || STATUS.submitted;
  return `<div class="en-app"><div class="en-app-h"><h4>${a.kind === "orientation" ? t("Free orientation", "ফ্রি ওরিয়েন্টেশন") : t("Class enrollment", "ক্লাসে ভর্তি")}</h4><span class="st-chip st-${E(a.status)}">${t(...s)}</span></div><p class="pm">${E(a.student_name)} · ${E(a.application_number)}</p>${a.admin_message ? `<p class="en-msg"><b>${t("Message from our team", "আমাদের টিমের বার্তা")}:</b> ${E(a.admin_message)}</p>` : ""}</div>`;
}).join("") : muted("You have not sent an application yet.", "তুমি এখনো কোনো আবেদন করোনি।");

export function waitingView(st, me) {
  return `<div class="mvg" id="v-home"><div class="cd hello"><h2>${t("Welcome", "স্বাগতম")}, ${E(me.full_name || me.username)}</h2><p class="pm">${t("Your student portal opens after our team approves your class enrollment.", "আমাদের টিম ক্লাসে ভর্তি অনুমোদন করলে স্টুডেন্ট পোর্টাল চালু হবে।")}</p></div>
<div class="cd"><h3>${t("Your applications", "তোমার আবেদন")}</h3><div class="en-apps">${applications(st)}</div><p><a class="btn s" href="index.html#orient">${t("View or update on the website", "ওয়েবসাইটে দেখো বা হালনাগাদ করো")}</a></p></div></div>`;
}

/* ---------- overview for an enrolled student ---------- */
const info = (label, value) => value ? `<div><dt>${label}</dt><dd>${value}</dd></div>` : "";
export function homeView(st, me, { ED, tiles }) {
  const a = st.a || {}, course = st.cn[a.course_slug], app = st.apps.find(x => x.kind === "class" && x.status === "approved") || {};
  const next = (Array.isArray(app.next_classes) ? app.next_classes : []).filter(x => x && (x.date || x.time || x.subject)).slice(0, 2);
  const venue = st.centre || {}, hasVenue = venue.name || venue.location_en || venue.location_bn || httpUrl(venue.map_url);
  const homework = st.li.filter(i => i.kind === "homework" && i.due_at && new Date(i.due_at) > new Date()).slice(0, 4);
  const routine = myRoutine(st, ED), notices = myNotices(st, ED);
  const more = (tab, en, bn) => `<p><button type="button" class="ib" data-go="${tab}">${t(en, bn)} →</button></p>`;
  return `<div class="mvg" id="v-home"><div class="cd hello"><h2>${t("Welcome", "স্বাগতম")}, ${E(me.full_name || me.username)}</h2>
${ED ? muted("Preview: this is what an enrolled student sees.", "প্রিভিউ: ভর্তি শিক্ষার্থী এভাবে দেখে।") : `<p class="p-ok"><span aria-hidden="true">✓</span> ${t("You are enrolled", "তুমি ভর্তি হয়েছ")}</p>`}
<dl class="p-info">${info(t("Student ID", "স্টুডেন্ট আইডি"), me.student_code ? `<b class="p-id">${E(me.student_code)}</b>` : "")}${info(t("Class", "শ্রেণি"), E(a.class_label))}${info(t("Shift", "শিফট"), E(a.shift) || t("Not assigned yet", "এখনো ঠিক হয়নি"))}${info(t("Course", "কোর্স"), course ? LD(course.name_en, course.name_bn) : E(a.course_slug))}${info(t("Subjects", "বিষয়"), E((app.assigned_subjects || []).join(", ")))}</dl></div>
<div class="cd"><h3>${t("Your next classes", "তোমার পরের ক্লাস")}</h3>${next.length ? `<ul class="ticks">${next.map(x => `<li>${E([x.date, x.time, x.subject].filter(Boolean).join(" · "))}</li>`).join("")}</ul>` : muted("Confirmed class times will appear here. Check the routine for the weekly plan.", "নিশ্চিত ক্লাসের সময় এখানে আসবে। সাপ্তাহিক পরিকল্পনা রুটিনে দেখো।")}</div>
${hasVenue ? `<div class="cd"><h3>${t("Your centre", "তোমার কেন্দ্র")}</h3><p><b>${E(venue.name || "Eduverse Excellence")}</b></p>${venue.location_en || venue.location_bn ? `<p class="pm">${LD(venue.location_en, venue.location_bn)}</p>` : ""}${httpUrl(venue.map_url) ? `<p><a class="btn s" href="${E(venue.map_url)}" target="_blank" rel="noopener">${t("Open the map", "ম্যাপ খোলো")}</a></p>` : ""}</div>` : ""}
<div class="cd"><h3>${t("Notices", "নোটিশ")}</h3>${notices.length ? notices.slice(0, 2).map(n => noticeItem(n, false)).join("") + more("notices", "All notices", "সব নোটিশ") : muted("No notices right now.", "এখন কোনো নোটিশ নেই।")}</div>
<div class="cd"><h3>${t("Class routine", "ক্লাস রুটিন")}</h3>${routine.length ? routineTable(routine.slice(0, 4), false) + more("routine", "Full routine", "পুরো রুটিন") : muted("Your routine will appear here.", "তোমার রুটিন এখানে আসবে।")}</div>
${st.pv || ED ? `<div class="cd" data-edit="vid" data-vid="media.portal_url"><h3>${t("How to use your portal", "পোর্টাল কীভাবে ব্যবহার করবে")}</h3>${st.pv ? emb(st.pv) : `<div class="ph">${t("Video placeholder · add a video in the editor", "ভিডিও প্লেসহোল্ডার · এডিটর থেকে ভিডিও দাও")}</div>`}</div>` : ""}
${st.sj.length || ED ? `<div class="cd"><h3>${t("My subjects", "আমার বিষয়")}</h3>${tiles()}</div>` : ""}
${homework.length ? `<div class="cd"><h3>${t("Homework due soon", "শিগগিরই জমার হোমওয়ার্ক")}</h3>${homework.map(i => `<p><b>${LD(i.title_en, i.title_bn)}</b> · ${new Date(i.due_at).toLocaleDateString("en-GB")}</p>`).join("")}</div>` : ""}
${st.feedbackOn && !ED ? feedbackHtml(me) : ""}</div>`;
}

/* ---------- feedback: only when Admin switches the feature on; always reviewed before it is public ---------- */
const feedbackHtml = me => `<form class="cd p-fb" id="fbf" novalidate><h3>${t("Share your experience", "তোমার অভিজ্ঞতা জানাও")}</h3><p class="pm">${t("Our team reads every message first. It appears on the website only if the team approves it.", "আমাদের টিম আগে প্রতিটি বার্তা পড়ে। অনুমোদন দিলেই কেবল ওয়েবসাইটে দেখা যাবে।")}</p>
<div class="f"><label for="fb-name">${t("Name to show", "যে নাম দেখানো হবে")}</label><input id="fb-name" maxlength="80" value="${E(me.full_name || "")}"></div>
<div class="f"><label for="fb-role">${t("I am", "আমি")}</label><select id="fb-role"><option value="Student|শিক্ষার্থী">Student · শিক্ষার্থী</option><option value="Parent / guardian|অভিভাবক">Parent / guardian · অভিভাবক</option></select></div>
<div class="f"><label for="fb-text">${t("Your message", "তোমার বার্তা")}</label><textarea id="fb-text" rows="4" maxlength="600"></textarea></div>
<label class="p-consent"><input type="checkbox" id="fb-ok"> <span>${t("I agree that this may be shown publicly with the name above.", "ওপরের নামসহ এটি প্রকাশ্যে দেখানোতে আমি সম্মত।")}</span></label>
<p class="en-err" role="alert" id="fb-err"></p><button type="submit" class="btn s">${t("Send for review", "যাচাইয়ের জন্য পাঠাও")}</button></form>`;

export function wireFeedback(rest, userId, bangla) {
  const f = document.getElementById("fbf");
  if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const err = f.querySelector("#fb-err"), button = f.querySelector("[type=submit]");
    const name = f.querySelector("#fb-name").value.trim(), quote = f.querySelector("#fb-text").value.trim();
    const [roleEn, roleBn] = f.querySelector("#fb-role").value.split("|");
    if (name.length < 2 || quote.length < 10 || !f.querySelector("#fb-ok").checked) { err.textContent = bangla() ? "নাম ও অন্তত ১০ অক্ষরের বার্তা লেখো এবং সম্মতিতে টিক দাও।" : "Write your name and a message of at least 10 characters, and tick the consent box."; return; }
    button.disabled = true; err.textContent = "";
    try {
      await rest("testimonials", { m: "POST", pr: "return=minimal", b: { name, role_en: roleEn, role_bn: roleBn, quote_en: quote, quote_bn: quote, user_id: userId, published: false, sort: 99 } });
      f.innerHTML = `<p class="au-done" role="status">${t("Thank you. Your message was sent to our team for review.", "ধন্যবাদ। তোমার বার্তা যাচাইয়ের জন্য আমাদের টিমের কাছে গেছে।")}</p>`;
    } catch (x) { button.disabled = false; err.textContent = bangla() ? "পাঠানো যায়নি। আবার চেষ্টা করো।" : "Could not send. Please try again."; }
  };
}
