/* Eduverse Excellence · accounts and enrollment on the homepage.
   Sign-in uses Supabase Auth with phone number + password. Passwords never touch our tables.
   Applications and payments are written only through the database functions
   submit_application / submit_enrollment_payment, which check everything again. */
import { formatDate, httpUrl, orientationState } from "./content.js";

const { $, $$, E, SB, KEY, sess, rest, nfetch } = window.EV;
const isNet = e => !!e && (e.net === true || /Failed to fetch|NetworkError|Load failed|network/i.test(String(e.message || e.code || e)));
const R = document.documentElement;
const L = (en, bn) => `<span class="e">${en}</span><span class="b">${bn}</span>`;
const LD = (en, bn) => `<span class="e">${E(en || bn)}</span><span class="b">${E(bn || en)}</span>`;
const M = pair => L(pair[0], pair[1]);
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- small helpers ---------- */
/* what the Sign In box may contain: a phone number, or the username / email of an account made by the centre */
export function loginIdentity(v) {
  const s = String(v || "").trim().toLowerCase(), p = phone11(s);
  if (p) return { phone: "+88" + p };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { email: s };
  if (/^(?=.*[a-z])[a-z0-9._-]{3,30}$/.test(s)) return { email: s + "@student.eduverse.local" };
  return null;
}
export const phone11 = p => { const m = String(p || "").replace(/[\s()-]/g, "").match(/^(?:\+?88)?(01[3-9]\d{8})$/); return m ? m[1] : null; };
const goodPassword = p => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
const myPhone = () => { const s = sess(); return phone11(s && s.user && s.user.phone) || ""; };
const myName = () => { const u = (sess() || {}).user || {}; return myPhone() || String(u.email || "").replace("@student.eduverse.local", ""); };
const keepSession = j => { try { localStorage.setItem("ev-s", JSON.stringify(j)); } catch (e) { } };
const dropSession = () => { try { localStorage.removeItem("ev-s"); } catch (e) { } };
const serverCode = e => { try { return JSON.parse(e.message).message || ""; } catch (x) { return String(e && e.message || e || ""); } };
const isAuthError = e => /JWT|PGRST30\d|not_signed_in/.test(serverCode(e) + (e && e.message || ""));

const MSG = {
  phone: ["Enter a Bangladesh mobile number, for example 01712345678.", "বাংলাদেশি মোবাইল নম্বর দাও, যেমন 01712345678।"],
  pw: ["Use at least 8 characters, with at least one letter and one number.", "কমপক্ষে ৮ অক্ষর দাও, অন্তত একটি অক্ষর ও একটি সংখ্যা সহ।"],
  match: ["The two passwords do not match.", "দুটি পাসওয়ার্ড মেলেনি।"],
  name: ["Please write the full name.", "পুরো নাম লেখো।"],
  email: ["Enter a valid email, for example name@gmail.com.", "সঠিক ইমেইল দাও, যেমন name@gmail.com।"],
  school: ["Please write the school or college name.", "স্কুল বা কলেজের নাম লেখো।"],
  class: ["Please choose a class.", "শ্রেণি বেছে নাও।"],
  category: ["Please choose a class category.", "শ্রেণির ধরন বেছে নাও।"],
  area: ["Please write your area, for example Mirpur.", "তোমার এলাকার নাম লেখো, যেমন মিরপুর।"],
  heard: ["Please choose one option.", "একটি অপশন বেছে নাও।"],
  other: ["Please tell us where you heard about us.", "কোথা থেকে আমাদের কথা জেনেছ, লেখো।"],
  method: ["Choose bKash, Nagad or Rocket.", "বিকাশ, নগদ বা রকেট বেছে নাও।"],
  sender: ["Enter the number you sent the money from, for example 01712345678.", "যে নম্বর থেকে টাকা পাঠিয়েছ সেটি দাও, যেমন 01712345678।"],
  trx: ["Enter the Transaction ID from your payment message (6 to 30 letters and numbers).", "পেমেন্ট মেসেজের ট্রানজেকশন আইডি দাও (৬ থেকে ৩০টি অক্ষর ও সংখ্যা)।"],
  amount: ["Write the amount in taka, using numbers only.", "টাকার পরিমাণ শুধু সংখ্যায় লেখো।"],
  receipt: ["Use a JPG, PNG, WebP or PDF file up to 5 MB.", "৫ MB পর্যন্ত JPG, PNG, WebP বা PDF ফাইল দাও।"],
  generic: ["Something went wrong. Please try again.", "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো।"],
  offline: ["No connection. Check your internet and try again.", "ইন্টারনেট সংযোগ নেই। আবার চেষ্টা করো।"]
};
const SERVER = {
  duplicate_application: ["You already sent this application and it is waiting for review. See its status above.", "এই আবেদনটি আগেই জমা আছে এবং যাচাইয়ের অপেক্ষায়। ওপরে অবস্থা দেখো।"],
  duplicate_transaction: ["This Transaction ID was already submitted. Please check it.", "এই ট্রানজেকশন আইডি আগেই জমা হয়েছে। আবার দেখে নাও।"],
  too_many: ["Many applications were sent from this account today. Please try again tomorrow or message us on WhatsApp.", "আজ এই অ্যাকাউন্ট থেকে অনেক আবেদন হয়েছে। কাল আবার চেষ্টা করো বা হোয়াটসঅ্যাপে লেখো।"],
  payment_already_submitted: ["A payment for this application is already waiting for verification.", "এই আবেদনের পেমেন্ট আগেই যাচাইয়ের অপেক্ষায় আছে।"],
  payment_not_expected: ["This application does not need a payment right now.", "এই আবেদনের জন্য এখন পেমেন্ট লাগবে না।"],
  invalid_payment_method: ["This payment method is not available now. Please choose another.", "এই পেমেন্ট মাধ্যমটি এখন চালু নেই। অন্যটি বেছে নাও।"],
  not_signed_in: ["Your session has ended. Please sign in again.", "তোমার সেশন শেষ হয়েছে। আবার সাইন ইন করো।"],
  receipt_upload: ["The receipt could not be uploaded. Remove it or try again.", "রসিদ আপলোড হয়নি। রসিদ বাদ দাও বা আবার চেষ্টা করো।"]
};
const FIELD = { student_name: ["sn", "name"], student_phone: ["sp", "phone"], guardian_name: ["gn", "name"], guardian_phone: ["gp", "phone"], email: ["em", "email"], school: ["sc", "school"], class_label: ["cl", "class"], area: ["ar", "area"], heard_from: ["hf", "heard"], heard_other: ["ho", "other"], category_key: ["ca", "category"] };
const PAYFIELD = { invalid_sender_number: ["ps", "sender"], invalid_transaction_id: ["pt", "trx"], invalid_amount: ["pa", "amount"], invalid_receipt: ["pr", "receipt"] };

