# Eduverse Excellence: website upgrade handover

Upgrade of the existing Vite and Supabase website. Prepared 28 November 2026.

> **The live database was not touched.** All work was done on a copy of the project and tested on a local database. Nothing was run against the live Supabase project, and no live data was changed or deleted.

---

## 1. Problems found in the original project

**Security**
- **Profiles:** any signed-in user could read every profile, including phone numbers.
- **Course materials:** subjects and study materials could be read by anyone, without signing in.
- **Pre-approval:** a student could submit a monthly bill payment already marked "confirmed", or an add-on request already "approved". A student could also write staff notes on their own support requests.
- **Hard-coded admin:** the admin check trusted one e-mail address written into the code. On a project where anyone can sign up without confirming their e-mail, someone could create that account first and become admin.
- **Public orientation form:** anyone could submit it, with no account, about 5 times a day per e-mail address.
- **Dangerous setup file:** `supabase_setup.sql` deletes every table (`drop table … cascade`).

**Broken or misleading**
- **Settings:** in Admin → Settings, switches that had never been saved appeared OFF. Pressing **Save** then really switched them off, for example the ticker or registration.
- **Silent failures:** many Admin saves failed without any message.
- **Logo upload:** the old logo was deleted before the new one was saved.
- **Invented details:** the old registration "admit pass" showed a venue, time and registration number even when none existed. The setup file's sample data includes statistics ("98% GPA 5.00", "1,200+ students"), testimonials, teacher biographies, an address and an orientation venue that may not be real.
- **No student sign-in:** the portal sent signed-out students to a homepage that had no sign-in.
- **Routine bug:** a Class 7 student did not see routine rows written for "Class 6–8".
- **WhatsApp:** the sample WhatsApp number was the payment number.

---

## 2. What was changed

**New files**

| File | Purpose |
|---|---|
| `content.js` | Default homepage content and shared rules: safe links, video checks, orientation date logic |
| `home.js`, `home.css` | Badges, class cards, "Why Families Choose Eduverse", photo gallery, orientation popup |
| `enroll.js`, `enroll.css` | Sign-in and create account, enrollment form, payment, confirmation, Invite Your Friends, application status |
| `portal-views.js`, `portal.css` | Portal overview, routine, notices, teachers, feedback |
| `admin-home.js` | Admin → Homepage content editor |
| `admin-enroll.js` | Admin overview, applications, payment verification, orientation, CSV export |
| `public/` | Browser icons made from the logo, plus the web manifest |
| `supabase/migrations/20261127_eduverse_upgrade.sql` | The database upgrade (section 5) |
| `tests/` | Automated tests (see `tests/README.md`) |

**Changed files:** `index.html`, `about.html`, `portal.html`, `admin.html`, `admin.css`, `common.js`, `site.css` and `vercel.json`. In the old SQL files, only a warning was added at the top.

**Removed from the public site:** the public course catalogue, "Questions Families Ask", "How to Enroll", "Where Learning Meets New Ideas", the old "Voices from Our Families" section and the search button. Teachers, routine and notices now appear only in the student portal. The old data is kept, and nothing was deleted from the database.

---

## 3. Features implemented and tested

Each item below was tested automatically in Microsoft Edge against a local database with the real rules. The last run had **461 checks, all passing**.

**Public website**
- **Design:** black, burgundy and gold, with Bangla shown first and an English switch.
- **Header and menu:** the phone menu closes with Escape. WhatsApp opens 01405172842.
- **Hero:** rotating orbit rings and a slower right-to-left ticker. Motion stops for visitors who turn on reduced motion.
- **Circle badges:** up to four, bouncing one after another. Their text, colour, order, visibility and destination are set in Admin. **Invite Your Friends** opens the phone's share sheet, or copies the link where sharing isn't available. It needs no login.
- **Class cards:** a card opens only that class's courses, subjects and services, without fees.
- **"Why Choose Us?" video:** shown only for YouTube, Vimeo or MP4/WebM. Any other link is ignored.
- **Teaching photos:** change every 3 seconds, with swipe, arrow and pause controls. Uploaded photos are shrunk and saved as WebP.
- **Orientation popup:** opens after about 3 seconds, once per visit by default, and never while orientation is OFF.
- **Hidden until switched on:** testimonials, the "See what enrolled students say" menu item, Facebook, YouTube, the public map and the number highlights.

