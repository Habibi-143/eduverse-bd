/* Eduverse Excellence · default content and rules shared by the public site and the admin panel.
   The public site and the admin editor both read from here, so Admin always shows what visitors see.
   A value saved in the "settings" table replaces the default with the same key. */

export const SHARE_URL = "https://eduverse-bd.com";
export const SHARE_TEXT = "Share Eduverse Excellence with your friends and take the next step together.";
export const CONTACT_PHONE = "01405172842";
export const WHATSAPP = "88" + CONTACT_PHONE;

export const DEFAULTS = {
  hero: {
    eyebrow_en: "Offline Academic Coaching · Savar, Dhaka", eyebrow_bn: "সরাসরি একাডেমিক কোচিং · সাভার, ঢাকা",
    title1_en: "Strong foundations.", title1_bn: "মজবুত ভিত্তি,",
    title2_en: "Brighter futures.", title2_bn: "উজ্জ্বল ভবিষ্যৎ।",
    tagline: "মেধার বিকাশে, শ্রেষ্ঠত্বের পথে।",
    text_en: "In-person classes for Classes 5–12. Enrolled students receive class updates and study resources from our team.",
    text_bn: "৫ম–১২শ শ্রেণির সরাসরি ক্লাস। ভর্তি শিক্ষার্থীরা আমাদের টিমের কাছ থেকে ক্লাসের খবর ও পড়ার উপকরণ পাবে।",
    orbit: "normal"
  },
  ticker: {
    on: true, paused: false, speed: 40, from: "", to: "",
    en: "Free orientation · welcome gifts · two free classes. Reserve your seat today.",
    bn: "ফ্রি ওরিয়েন্টেশন · স্বাগত উপহার · দুইটি ফ্রি ক্লাস। আজই সিট রিজার্ভ করুন।"
  },
  badges: {
    items: [
      { en: "Free Orientation + 2 Classes", bn: "ফ্রি ওরিয়েন্টেশন + ২টি ক্লাস", sub_en: "", sub_bn: "", color: "gold", link: "#orient", visible: true },
      { en: "Invite Your Friends", bn: "বন্ধুদের আমন্ত্রণ জানাও", sub_en: "জীবনযুদ্ধটা হোক পরিচিত মানুষদের সাথে!", sub_bn: "জীবনযুদ্ধটা হোক পরিচিত মানুষদের সাথে!", color: "red", link: "share", visible: true },
      { en: "Top-Ranked Public & Private University Mentors", bn: "শীর্ষ পাবলিক ও প্রাইভেট বিশ্ববিদ্যালয়ের মেন্টর", sub_en: "", sub_bn: "", color: "lavender", link: "#why", visible: true }
    ]
  },
  class_categories: {
    items: [
      { key: "class-5", short: "5", en: "Class 5", bn: "৫ম শ্রেণি", classes: "Class 5", color: "teal", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" },
      { key: "class-6-8", short: "6–8", en: "Class 6–8", bn: "৬ষ্ঠ–৮ম শ্রেণি", classes: "Class 6, Class 7, Class 8", color: "gold", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" },
      { key: "class-9", short: "9", en: "Class 9", bn: "৯ম শ্রেণি", classes: "Class 9", color: "red", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" },
      { key: "class-10-ssc", short: "10", en: "Class 10 / SSC", bn: "১০ম শ্রেণি / এসএসসি", classes: "Class 10", color: "lavender", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" },
      { key: "class-11-12-hsc", short: "11–12", en: "Class 11–12 / HSC", bn: "একাদশ–দ্বাদশ / এইচএসসি", classes: "Class 11, Class 12", color: "teal", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" }
    ]
  },
  why: {
    visible: true,
    title_en: "Why Families Choose Eduverse", title_bn: "পরিবারগুলো কেন এডুভার্স বেছে নেয়",
    lead_en: "A better learning environment for students, and clear information for parents.", lead_bn: "শিক্ষার্থীর জন্য ভালো শেখার পরিবেশ, অভিভাবকের জন্য স্পষ্ট তথ্য।",
    items: [
      { en: "Structured academic support", bn: "পরিকল্পিত একাডেমিক সহায়তা" },
      { en: "Clear communication with parents", bn: "অভিভাবকের সঙ্গে স্পষ্ট যোগাযোগ" },
      { en: "Focused classroom learning", bn: "মনোযোগী শ্রেণিকক্ষ পাঠদান" },
      { en: "Progress updates and study resources", bn: "অগ্রগতির খবর ও পড়ার উপকরণ" },
      { en: "Learning materials after enrollment", bn: "ভর্তির পর শেখার উপকরণ" }
    ]
  },
  why_video: { visible: true, url: "" },
  gallery: { visible: true, show_placeholder: false, placeholder_en: "Classroom photos are coming soon.", placeholder_bn: "শ্রেণিকক্ষের ছবি শিগগিরই আসছে।", items: [] },
  orientation: {
    open: true, show_date: false, date: "", time: "", start: "", gift: "",
    desc_en: "Free year-round academic guidance, welcome gifts and two free classes. No payment is needed.",
    desc_bn: "বছরজুড়ে ফ্রি একাডেমিক দিকনির্দেশনা, স্বাগত উপহার ও দুইটি ফ্রি ক্লাস। কোনো পেমেন্ট লাগবে না।",
    expired_en: "The next orientation date will be announced soon.", expired_bn: "পরবর্তী ওরিয়েন্টেশনের তারিখ শিগগিরই জানানো হবে।",
    closed_en: "Orientation registration is closed for now.", closed_bn: "ওরিয়েন্টেশন নিবন্ধন আপাতত বন্ধ।",
    confirm_en: "Your application has been successfully submitted. Our team will contact you within 12 hours and send you a message with the orientation location, time and venue details.",
    confirm_bn: "তোমার আবেদন সফলভাবে জমা হয়েছে। আমাদের টিম ১২ ঘণ্টার মধ্যে তোমার সঙ্গে যোগাযোগ করবে এবং ওরিয়েন্টেশনের স্থান, সময় ও ভেন্যুর বিস্তারিত মেসেজ করে জানাবে।"
  },
  popup: {
    enabled: true, delay: 3, frequency: "session", image: "",
    title_en: "Enroll for Free Orientation", title_bn: "ফ্রি ওরিয়েন্টেশনে নিবন্ধন করুন",
    text_en: "Free orientation and two free classes. No payment is needed.", text_bn: "ফ্রি ওরিয়েন্টেশন ও দুইটি ফ্রি ক্লাস। কোনো পেমেন্ট লাগবে না।",
    cta_en: "Enroll now", cta_bn: "এখনই নিবন্ধন করুন", link: "#orient"
  },
  contact: { whatsapp: WHATSAPP, phone: CONTACT_PHONE, facebook: "", youtube: "", address_en: "", address_bn: "", landmarks_en: "", landmarks_bn: "", map_url: "" },
  enrollment: {
    require_payment: true, receipt_enabled: false, instructions_en: "", instructions_bn: "",
    confirm_en: "Your application has been successfully submitted. Our team will contact you within 12 hours and send you a message with the class location, time and next steps.",
    confirm_bn: "তোমার আবেদন সফলভাবে জমা হয়েছে। আমাদের টিম ১২ ঘণ্টার মধ্যে তোমার সঙ্গে যোগাযোগ করবে এবং ক্লাসের স্থান, সময় ও পরের ধাপ মেসেজ করে জানাবে।",
    /* every method stays OFF until the owner confirms the number receives money on that service */
    methods: { bKash: { enabled: false, number: "01726351359" }, Nagad: { enabled: false, number: "01726351359" }, Rocket: { enabled: false, number: "01726351359" } }
  },
  visibility: { testimonials: false, student_voices_nav: false, facebook: false, youtube: false, stats: false, about_map: false }
};

/* Saved value over default. Lists are replaced as a whole. */
export const conf = (settings, key) => {
  const value = Object.assign(
    {}, structuredClone(DEFAULTS[key] || {}), settings?.[key] || {},
    key === "contact" ? { whatsapp: WHATSAPP, phone: CONTACT_PHONE } : {}
  );
  if (key === "orientation" && /^Free Exam Kit\s*\+\s*2 Comprehensive Model Tests\s*\+\s*T-Shirt$/i.test(String(value.gift || "").trim())) {
    value.gift = "";
  }
  return value;
};

export const httpUrl = u => /^https?:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "";

export function applyAppearance(branding = {}, theme = {}) {
  const style = document.documentElement.style;
  for (const [key, properties] of [["accent", ["--ac", "--btn"]], ["gold", ["--gold"]]]) {
    if (/^#[\da-f]{6}$/i.test(theme[key])) {
      for (const property of properties) style.setProperty(property, theme[key]);
    }
  }
  const logo = document.querySelector("header .hl");
  const logoUrl = httpUrl(branding.logo);
  if (logo && logoUrl && logo.src !== logoUrl) {
    const builtIn = logo.getAttribute("src");
    logo.addEventListener("error", () => { logo.src = builtIn; }, { once: true });
    logo.src = logoUrl;
  }
  const icon = httpUrl(branding.favicon);
  if (icon) {
    const link = document.head.querySelector("link[rel=icon][sizes=any]") || document.createElement("link");
    link.rel = "icon";
    link.sizes = "any";
    link.href = icon;
    document.head.append(link);
  }
}

/* Only YouTube, Vimeo or a direct video file may be shown. Anything else is ignored. */
export function videoInfo(u) {
  const s = httpUrl(u);
  if (!s) return null;
  let url; try { url = new URL(s); } catch (e) { return null; }
  const host = url.hostname.replace(/^www\.|^m\./, "");
  let id = null;
  if (host === "youtu.be") id = url.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") id = url.searchParams.get("v") || (url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/) || [])[1];
  if (id && /^[\w-]{11}$/.test(id)) return { type: "frame", src: "https://www.youtube-nocookie.com/embed/" + id };
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = url.pathname.match(/(\d{6,})/);
    if (m) return { type: "frame", src: "https://player.vimeo.com/video/" + m[1] };
  }
  if (url.protocol === "https:" && /\.(mp4|webm|mov)$/i.test(url.pathname)) return { type: "file", src: s };
  return null;
}

/* Today's date in Bangladesh (UTC+6, no daylight saving). */
export const todayBD = () => new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);

/* What the public site may say about the orientation. A past date is never shown as upcoming. */
export function orientationState(o) {
  const on = o.open !== false;
  const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(o.date || "");
  const expired = on && !!o.show_date && hasDate && o.date < todayBD();
  return { on, expired, upcoming: on && !!o.show_date && hasDate && !expired };
}

export const formatDate = (d, lang) => {
  const x = new Date(d + "T00:00:00");
  return isNaN(x) ? "" : x.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
};

/* A button or badge destination that is guaranteed to lead somewhere. */
export function safeDestination(link, sectionIds) {
  const s = String(link || "").trim();
  if (s === "share") return s;
  if (/^#class-[\w-]+$/.test(s)) return s;
  if (s.startsWith("#")) return sectionIds.includes(s.slice(1)) ? s : "#orient";
  if (/^about\.html(#[\w-]+)?$/.test(s)) return s;
  return httpUrl(s) || "#orient";
}

/* One item per line, written as "English | বাংলা". */
export const bilingualLines = text => String(text || "").split("\n").map(x => x.trim()).filter(Boolean).map(x => {
  const [en, bn] = x.split("|").map(y => y.trim());
  return { en, bn: bn || en };
});

/* Class 5 is always offered. If the saved class cards (from Admin) do not include it, a Class 5 card is added in front. */
export function withClass5(cats) {
  const c = Object.assign({}, cats || {}), items = Array.isArray(c.items) ? c.items.slice() : [];
  const has = items.some(x => /(^|[^\d])5([^\d]|$)/.test(String(x.classes || "") + " " + String(x.key || "")) || /৫/.test(String(x.bn || "")));
  if (!has) items.unshift({ key: "class-5", short: "5", en: "Class 5", bn: "৫ম শ্রেণি", classes: "Class 5", color: "teal", visible: true, about_en: "", about_bn: "", courses: [], subjects: "", support: "" });
  c.items = items; return c;
}