const HEARD = [["Wall Paint", "দেয়াল লিখন"], ["Poster", "পোস্টার"], ["Leaflet", "লিফলেট"], ["Banner", "ব্যানার"], ["Friend", "বন্ধু"], ["Others", "অন্যান্য"]];
const CLASSES = [5, 6, 7, 8, 9, 10, 11, 12].map(n => "Class " + n);
const BN_DIGIT = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const STATUS = {
  submitted: ["⏳", "Submitted · waiting for review", "জমা হয়েছে · যাচাইয়ের অপেক্ষায়"],
  under_review: ["🔎", "Under review", "যাচাই চলছে"],
  payment_pending: ["💳", "Payment needed", "পেমেন্ট বাকি"],
  needs_info: ["✏️", "More information needed", "আরও তথ্য প্রয়োজন"],
  approved: ["✓", "Approved", "অনুমোদিত"],
  rejected: ["✕", "Not approved", "অনুমোদিত হয়নি"]
};
const PAYSTATUS = { pending: ["Payment pending verification", "পেমেন্ট যাচাইয়ের অপেক্ষায়"], verified: ["Payment verified", "পেমেন্ট যাচাই হয়েছে"], rejected: ["Payment not accepted. Please send it again.", "পেমেন্ট গৃহীত হয়নি। আবার পাঠাও।"] };

/* ---------- state ---------- */
const S = { site: null, mine: null, intent: null, editing: false };
const payCfg = () => {
  const c = S.site.enroll || {}, m = c.methods || {};
  const methods = ["bKash", "Nagad", "Rocket"].filter(k => m[k] && m[k].enabled && phone11(m[k].number)).map(k => ({ key: k, number: phone11(m[k].number) }));
  return { required: c.require_payment !== false && methods.length > 0, methods, receipt: !!c.receipt_enabled, instructions: [c.instructions_en, c.instructions_bn] };
};
const categories = () => (S.site.cats.items || []).filter(c => c.visible !== false && /^[\w-]+$/.test(c.key || "") && (c.en || c.bn));