**Enrollment**
- **Sign-in first:** visitors must sign in or create an account (phone number and password) before applying, then return to what they chose.
- **Form:** every requested field, the six "How did you hear about us?" choices, and a text box for **Others**.
- **Free orientation:** never asks for payment.
- **Class enrollment payment:** bKash, Nagad and Rocket show the receiving number. Students give the sending number, Transaction ID, and optionally the amount and a receipt.
- **Payment checks:** a payment stays **pending until your team verifies it**. The same Transaction ID can't be used twice, and receipts are private.
- **Confirmation:** your two Bangla lines and the 12-hour promise. It makes no claim that an SMS was sent.
- **Venue:** shown after submitting if you've added one; otherwise "our team will share it".
- **Status:** applicants see Submitted, Payment needed, Under review, Needs more information, Approved or Not approved, plus your message.
- **Enrolled:** "You are enrolled" appears only after Admin approval.
- **Forgot password:** sends a request to your team. A temporary password must be changed at the next sign-in.

**Student portal**
- **Overview:** "You are enrolled", student ID, class, shift, course, subjects, the next two classes and the centre map.
- **Tabs:** Routine, Notices, Teachers and Materials, showing only that student's course.
- **Privacy:** tested with direct browser requests. One student couldn't get another student's profile, applications, payments, assignment, or their course's subjects and materials.
- **Not yet approved:** the student sees only their application status.

**Admin**
- **Overview:** waiting applications, payments to verify, applications older than 12 hours, recent enrollments, and a "Needs your attention" list.
- **Applications:** search, filters (status, type, class, date), sorting and 20 per page. Each record has full details, staff notes and history.
- **Approving:** a class enrollment needs class, course and shift, and a verified payment if one is required. You can instead tick the fee waiver, which is recorded. Approval creates a student ID (`EE-26-0001`) and gives course access. Withdrawing approval removes access.
- **Payment verification:** private receipts open through a 2-minute link. Every decision asks for confirmation and records who made it and when.
- **Orientation:** ON/OFF, date, popup, confirmation messages, venue (for applicants), centre map (for enrolled students) and the applicant list.
- **CSV export:** filtered lists or one record. Every export is logged, and **if logging fails, nothing downloads**. Phone numbers keep their leading zero, and typed text can't run as a spreadsheet formula.
- **Every save shows success or failure.** Saved settings were checked after reloading and on the public page. Deleting asks first, and unsaved changes warn before you leave.
- **Phones and tablets:** Admin works from 320px wide.

---

## 4. Waiting for the owner

| Item | Where to set it |
|---|---|
| Confirm 01726351359 receives money on **each** of bKash, Nagad and Rocket. Methods are **all OFF** until you switch them on. | Admin → Homepage content → Enrollment payment |
| Orientation date, time and venue | Admin → Orientation |
| Centre location and Google Maps link for enrolled students | Admin → Orientation |
| Courses and subjects for each class card | Admin → Learning → Courses, then Homepage content → Class cards |
| Teaching approach photos and the "Why Choose Us?" video | Admin → Homepage content |
| Final wording of the third badge | Admin → Homepage content → Hero circle badges |
| Facebook and YouTube links (they stay hidden until switched on) | Admin → Homepage content → Contact, then Show or hide |
| **Check the sample data** from the old setup file: teachers, notices, routine, courses and fees, the welcome-gift line ("T-shirt") and number highlights. Remove anything that isn't real. | Admin → Learning; Homepage content → Orientation |
| Student ID format: currently `EE-<year>-<number>` and editable per student | Admin → Applications |
| An SMS provider, only if you want automatic text messages. None is connected: your team contacts applicants by phone or WhatsApp. | Supabase |