/* ---------- Supabase Auth ---------- */
async function authCall(path, body, method = "POST", token) {
  let r;
  try {
    r = await nfetch(SB + "/auth/v1/" + path, { method, headers: Object.assign({ apikey: KEY, "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}), body: JSON.stringify(body) }, path === "signup" ? 1 : 2);
  } catch (e) { throw { code: "network" }; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: String(j.error_code || j.code || r.status), text: j.msg || j.message || j.error_description || "" };
  return j;
}
function authMessage(err) {
  const c = (err.code || "") + " " + (err.text || "");
  if (/invalid_credentials|Invalid login/i.test(c)) return ["Phone number or password is incorrect.", "ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়।"];
  if (/user_already_exists|phone_exists|already registered/i.test(c)) return ["An account with this phone number already exists. Please sign in.", "এই নম্বরে আগেই অ্যাকাউন্ট আছে। সাইন ইন করো।"];
  if (/weak_password|Password should|same_password/i.test(c)) return ["Please choose a stronger, different password.", "আরও শক্ত ও ভিন্ন একটি পাসওয়ার্ড দাও।"];
  if (/rate_limit|429|too many/i.test(c)) return ["Too many attempts. Please wait a few minutes and try again.", "অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করো।"];
  if (/provider_disabled|signup_disabled|not allowed|disabled|sms|confirmation_required|phone_not_confirmed|otp/i.test(c)) return ["Phone sign-in is not available right now. Please message us on WhatsApp.", "ফোন দিয়ে সাইন ইন এখন চালু নেই। হোয়াটসঅ্যাপে আমাদের লেখো।"];
  if (/network/.test(c)) return MSG.offline;
  return MSG.generic;
}
async function afterAuth(j) {
  if (!j.access_token) throw { code: "confirmation_required" };
  keepSession(j);
  try { return await rest("rpc/ensure_profile", { m: "POST", b: {} }); } catch (e) { return {}; }
}
async function signOut() {
  const s = sess();
  dropSession();
  if (s) fetch(SB + "/auth/v1/logout", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + s.access_token } }).catch(() => { });
  S.mine = null;
  paintHeader(); renderPanel();
  window.EV.toast(R.dataset.l === "bn" ? "সাইন আউট হয়েছে।" : "Signed out.", 2500);
}

/* ---------- sign-in / create-account dialog ---------- */
const pwField = (id, label, auto) => `<div class="f" id="w-${id}"><label for="${id}">${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required><button type="button" class="pw-eye" data-eye="${id}" aria-pressed="false">${L("Show", "দেখাও")}</button></div><span class="er" id="${id}-er" aria-live="polite"></span></div>`;
const loginField = (id, value = "") => `<div class="f" id="w-${id}"><label for="${id}">${L("Phone number", "ফোন নম্বর")}</label><input id="${id}" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="01XXXXXXXXX" value="${E(value)}" required><small class="fh">${L("Did the centre give you a username? You can type that here.", "কেন্দ্র ইউজারনেম দিয়ে থাকলে এখানে সেটিও লিখতে পারো।")}</small><span class="er" id="${id}-er" aria-live="polite"></span></div>`;
const phoneField = (id, value = "") => `<div class="f" id="w-${id}"><label for="${id}">${L("Phone number", "ফোন নম্বর")}</label><input id="${id}" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" value="${E(value)}" required><span class="er" id="${id}-er" aria-live="polite"></span></div>`;
function setErr(scope, id, pair) {
  const w = scope.querySelector("#w-" + id), i = scope.querySelector("#" + id), er = scope.querySelector("#" + id + "-er");
  if (!w) return;
  w.classList.toggle("bad", !!pair);
  if (er) er.innerHTML = pair ? M(pair) : "";
  if (i) { i.setAttribute("aria-invalid", String(!!pair)); if (er) i.setAttribute("aria-describedby", id + "-er"); }
}

export function openAuth(mode = "signin", reason = false) {
  document.querySelectorAll("dialog.authm").forEach(d => { d.close(); d.remove(); });
  const d = document.createElement("dialog");
  d.className = "authm"; d.setAttribute("data-db", ""); d.setAttribute("aria-labelledby", "au-title");
  document.body.append(d);
  const view = m => {
    mode = m;
    const tabs = m === "signin" || m === "signup";
    d.innerHTML = `<div class="au-in"><button type="button" class="ib au-x" data-au-close aria-label="Close · বন্ধ করুন">✕</button>
<h2 id="au-title">${m === "signup" ? L("Create account", "অ্যাকাউন্ট খোলো") : m === "forgot" ? L("Forgot password", "পাসওয়ার্ড ভুলে গেছ") : m === "newpw" ? L("Choose a new password", "নতুন পাসওয়ার্ড দাও") : L("Sign in", "সাইন ইন")}</h2>
${reason && tabs ? `<p class="au-why" role="note">${L("You must log in or create an account to proceed.", "এগোতে হলে লগ ইন করো অথবা নতুন অ্যাকাউন্ট খোলো।")}</p>` : ""}
${tabs ? `<div class="au-tabs"><button type="button" data-au="signin" aria-pressed="${m === "signin"}">${L("Sign In", "সাইন ইন")}</button><button type="button" data-au="signup" aria-pressed="${m === "signup"}">${L("Create Account", "অ্যাকাউন্ট খোলো")}</button></div>` : ""}
<form novalidate class="au-form">${m === "signin" ? loginField("au-ph") + pwField("au-pw", L("Password", "পাসওয়ার্ড"), "current-password")
        : m === "signup" ? phoneField("au-ph") + pwField("au-pw", L("Password", "পাসওয়ার্ড"), "new-password") + `<small class="fh">${M(MSG.pw)}</small>` + pwField("au-pw2", L("Confirm password", "পাসওয়ার্ড আবার লেখো"), "new-password")
          : m === "forgot" ? `<p class="fh">${L("Our team will check your request and contact you on this number with a temporary password.", "আমাদের টিম অনুরোধটি দেখে এই নম্বরে তোমাকে একটি অস্থায়ী পাসওয়ার্ড জানাবে।")}</p>` + phoneField("au-ph")
            : `<p class="fh">${L("You signed in with a temporary password. Please choose your own now.", "তুমি অস্থায়ী পাসওয়ার্ড দিয়ে ঢুকেছ। এখন নিজের পাসওয়ার্ড দাও।")}</p>` + pwField("au-pw", L("New password", "নতুন পাসওয়ার্ড"), "new-password") + `<small class="fh">${M(MSG.pw)}</small>` + pwField("au-pw2", L("Confirm new password", "নতুন পাসওয়ার্ড আবার লেখো"), "new-password")}
<p class="en-err" role="alert" id="au-msg"></p>
<button class="btn g au-go" type="submit">${m === "signup" ? L("Create Account", "অ্যাকাউন্ট খোলো") : m === "forgot" ? L("Send request", "অনুরোধ পাঠাও") : m === "newpw" ? L("Save password", "পাসওয়ার্ড সংরক্ষণ") : L("Sign In", "সাইন ইন")}</button></form>
${m === "signin" ? `<p class="au-foot"><button type="button" class="linkbtn" data-au="forgot">${L("Forgot password?", "পাসওয়ার্ড ভুলে গেছ?")}</button></p>` : m === "forgot" ? `<p class="au-foot"><button type="button" class="linkbtn" data-au="signin">${L("Back to sign in", "সাইন ইনে ফিরে যাও")}</button></p>` : ""}</div>`;
    const first = d.querySelector("input");
    setTimeout(() => first && first.focus(), 30);
  };
  view(mode);
  const close = () => { d.close(); d.remove(); };
  d.addEventListener("cancel", e => { if (mode === "newpw") e.preventDefault(); else { e.preventDefault(); close(); } });
  d.addEventListener("click", e => {
    if (e.target.closest("[data-au-close]")) { if (mode !== "newpw") close(); return; }
    const sw = e.target.closest("[data-au]");
    if (sw) { const ph = d.querySelector("#au-ph"); const keep = ph && ph.value; view(sw.dataset.au); if (keep && d.querySelector("#au-ph")) d.querySelector("#au-ph").value = keep; return; }
    const eye = e.target.closest("[data-eye]");
    if (eye) { const i = d.querySelector("#" + eye.dataset.eye), show = i.type === "password"; i.type = show ? "text" : "password"; eye.setAttribute("aria-pressed", String(show)); eye.innerHTML = show ? L("Hide", "লুকাও") : L("Show", "দেখাও"); }
  });
  d.addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = f.querySelector("#au-msg"), go = f.querySelector(".au-go");
    const val = id => (f.querySelector("#" + id) || {}).value || "";
    const p = phone11(val("au-ph")), pw = val("au-pw"), pw2 = val("au-pw2");
    let ok = true;
    msg.innerHTML = "";
    const who = mode === "signin" ? loginIdentity(val("au-ph")) : p ? { phone: "+88" + p } : null;
    if (mode !== "newpw") { setErr(f, "au-ph", who ? null : MSG.phone); ok = ok && !!who; }
    if (mode === "signin") { setErr(f, "au-pw", pw ? null : MSG.pw); ok = ok && !!pw; }
    if (mode === "signup" || mode === "newpw") {
      setErr(f, "au-pw", goodPassword(pw) ? null : MSG.pw); setErr(f, "au-pw2", pw2 === pw ? null : MSG.match);
      ok = ok && goodPassword(pw) && pw2 === pw;
    }
    if (!ok) { const bad = f.querySelector("[aria-invalid=true]"); bad && bad.focus(); return; }
    go.disabled = true;
    try {
      if (mode === "forgot") {
        await rest("password_requests", { m: "POST", pr: "return=minimal", b: { username: p, phone: p } });
        f.innerHTML = `<p class="au-done" role="status">${L("Request sent. Our team will contact you on " + p + ". You can close this window.", "অনুরোধ পাঠানো হয়েছে। আমাদের টিম " + p + " নম্বরে যোগাযোগ করবে। এখন জানালাটি বন্ধ করতে পারো।")}</p>`;
        return;
      }
      if (mode === "newpw") {
        await authCall("user", { password: pw }, "PUT", sess().access_token);
        await rest("rpc/password_changed", { m: "POST", b: {} });
        close(); authed(); return;
      }
      const j = await authCall(mode === "signup" ? "signup" : "token?grant_type=password", Object.assign({ password: pw }, who));
      const profile = await afterAuth(j);
      if (profile && profile.must_change_password) { view("newpw"); return; }
      close(); authed();
    } catch (err) {
      go.disabled = false;
      msg.innerHTML = M(mode === "forgot" ? (/too_many/.test(serverCode(err)) ? ["A request for this number was already sent. Please wait for our call.", "এই নম্বরের অনুরোধ আগেই পাঠানো হয়েছে। আমাদের ফোনের অপেক্ষা করো।"] : MSG.generic) : authMessage(err));
    }
  });
  d.showModal();
  return d;
}

/* signed in: go back to what the visitor wanted to do */
function authed() {
  paintHeader();
  window.EV.toast(R.dataset.l === "bn" ? "সাইন ইন হয়েছে।" : "You are signed in.", 2500);
  const intent = takeIntent();
  renderPanel(intent ? { form: intent } : {}).then(() => scrollToPanel(!!intent));
}
const takeIntent = () => { const i = S.intent || (() => { try { return JSON.parse(sessionStorage.getItem("ev-intent")); } catch (e) { return null; } })(); S.intent = null; try { sessionStorage.removeItem("ev-intent"); } catch (e) { } return i; };
function scrollToPanel(toForm) {
  const t = toForm ? $("#enf") || $("#enrol") : $("#enrol");
  if (!t) return;
  t.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  if (toForm) { const first = $("#enf input:not([type=radio]):not([disabled]),#enf select"); setTimeout(() => first && first.focus({ preventScroll: true }), reduced() ? 0 : 500); }
}

/* ---------- header and menu controls ---------- */
function paintHeader() {
  const s = sess(), slot = $("#authslot");
  if (slot) slot.innerHTML = s ? `<a class="ib hx" href="#orient" data-mine>${L("My account", "আমার অ্যাকাউন্ট")}</a>` : `<button type="button" class="ib hx" data-auth="signin">${L("Sign in", "সাইন ইন")}</button>`;
  const drl = $("#drl");
  if (!drl) return;
  let box = $("#drauth");
  if (!box) { box = document.createElement("div"); box.id = "drauth"; drl.prepend(box); }
  const enrolled = S.mine && S.mine.apps.some(a => a.kind === "class" && a.status === "approved");
  box.innerHTML = s ? `<a href="#orient" data-mine>${L("My applications", "আমার আবেদন")}</a>${enrolled ? `<a href="portal.html">${L("Student portal", "স্টুডেন্ট পোর্টাল")}</a>` : ""}<a href="#" data-signout>${L("Sign out", "সাইন আউট")}</a>`
    : `<a href="#" data-auth="signin">${L("Sign in", "সাইন ইন")}</a><a href="#" data-auth="signup">${L("Create account", "অ্যাকাউন্ট খোলো")}</a>`;
}

/* ---------- enrollment panel ---------- */
const lockHtml = () => `<div class="en-lock"><div class="en-lockic" aria-hidden="true"><svg viewBox="0 0 24 24" class="ic"><path d="M6 10V8a6 6 0 0 1 12 0v2M5 10h14v11H5zM12 14v3"/></svg></div>
<h3>${L("You must log in or create an account to proceed.", "এগোতে হলে লগ ইন করো অথবা নতুন অ্যাকাউন্ট খোলো।")}</h3>
<p class="fh">${L("You only need a phone number and a password. Sharing the website does not need an account.", "শুধু একটি ফোন নম্বর ও পাসওয়ার্ড লাগবে। ওয়েবসাইট শেয়ার করতে অ্যাকাউন্ট লাগে না।")}</p>
<div class="en-btns"><button type="button" class="btn g" data-auth="signin">${L("Sign In", "সাইন ইন")}</button><button type="button" class="btn o" data-auth="signup">${L("Create Account", "অ্যাকাউন্ট খোলো")}</button></div></div>`;

async function loadMine() {
  const [apps, pays] = await Promise.all([
    rest("enrollment_applications?select=*&order=created_at.desc"),
    rest("enrollment_payments?select=id,application_id,method,transaction_id,amount,status,created_at&order=created_at.desc")
  ]);
  let info = {};
  if (apps.length) { try { (await rest("centre_info?select=key,value")).forEach(r => info[r.key] = r.value || {}); } catch (e) { } }
  return { apps: apps || [], pays: pays || [], info };
}

const barHtml = () => `<div class="en-bar"><span>${L("Signed in as", "সাইন ইন:")} <b>${E(myName() || "—")}</b></span><button type="button" class="linkbtn" data-signout>${L("Sign out", "সাইন আউট")}</button></div>`;
export async function renderPanel(opts = {}) {
  const box = $("#enrol");
  if (!box) return;
  if (!sess()) { box.innerHTML = lockHtml(); return; }
  if (opts.done) { box.innerHTML = barHtml() + doneHtml(opts.done); const c = $(".cf", box); c && c.focus({ preventScroll: true }); return; }
  box.innerHTML = `<p class="fh" role="status">${L("Loading your account…", "তোমার অ্যাকাউন্ট লোড হচ্ছে…")}</p>`;
  try { S.mine = await loadMine(); }
  catch (e) {
    if (isAuthError(e)) { dropSession(); paintHeader(); box.innerHTML = lockHtml(); return; }
    if (isNet(e)) { box.innerHTML = `<p class="en-err" role="alert">${M(MSG.offline)}</p><p><button type="button" class="btn o" data-reload>${L("Try again", "আবার চেষ্টা করো")}</button></p>`; return; }
    S.mine = { apps: [], pays: [], info: {} };   /* the server answered with an error, so the connection is fine: still show the form */
  }
  paintHeader();
  const { apps } = S.mine, showForm = opts.form || !apps.length;
  box.innerHTML = `${barHtml()}
${appsHtml()}${showForm ? formHtml(opts.form || {}) : `<p class="en-new"><button type="button" class="btn g" data-new>${L("Start a new application", "নতুন আবেদন শুরু করো")}</button></p>`}`;
}

/* ---------- application status ---------- */
const catName = key => { const c = categories().find(x => x.key === key) || (S.site.cats.items || []).find(x => x.key === key); return c ? LD(c.en, c.bn) : ""; };
const venueHtml = (v, title) => {
  if (!v || !(v.name || v.location_en || v.location_bn || httpUrl(v.map_url))) return "";
  return `<div class="cf-venue"><b>${title}</b><p>${LD(v.name || "Eduverse Excellence", v.name || "Eduverse Excellence")}</p>${v.location_en || v.location_bn ? `<p>${LD(v.location_en, v.location_bn)}</p>` : ""}${httpUrl(v.map_url) ? `<a class="btn o s" href="${E(v.map_url)}" target="_blank" rel="noopener">${L("Open the map", "ম্যাপ খোলো")}</a>` : ""}</div>`;
};
function appsHtml() {
  const { apps, pays, info } = S.mine;
  if (!apps.length) return "";
  return `<div class="en-apps"><h3>${L("Your applications", "তোমার আবেদন")}</h3>${apps.map(a => {
    const st = STATUS[a.status] || STATUS.submitted, enrolled = a.kind === "class" && a.status === "approved";
    const mine = pays.filter(p => p.application_id === a.id), last = mine[0];
    const next = (Array.isArray(a.next_classes) ? a.next_classes : []).filter(x => x && (x.date || x.time || x.subject)).slice(0, 2);
    return `<article class="en-app" data-app="${a.id}"><div class="en-app-h"><h4>${a.kind === "orientation" ? L("Free orientation", "ফ্রি ওরিয়েন্টেশন") : L("Class enrollment", "ক্লাসে ভর্তি")}${a.category_key ? ` · ${catName(a.category_key)}` : ""}</h4>
<span class="st-chip st-${a.status}"><span aria-hidden="true">${st[0]}</span>${enrolled ? L("You are enrolled", "তুমি ভর্তি হয়েছ") : L(st[1], st[2])}</span></div>
<p class="fh">${E(a.student_name)} · ${E(a.application_number)}${a.offering ? " · " + E(a.offering) : ""}</p>
${last ? `<p class="en-paid">${M(PAYSTATUS[last.status] || PAYSTATUS.pending)} · ${E(last.method)} · ${E(last.transaction_id)}</p>` : ""}
${a.admin_message ? `<p class="en-msg"><b>${L("Message from our team", "আমাদের টিমের বার্তা")}:</b> ${E(a.admin_message)}</p>` : ""}
${enrolled ? `<div class="en-enrolled"><p><b>${L("Welcome to Eduverse Excellence!", "এডুভার্স এক্সিলেন্সে স্বাগতম!")}</b></p><p>${L("Class", "শ্রেণি")}: <b>${E(a.assigned_class)}</b> · ${L("Shift", "শিফট")}: <b>${E(a.shift)}</b></p>
${next.length ? `<p>${L("Next classes", "পরের ক্লাস")}:</p><ul class="ticks">${next.map(x => `<li>${E([x.date, x.time, x.subject].filter(Boolean).join(" · "))}</li>`).join("")}</ul>` : ""}
${venueHtml(info.centre_location, L("Your centre", "তোমার কেন্দ্র"))}<p><a class="btn g s" href="portal.html">${L("Open the student portal", "স্টুডেন্ট পোর্টাল খোলো")}</a></p></div>` : ""}
${a.kind === "orientation" && a.status === "approved" ? `<p class="en-enrolled">${L("Your orientation seat is confirmed.", "তোমার ওরিয়েন্টেশনের আসন নিশ্চিত হয়েছে।")}</p>${venueHtml(info.orientation_venue, L("Orientation venue", "ওরিয়েন্টেশনের স্থান"))}` : ""}
${a.status === "payment_pending" && payCfg().methods.length ? `<form class="en-payform" data-payapp="${a.id}" novalidate>${payHtml("pp" + a.id.slice(0, 8))}<p class="en-err" role="alert"></p><button type="submit" class="btn g">${L("Submit payment", "পেমেন্ট জমা দাও")}</button></form>` : ""}
${a.status === "payment_pending" && !payCfg().methods.length ? `<p class="fh">${L("Our team will contact you about payment.", "পেমেন্টের বিষয়ে আমাদের টিম তোমার সঙ্গে যোগাযোগ করবে।")}</p>` : ""}
${a.status === "needs_info" ? `<p><button type="button" class="btn o s" data-update="${a.id}">${L("Update and send again", "তথ্য ঠিক করে আবার পাঠাও")}</button></p>` : ""}</article>`;
  }).join("")}</div>`;
}