---

## 5. Database upgrade: how to run it safely

The file is **`supabase/migrations/20261127_eduverse_upgrade.sql`**.

- **What it changes:** it adds new tables and replaces the access rules with stricter ones.
- **What it keeps:** it drops no tables and deletes no data.
- **Sample data:** it unpublishes, but doesn't delete, the two sample testimonials.
- **WhatsApp:** it sets WhatsApp to 01405172842 only if the saved number is still the sample one.
- **Safety:** it runs as one transaction, so if anything fails, nothing changes. It refuses to run if no admin account exists, so you can't lock yourself out. It can be run twice safely.

**Steps**
1. **Back up first.** In Supabase, go to **Database → Backups** (paid plans), or make your own copy:
   `pg_dump "<connection string from Project Settings → Database>" -Fc -f eduverse-before-upgrade.dump`
   Also download any important files from **Storage**.
2. Better still, test it first on a copy: restore the backup into a second Supabase project, or use a branch, and run the steps below there.
3. Open **SQL Editor**, paste the whole file and press **Run**. It should end with *"Eduverse upgrade migration applied."*
   - If it says **"no admin account found"**, follow the message to add your admin account, then run it again.
4. **Deploy the new website straight away.** The upgrade closes the old no-account orientation form, so the old website's form stops working.

**Never run these again:** `supabase_setup.sql` deletes everything, and the other old `supabase_*.sql` files would weaken the new rules. Each one now has a warning at the top.

---

## 6. Supabase and hosting settings

**Supabase → Authentication**
- **Providers → Phone:** turn phone sign-up **on** and phone confirmation **off**, because no SMS provider is connected. Supabase may still ask for SMS provider details. If it does, either connect a provider or tell your developer to switch sign-in to e-mail. Until this is done, visitors see "Phone sign-in is not available, message us on WhatsApp".
- **Passwords:** set the minimum password length to **8**.
- **Rate limits:** keep the defaults or lower them. They are the main protection against mass sign-ups.
- **URL Configuration:** set the Site URL to your live domain, and add `https://<your domain>/admin.html` to the redirect URLs so the admin password reset works.

**Supabase → Storage:** the upgrade creates the private `payment-receipts` bucket and limits `site-media` to images, video, PDF and Word files up to 50 MB.

**Hosting (Vercel)**
- **Build:** `npm run build`, with output folder `dist`.
- **Environment variables:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The anon key is designed to be public. **No secret (service-role) key appears anywhere in the code or the built site.**
- **Domain:** the site and its share link use `https://eduverse-bd.com`, but the domain currently redirects to `www.eduverse-bd.com`. In Vercel → Domains, either make `eduverse-bd.com` the main domain, or change the two canonical links in `index.html` and `about.html` to the `www` address.
- **Security headers:** `vercel.json` now adds them, blocks other sites from embedding the pages, and stops browsers caching Admin and the portal.

---

## 7. Build, tests and known limitations

- **Build:** `npm run build` completes with no errors or warnings.
- **Tests:** 461 automated checks across seven files, all passing. See `tests/README.md`.

**Known limitations**
- **Not tested live:** these tests didn't use the live Supabase project, Vercel or a real phone. Section 10 lists what to check by hand.
- **Phone numbers aren't verified by SMS.** Anyone can create an account with any number, so your team should confirm by phone before approving.
- **Study material files:** the lists are private, but **an uploaded file opens for anyone who has its exact link.** Don't upload sensitive documents until the files are moved to private storage.
- **Access by course:** access is per course. Assigned subjects are shown to the student but don't restrict what they can open within that course.
- **One enrollment per account.** If a parent enrolls two children from one account, the second approval replaces the first child's course access. Each child should have their own account.
- **Fees:** they aren't shown on the website, but published courses, including fees, can be read through the database interface. Keep anything private out of homepage settings, which are public.
- **"Create student account" in Admin** is the older feature and was not changed. It makes a username login with an internal address ending `@student.eduverse.local`, and wasn't tested on the current Supabase. Students should normally register themselves.
- **"Forgot password" requests** are limited to 3 per number per day and 60 per hour overall, so a flood of requests could pause the feature for an hour.
- **Admin is in English;** the public site and portal are in Bangla and English.