/* ---------- the application form ---------- */
const fld = (id, label, input, o = {}) => `<div class="f${o.wide ? " wide" : ""}" id="w-${id}" ${o.hidden ? "hidden" : ""}><label for="${id}">${label}${o.opt ? ` <small>${L("(optional)", "(ঐচ্ছিক)")}</small>` : " *"}</label>${input}${o.hint ? `<small class="fh">${o.hint}</small>` : ""}<span class="er" id="${id}-er" aria-live="polite"></span></div>`;
const txt = (id, v, a = "") => `<input id="${id}" value="${E(v || "")}" ${a}>`;

function payHtml(px) {
  const pc = payCfg();
  const ins = pc.instructions[0] || pc.instructions[1] ? LD(pc.instructions[0], pc.instructions[1])
    : L("Use “Send Money” in your bKash, Nagad or Rocket app to send the amount to the number below. Then write the number you sent from and the Transaction ID from the confirmation message.", "বিকাশ, নগদ বা রকেট অ্যাপের “সেন্ড মানি” দিয়ে নিচের নম্বরে টাকা পাঠাও। তারপর যে নম্বর থেকে পাঠিয়েছ সেটি ও কনফার্মেশন মেসেজের ট্রানজেকশন আইডি লেখো।");
  return `<fieldset class="en-pay" id="${px}"><legend>${L("Payment", "পেমেন্ট")}</legend><p class="fh">${ins}</p>
<div class="f" id="w-${px}-pm"><span class="flabel" id="${px}-pml">${L("Payment method", "পেমেন্ট মাধ্যম")} *</span><div class="en-opts" role="radiogroup" aria-labelledby="${px}-pml">${pc.methods.map(m => `<label class="en-opt"><input type="radio" name="${px}-pm" value="${m.key}" data-num="${m.number}"><span><b>${m.key}</b><small>${E(m.number)}</small></span></label>`).join("")}</div><span class="er" id="${px}-pm-er" aria-live="polite"></span></div>
<div class="en-to" data-to hidden><span>${L("Send money to", "টাকা পাঠাও এই নম্বরে")} <b class="num" data-num></b> <small data-mname></small></span><button type="button" class="btn o s" data-copy-num>${L("Copy number", "নম্বর কপি")}</button></div>
<div class="fg">${fld(px + "-ps", L("Number you sent money from", "যে নম্বর থেকে টাকা পাঠিয়েছ"), txt(px + "-ps", "", 'type="tel" inputmode="tel" placeholder="01XXXXXXXXX" autocomplete="off"'))}
${fld(px + "-pt", L("Transaction ID", "ট্রানজেকশন আইডি"), txt(px + "-pt", "", 'autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="8N7A6D5C4B"'))}
${fld(px + "-pa", L("Amount sent (taka)", "পাঠানো টাকার পরিমাণ"), txt(px + "-pa", "", 'type="text" inputmode="decimal" placeholder="0"'), { opt: true })}
${pc.receipt ? fld(px + "-pr", L("Screenshot or receipt", "স্ক্রিনশট বা রসিদ"), `<input id="${px}-pr" type="file" accept="image/jpeg,image/png,image/webp,application/pdf">`, { opt: true, wide: true }) : ""}</div>
<p class="en-note">${L("Your payment stays “Pending verification” until our team checks it. Sending this form does not mean the payment is verified.", "আমাদের টিম যাচাই না করা পর্যন্ত পেমেন্ট “যাচাইয়ের অপেক্ষায়” থাকবে। ফর্ম পাঠানো মানেই পেমেন্ট যাচাই হয়ে যাওয়া নয়।")}</p></fieldset>`;
}

function offeringControl(catKey, value) {
  const c = categories().find(x => x.key === catKey);
  const courses = c ? (c.courses || []).map(s => S.site.courses.find(k => k.slug === s)).filter(Boolean) : [];
  if (!courses.length) return txt("ef-of", value, `placeholder="${E(R.dataset.l === "bn" ? "যেমন: গণিত, পদার্থবিজ্ঞান" : "For example: Math, Physics")}" maxlength="300"`);
  const names = courses.map(k => k.name_en);
  return `<select id="ef-of"><option value="">${R.dataset.l === "bn" ? "এখনো ঠিক করিনি · সাহায্য চাই" : "Not sure yet · help me choose"}</option>${courses.map(k => `<option value="${E(k.name_en)}" ${k.name_en === value ? "selected" : ""}>${E(R.dataset.l === "bn" && k.name_bn ? k.name_bn + " · " + k.name_en : k.name_en)}</option>`).join("")}${value && !names.includes(value) ? `<option selected value="${E(value)}">${E(value)}</option>` : ""}</select>`;
}

function formHtml(v) {
  const on = orientationState(S.site.orient).on, cats = categories();
  const kind = v.kind === "class" || !on ? "class" : "orientation";
  const cat = v.category || "";
  const catObj = cats.find(c => c.key === cat);
  const firstClass = catObj ? String(catObj.classes || "").split(",")[0].trim() : "";
  const cl = v.class_label || (CLASSES.includes(firstClass) ? firstClass : "");
  const livePay = v.appId && S.mine && S.mine.pays.some(p => p.application_id === v.appId && p.status !== "rejected");
  const heard = v.heard_from || "";
  return `<form id="enf" class="en-form" novalidate data-update-of="${E(v.appId || "")}" data-live-pay="${livePay ? 1 : ""}">
<h3>${v.appId ? L("Update your application", "আবেদন হালনাগাদ করো") : L("Application form", "আবেদন ফর্ম")}</h3>
<fieldset class="en-set"><legend>${L("What are you applying for?", "কিসের জন্য আবেদন করছ?")} *</legend><div class="en-opts">
<label class="en-opt"><input type="radio" name="kind" value="orientation" ${kind === "orientation" ? "checked" : ""} ${on ? "" : "disabled"}><span><b>${L("Free orientation", "ফ্রি ওরিয়েন্টেশন")}</b><small>${on ? L("No payment needed", "কোনো পেমেন্ট লাগবে না") : LD(S.site.orient.closed_en, S.site.orient.closed_bn)}</small></span></label>
<label class="en-opt"><input type="radio" name="kind" value="class" ${kind === "class" ? "checked" : ""} ${cats.length ? "" : "disabled"}><span><b>${L("Class enrollment", "ক্লাসে ভর্তি")}</b><small>${L("Join a class", "ক্লাসে যোগ দাও")}</small></span></label></div></fieldset>
<div class="fg">
${fld("ef-ca", L("Class category", "শ্রেণির ধরন"), `<select id="ef-ca"><option value="">${R.dataset.l === "bn" ? "বেছে নাও" : "Choose"}</option>${cats.map(c => `<option value="${c.key}" ${c.key === cat ? "selected" : ""}>${E(R.dataset.l === "bn" ? c.bn || c.en : c.en || c.bn)}</option>`).join("")}</select>`, { hidden: kind !== "class" })}
${fld("ef-of", L("Course or subjects", "কোর্স বা বিষয়"), offeringControl(cat, v.offering), { opt: true, hidden: kind !== "class" })}
${fld("ef-sn", L("Student’s full name", "শিক্ষার্থীর পুরো নাম"), txt("ef-sn", v.student_name, 'autocomplete="name" maxlength="120"'))}
${fld("ef-sp", L("Student’s phone number", "শিক্ষার্থীর ফোন নম্বর"), txt("ef-sp", v.student_phone || myPhone(), 'type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX"'))}
${fld("ef-gn", L("Guardian’s full name", "অভিভাবকের পুরো নাম"), txt("ef-gn", v.guardian_name, 'autocomplete="off" maxlength="120"'))}
${fld("ef-gp", L("Guardian’s phone number", "অভিভাবকের ফোন নম্বর"), txt("ef-gp", v.guardian_phone, 'type="tel" inputmode="tel" autocomplete="off" placeholder="01XXXXXXXXX"'))}
${fld("ef-em", L("Gmail / email address", "জিমেইল / ইমেইল ঠিকানা"), txt("ef-em", v.email, 'type="email" inputmode="email" autocomplete="email" placeholder="name@gmail.com" maxlength="200"'))}
${fld("ef-sc", L("School / college name", "স্কুল / কলেজের নাম"), txt("ef-sc", v.school, 'autocomplete="off" maxlength="200"'))}
${fld("ef-cl", L("Class", "শ্রেণি"), `<select id="ef-cl"><option value="">${R.dataset.l === "bn" ? "বেছে নাও" : "Choose"}</option>${CLASSES.map(c => `<option value="${c}" ${c === cl ? "selected" : ""}>${R.dataset.l === "bn" ? BN_DIGIT(c.replace("Class ", "")) + " শ্রেণি" : c}</option>`).join("")}</select>`)}
${fld("ef-ar", L("Where will you be coming from?", "তুমি কোন এলাকা থেকে আসবে?"), txt("ef-ar", v.area, `maxlength="160" placeholder="${E(R.dataset.l === "bn" ? "যেমন: মিরপুর, উত্তরা, ধানমন্ডি" : "For example: Mirpur, Uttara, Dhanmondi")}"`), { hint: L("Your current area or locality", "তোমার বর্তমান এলাকা") })}
</div>
<div class="f en-heard" id="w-ef-hf"><span class="flabel" id="ef-hfl">${L("How did you hear about us?", "আমাদের কথা কীভাবে জানলে?")} *</span><div class="chips" role="radiogroup" aria-labelledby="ef-hfl">${HEARD.map(h => `<label class="en-opt"><input type="radio" name="ef-hf" value="${h[0]}" ${heard === h[0] ? "checked" : ""}><span>${L(h[0], h[1])}</span></label>`).join("")}</div><span class="er" id="ef-hf-er" aria-live="polite"></span></div>
<div class="f en-other" id="w-ef-ho" ${heard === "Others" ? "" : "hidden"}><label for="ef-ho">${L("Where did you hear about Eduverse?", "এডুভার্সের কথা কোথায় জানলে?")} *</label><div class="bubble"><input id="ef-ho" value="${E(v.heard_other || "")}" maxlength="300" placeholder="${E(R.dataset.l === "bn" ? "এখানে লেখো…" : "Type here…")}"></div><span class="er" id="ef-ho-er" aria-live="polite"></span></div>
<div data-payslot>${paySlotHtml(kind, livePay)}</div>
<p class="en-err" role="alert" id="enf-msg"></p>
<button type="submit" class="btn g en-submit">${v.appId ? L("Send again", "আবার পাঠাও") : L("Submit application", "আবেদন জমা দাও")}</button>
${S.mine && S.mine.apps.length ? `<p class="en-cancel"><button type="button" class="linkbtn" data-cancel-form>${L("Cancel", "বাতিল")}</button></p>` : ""}</form>`;
}
function paySlotHtml(kind, livePay) {
  if (kind === "orientation") return `<p class="en-free">✓ ${L("No payment is needed for the free orientation.", "ফ্রি ওরিয়েন্টেশনের জন্য কোনো পেমেন্ট লাগবে না।")}</p>`;
  if (livePay) return `<p class="en-note">${L("Your payment is already with our team.", "তোমার পেমেন্টের তথ্য আমাদের টিমের কাছে আছে।")}</p>`;
  if (payCfg().required) return payHtml("pay");
  return `<p class="en-note">${L("Our team will tell you about fees and payment after reviewing your application.", "আবেদন দেখার পর আমাদের টিম ফি ও পেমেন্টের বিষয়ে জানাবে।")}</p>`;
}

/* read and check payment fields; returns null when there are errors */
async function readPayment(scope, px, check) {
  const g = id => (scope.querySelector("#" + px + "-" + id) || {}).value || "";
  const m = scope.querySelector(`input[name="${px}-pm"]:checked`);
  const sender = phone11(g("ps")), trx = g("pt").replace(/\s+/g, "").toUpperCase(), amount = g("pa").trim().replace(/,/g, "");
  const file = (scope.querySelector("#" + px + "-pr") || {}).files?.[0];
  const errs = {
    pm: m ? null : MSG.method, ps: sender ? null : MSG.sender, pt: /^[A-Z0-9]{6,30}$/.test(trx) ? null : MSG.trx,
    pa: !amount || /^\d{1,7}(\.\d{1,2})?$/.test(amount) ? null : MSG.amount,
    pr: !file || (/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type) && file.size <= 5242880) ? null : MSG.receipt
  };
  Object.entries(errs).forEach(([k, v]) => check(px + "-" + k, v));
  if (Object.values(errs).some(Boolean)) return null;
  return { method: m.value, sender_number: sender, transaction_id: trx, amount: amount || null, file };
}
async function uploadReceipt(file) {
  await rest("enrollment_applications?select=id&limit=1");          // refreshes an expired session first
  const s = sess(), name = s.user.id + "/" + Date.now() + "-" + file.name.replace(/[^\w.]/g, "_").slice(-60);
  const r = await fetch(SB + "/storage/v1/object/payment-receipts/" + name, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + s.access_token, "Content-Type": file.type }, body: file }).catch(() => null);
  if (!r || !r.ok) throw new Error("receipt_upload");
  return name;
}
const paymentBody = async p => { const b = { method: p.method, sender_number: p.sender_number, transaction_id: p.transaction_id, amount: p.amount }; if (p.file) b.receipt_path = await uploadReceipt(p.file); return b; };