---

## 8. Admin guide

Sign in at `/admin` with your admin e-mail.

- **Start with Overview.** It shows what's waiting, plus a **Needs your attention** list. Use the **Open** button next to an item to fix it.
- **Homepage content.** Open a card, change it, then press **Save**, or **Cancel changes** to undo. A message confirms each save. Reload the website to see the result.
  - **Hero:** headline, text and orbit rings.
  - **Scrolling announcement:** text, speed, dates and show or hide.
  - **Hero circle badges:** text, second line, colour, order (↑ ↓), visible, and where each one goes ("Share the website" opens sharing).
  - **Class cards:** label, colour, classes included, and the courses, subjects and services shown for each class.
  - **Why families choose Eduverse:** the points shown. Use only true ones.
  - **"Why Choose Us?" video, Teaching approach photos:** upload or paste, then Save. Remove takes a photo off the website; the file stays in Storage & Media.
  - **Show or hide optional features:** testimonials, the student-voices menu item, Facebook, YouTube, the public map and number highlights.
  - **Enrollment payment:** switch each method on only after confirming its number.
- **Orientation.** Switch registration ON or OFF, set the date, and tick **Show the date** to publish it. Also set the popup, the messages shown after applying, the **Orientation venue** (seen by applicants) and the **Centre location** (seen by enrolled students). **Open the orientation list** shows only orientation applications.
- **Applications.** Search or filter, then open one. Contact the applicant by phone or WhatsApp, and write a **Message to the applicant**, which they see on the website.
  - **Ask for more information:** they can correct the application and send it again.
  - **Approve and enroll:** choose the class, course and shift; subjects and the next two classes are optional. The student ID is created automatically, or you can type one.
  - **Reject**, or **Withdraw approval**, which removes course access.
  - Every change is saved in **History**, and **Internal notes** are seen only by staff.
- **Payment verification.** Check your bKash, Nagad or Rocket account for the Transaction ID and amount, and open the receipt if there is one. Then choose **Mark verified** or **Reject payment**. A rejected payment asks the student to send it again.
- **Export.** In Applications, set the filters, then choose **Export these as CSV**, or **Download this record** for one student. Files contain private details, so store them safely. Every export is logged.
- **Students.** Search by name, phone or student ID, and change a course assignment or reset a password. **Password requests** lists people who forgot their password: confirm it's them by phone first, then create a temporary password.
- **Learning.** Courses, subjects, materials, routine, notices, teachers and testimonials. Untick **Published** to hide an item instead of deleting it. Testimonials appear publicly only when published **and** switched on under Homepage content.

---

## 9. Confirmation

The live Supabase database was **not reset, migrated or changed**. No live data was deleted. The original project folder was not modified.

## 10. What still needs checking by hand

These checklist items could not be checked here and need a person after going live:
- **Backup:** the production database backup (section 5, step 1). Only the owner can do this.
- **Live Supabase:** phone sign-up and sign-in, the admin password-reset e-mail, receipt upload and the 2-minute receipt link, file deletion in Storage & Media, and "Create student account".
- **Live site:** the domain and canonical address, the favicon, `/admin` routing and the security headers on Vercel.
- **Real phones:** the share sheet (which apps appear depends on the phone), copying the link, WhatsApp opening, and speed on a slow connection or older phone.
- **Two real student accounts:** a quick check that each sees only their own portal.
- **Bangla wording:** a final read by a native speaker.