function showServerError(form, err, px) {
  const code = serverCode(err), msg = form.querySelector(".en-err");
  const field = code.match(/^invalid_field:(\w+)/);
  const check = (id, pair) => setErr(form, id, pair);
  if (field && FIELD[field[1]]) { check("ef-" + FIELD[field[1]][0], MSG[FIELD[field[1]][1]]); msg.innerHTML = M(["Please check the highlighted field.", "চিহ্নিত ঘরটি দেখে নাও।"]); }
  else if (PAYFIELD[code]) { check(px + "-" + PAYFIELD[code][0], MSG[PAYFIELD[code][1]]); msg.innerHTML = M(["Please check the payment details.", "পেমেন্টের তথ্য দেখে নাও।"]); }
  else if (code === "orientation_closed") msg.innerHTML = LD(S.site.orient.closed_en, S.site.orient.closed_bn);
  else if (SERVER[code]) msg.innerHTML = M(SERVER[code]);
  else if (isNet(err) || /Failed to fetch|network/i.test(code)) msg.innerHTML = M(MSG.offline);
  else if (/PGRST20[25]|42P01|does not exist|Could not find|schema cache/i.test(code)) msg.innerHTML = M(["Enrollment is being set up. Please message us on WhatsApp 01405172842 to enroll now.", "এনরোলমেন্ট সেটআপ চলছে। এখনই এনরোল করতে হোয়াটসঅ্যাপে লেখো: 01405172842।"]);
  else msg.innerHTML = M(MSG.generic) + `<small class="fh"> (${E(String(code).slice(0, 110))})</small>`;
  if (code === "not_signed_in" || isAuthError(err)) { dropSession(); paintHeader(); }
  const bad = form.querySelector("[aria-invalid=true]"); if (bad) bad.focus();
}

async function submitForm(form) {
  const msg = form.querySelector("#enf-msg"), go = form.querySelector(".en-submit");
  const g = id => (form.querySelector("#" + id) || {}).value?.trim() || "";
  const kind = (form.querySelector('input[name="kind"]:checked') || {}).value || "";
  const heard = (form.querySelector('input[name="ef-hf"]:checked') || {}).value || "";
  const check = (id, pair) => setErr(form, id, pair);
  msg.innerHTML = "";
  const rules = [["ef-sn", g("ef-sn").length >= 2, "name"], ["ef-sp", !!phone11(g("ef-sp")), "phone"], ["ef-gn", g("ef-gn").length >= 2, "name"], ["ef-gp", !!phone11(g("ef-gp")), "phone"],
    ["ef-em", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g("ef-em")), "email"], ["ef-sc", g("ef-sc").length >= 2, "school"], ["ef-cl", !!g("ef-cl"), "class"], ["ef-ar", g("ef-ar").length >= 2, "area"],
    ["ef-hf", !!heard, "heard"], ["ef-ho", heard !== "Others" || g("ef-ho").length >= 2, "other"], ["ef-ca", kind !== "class" || !!g("ef-ca"), "category"]];
  rules.forEach(([id, ok, m]) => check(id, ok ? null : MSG[m]));
  let ok = rules.every(r => r[1]) && !!kind;
  const needPay = kind === "class" && !!form.querySelector("#pay");
  const pay = needPay ? await readPayment(form, "pay", check) : null;
  if (needPay && !pay) ok = false;
  if (!ok) { msg.innerHTML = M(["Please fix the highlighted fields.", "চিহ্নিত ঘরগুলো ঠিক করো।"]); const bad = form.querySelector("[aria-invalid=true]"); bad && bad.focus(); return; }
  const body = {
    kind, category_key: kind === "class" ? g("ef-ca") : null, offering: kind === "class" ? g("ef-of") : "Free orientation",
    student_name: g("ef-sn"), student_phone: phone11(g("ef-sp")), guardian_name: g("ef-gn"), guardian_phone: phone11(g("ef-gp")), email: g("ef-em").toLowerCase(),
    school: g("ef-sc"), class_label: g("ef-cl"), area: g("ef-ar"), heard_from: heard, heard_other: heard === "Others" ? g("ef-ho") : null
  };
  go.disabled = true; go.setAttribute("aria-busy", "true");
  try {
    if (pay) body.payment = await paymentBody(pay);
    const res = await rest("rpc/submit_application", { m: "POST", b: { p: body } });
    renderPanel({ done: Object.assign({}, res, { kind, category_key: body.category_key }) });
    scrollToPanel(false);
    loadMine().then(m => { S.mine = m; paintHeader(); }).catch(() => { });
  } catch (err) { go.disabled = false; go.removeAttribute("aria-busy"); showServerError(form, err, "pay"); }
}

async function submitLatePayment(form) {
  const px = form.querySelector(".en-pay").id, msg = form.querySelector(".en-err"), go = form.querySelector("[type=submit]");
  msg.innerHTML = "";
  const pay = await readPayment(form, px, (id, pair) => setErr(form, id, pair));
  if (!pay) return;
  go.disabled = true;
  try {
    await rest("rpc/submit_enrollment_payment", { m: "POST", b: { p_application: form.dataset.payapp, p: await paymentBody(pay) } });
    window.EV.toast(R.dataset.l === "bn" ? "পেমেন্টের তথ্য জমা হয়েছে। যাচাইয়ের অপেক্ষায়।" : "Payment sent. It is now pending verification.", 3500);
    renderPanel();
  } catch (err) { go.disabled = false; showServerError(form, err, px); }
}

/* ---------- confirmation and invite ---------- */
function doneHtml(r) {
  const o = S.site.orient, os = orientationState(o), orientation = r.kind === "orientation";
  const when = os.upcoming ? L(E([formatDate(o.date, "en"), o.time].filter(Boolean).join(" · ")), E([formatDate(o.date, "bn"), o.time].filter(Boolean).join(" · "))) : L("Our team will confirm the date and time with you.", "তারিখ ও সময় আমাদের টিম তোমাকে জানাবে।");
  const venue = S.mine && S.mine.info && S.mine.info.orientation_venue;
  return `<div class="cf" tabindex="-1" role="status" aria-live="polite">
<div class="cf-ic" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
<p class="cf-h" lang="bn">জীবনযুদ্ধে এক ধাপ এগিয়ে গেলে!</p>
<p class="cf-s" lang="bn">পড়াশোনার নতুন অ্যাডভেঞ্চারে তোমাকে স্বাগতম!</p>
<p>${(c => LD(c.confirm_en, c.confirm_bn))(orientation ? o : S.site.enroll)}</p>
<dl class="cf-d"><dt>${L("Application number", "আবেদন নম্বর")}</dt><dd>${E(r.application_number)}</dd>
<dt>${L("Status", "অবস্থা")}</dt><dd>${r.status === "payment_pending" ? L("Payment needed", "পেমেন্ট বাকি") : L("Submitted · waiting for our team’s review", "জমা হয়েছে · আমাদের টিমের যাচাইয়ের অপেক্ষায়")}</dd>
${r.payment_submitted ? `<dt>${L("Payment", "পেমেন্ট")}</dt><dd>${M(PAYSTATUS.pending)}</dd>` : ""}
${orientation ? `<dt>${L("Orientation", "ওরিয়েন্টেশন")}</dt><dd>${when}</dd>` : ""}</dl>
${venueHtml(venue, L("Orientation venue", "ওরিয়েন্টেশনের স্থান")) || `<div class="cf-venue"><b>Eduverse Excellence</b><p>${L("The venue and map details will be shared by our team.", "স্থান ও ম্যাপের বিস্তারিত আমাদের টিম জানাবে।")}</p></div>`}
<p class="cf-wait">${L("Please wait for our confirmation before you come. This does not yet mean you are approved or given a shift.", "আসার আগে আমাদের নিশ্চিতকরণের অপেক্ষা করো। এর মানে এখনই অনুমোদন বা শিফট দেওয়া হয়েছে এমন নয়।")}</p>
<p><button type="button" class="btn o s" data-mine-refresh>${L("See my applications", "আমার আবেদন দেখো")}</button></p></div>
<section class="inv" aria-labelledby="inv-h"><h3 id="inv-h">${L("Invite Your Friends!", "বন্ধুদের আমন্ত্রণ জানাও!")}</h3>
<p class="inv-bn" lang="bn">বন্ধুদেরও সঙ্গে নাও!</p><p class="inv-bn2" lang="bn">জীবনযুদ্ধটা হোক পরিচিত মানুষদের সাথে!</p>
<p>Share Eduverse Excellence with your friends and take the next step together.</p>
<div class="inv-act"><button type="button" class="btn o" data-copy-link>${L("Copy Website Link", "ওয়েবসাইটের লিংক কপি")}</button><button type="button" class="btn g" data-share>${L("Share Eduverse", "এডুভার্স শেয়ার করো")}</button></div>
<p class="inv-url">eduverse-bd.com</p></section>`;
}

/* ---------- wiring ---------- */
export function start(intent) {
  S.intent = intent;
  try { sessionStorage.setItem("ev-intent", JSON.stringify(intent)); } catch (e) { }
  if (!sess()) { openAuth("signin", true); return; }
  takeIntent();
  renderPanel({ form: intent }).then(() => scrollToPanel(true));
}

export function initEnroll(site, { editing = false } = {}) {
  S.site = site; S.editing = editing;
  const box = $("#enrol");
  paintHeader();
  if (editing) { if (box) box.innerHTML = lockHtml(); return { start: () => { } }; }

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-auth]");
    if (a) { e.preventDefault(); openAuth(a.dataset.auth, false); return; }
    if (e.target.closest("[data-signout]")) { e.preventDefault(); signOut(); return; }
    if (e.target.closest("[data-mine]")) { e.preventDefault(); renderPanel().then(() => scrollToPanel(false)); return; }
    const go = e.target.closest('a[href="#orient"]');
    if (go && !go.closest("#enrol")) { e.preventDefault(); start({ kind: "orientation" }); }
  });
  if (!box) return { start };
  box.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-new")) { renderPanel({ form: { kind: "orientation" } }).then(() => scrollToPanel(true)); }
    else if (b.hasAttribute("data-cancel-form") || b.hasAttribute("data-mine-refresh") || b.hasAttribute("data-reload")) { renderPanel().then(() => scrollToPanel(false)); }
    else if (b.hasAttribute("data-copy-link")) window.EV.copyLink();
    else if (b.hasAttribute("data-copy-num")) { const n = b.closest(".en-to").querySelector("[data-num]").textContent; const ok = await window.EV.copyText(n); window.EV.toast(ok ? (R.dataset.l === "bn" ? "নম্বর কপি হয়েছে।" : "Number copied.") : n, 2500); }
    else if (b.dataset.update) {
      const a = S.mine.apps.find(x => x.id === b.dataset.update);
      renderPanel({ form: { appId: a.id, kind: a.kind, category: a.category_key, offering: a.offering, student_name: a.student_name, student_phone: a.student_phone, guardian_name: a.guardian_name, guardian_phone: a.guardian_phone, email: a.email, school: a.school, class_label: a.class_label, area: a.area, heard_from: a.heard_from, heard_other: a.heard_other } }).then(() => scrollToPanel(true));
    }
  });
  box.addEventListener("change", e => {
    const t = e.target, form = t.closest("form");
    if (!form) return;
    if (t.name === "kind") {
      const cls = t.value === "class";
      form.querySelector("#w-ef-ca").hidden = form.querySelector("#w-ef-of").hidden = !cls;
      form.querySelector("[data-payslot]").innerHTML = paySlotHtml(t.value, !!form.dataset.livePay);
    }
    if (t.id === "ef-ca") {
      const w = form.querySelector("#w-ef-of"), old = form.querySelector("#ef-of");
      old.outerHTML = offeringControl(t.value, "");
      const c = categories().find(x => x.key === t.value), first = c ? String(c.classes || "").split(",")[0].trim() : "";
      if (CLASSES.includes(first) && !form.querySelector("#ef-cl").value) form.querySelector("#ef-cl").value = first;
      w.hidden = false;
    }
    if (t.name === "ef-hf") { const w = form.querySelector("#w-ef-ho"); w.hidden = t.value !== "Others"; if (!w.hidden) setTimeout(() => form.querySelector("#ef-ho").focus(), 30); }
    if (/-pm$/.test(t.name)) {
      const fs = t.closest(".en-pay"), to = fs.querySelector("[data-to]");
      to.hidden = false; to.querySelector("[data-num]").textContent = t.dataset.num; to.querySelector("[data-mname]").textContent = "(" + t.value + ")";
    }
    if (/^ef-|^pay-|^pp/.test(t.id || t.name || "")) setErr(form, t.type === "radio" ? t.name : t.id, null);
  });
  box.addEventListener("input", e => { const t = e.target; if (t.id && t.closest(".f.bad")) setErr(t.closest("form"), t.id, null); if (t.id && /-pt$/.test(t.id)) { const p = t.selectionStart; t.value = t.value.toUpperCase(); t.setSelectionRange(p, p); } });
  box.addEventListener("submit", e => { e.preventDefault(); if (e.target.id === "enf") submitForm(e.target); else if (e.target.dataset.payapp) submitLatePayment(e.target); });

  /* arrived from another page with #signin / #signup, or came back after signing in */
  const h = location.hash;
  if ((h === "#signin" || h === "#signup") && !sess()) { history.replaceState(null, "", location.pathname + location.search + "#orient"); openAuth(h.slice(1), false); renderPanel(); }
  else {
    let intent = null;
    if (sess()) intent = takeIntent();
    renderPanel(intent ? { form: intent } : {}).then(() => { if (intent || h === "#orient") scrollToPanel(!!intent); });
  }
  return { start };
}
