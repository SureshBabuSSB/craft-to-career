# Course price panel
- [x] Daily 9:30 am (India) balance reminders: student email the day before the due date (or on the day if missed), owner alert in the support inbox once overdue; status shown in Admin, Enrollments. WhatsApp stays one-tap from Admin. Publish to activate.
- [x] Remove the verified Dec 3 ₹1 test enrollment, payment and welcome delivery; safely reset both receipt counters to 2 and verify real receipts 001/002 remain. Next first-payment receipt is CTC-WEB-2026-27-003-R or -F. No test matches remain in CRM Leads/Receipts; 18 utility/receipt tests passed.
- [ ] Investigate missing Drive receipt copies and remove any test Google Doc/PDF: waiting on receipt-generating Apps Script code and Drive access/file identification. CRM confirms Narendhiran's Nov 30 receipt has a Drive URL; Muniraj's Nov 29 receipt was blocked before file generation. No Drive files accessed or deleted.
- [x] Accept short webinar names, validate before Enter advances, and show each error below its field; automated and mobile browser checks cover invalid inputs without creating CRM rows.
- [x] Add homepage English/Tamil webinar selection below webinar controls; signed-in save and both homepage destinations verified, original announcement restored.
- [x] Add admin enrollment overview with paid course counts, student contact details and stored payment history; desktop/phone verified using a temporary admin test account, no Google Sheet import. 149 tests passed.
- [x] Welcome email attachment now matches the website receipt and the signature logo is smaller; test email sent to babusuresh250@gmail.com. Publish to use it for new enrollments.
- [x] Add admin welcome email delivery list, failure details and safe retries; 133 tests passed, signed-in desktop and phone monitoring verified with a temporary test account. No eligible live failures existed to retry; no student email sent.
- [x] Add branded welcome emails and attached receipts for upcoming enrollments in both courses; Gmail draft and PDF verified, 121 tests passed, existing paid students excluded. Publish to activate; no student email resent.
- [x] Apply the reference Tamil share cover, compact product AI icons and two-presenter carousel; phone and desktop verified, 26 focused tests passed.
- [x] Update home CTA hierarchy and live reservation clarity, fix call form phone/dropdown alignment, verify desktop and phone.
- [x] Add Tamil exploration section with four UX + AI topics, real-world product AI and portfolio proof, keeping English unchanged; desktop and phone checked.
- [x] Update Career Communication cohort settings and AI-era outcomes without changing the UI/UX tab; authenticated December save verified on the home page.
- [x] Redesign Suresh Babu's mentor profile with the four uploaded company logos; desktop and phone layouts verified.
- [x] Career Communication displays the cohort month only, without an exact start date, as requested.
- [x] Verified an authenticated admin save reads back on home investment, FAQ and both checkouts; removed stale server cache and added refresh after saves. Published website needs the updated code to stop using fallback prices.
- [x] Swept course selectors, sample receipts, enrollment charges, coupon checks, balance links and CRM receipt payloads; fixed missing-price fallback and Communication deadline copy; payment returns no longer depend on current prices. No existing paid records changed.
- [x] Replace the two portraits above the footer with the uploaded student photos.
- [x] Add course selection when creating and editing discount codes; verify each code only applies to its chosen course.
- [x] Apply uploaded webinar refinements; desktop/mobile layout, FAQ controls, modal validation, utility regression test, and preview compilation checked.
- [x] UI/UX panel: ₹7,999 special cohort fee, webinar discount note, no reservation details, Explore Full Curriculum opens the PDF.
- [x] Career Communication panel: no reservation details, no October 5 start line.
- [x] Checkout page with course choice, webinar code, ₹1,500/₹2,500 reservation split, policy popups.
- [x] Webinar page with real 30-seat cap and WhatsApp redirect.
- [x] Full webinar landing page per brief (mentors, FAQs, details).
- [x] Webinar: single 22 Nov date, pop-up sign-up (name, WhatsApp, "which best describes you"), no email.
- [ ] Webinar time, platform and real participant feedback — waiting on the user.
- [x] Send webinar sign-ups and checkout leads to the Google Sheet (Apps Script).
- [x] Checkout charges only the reservation; after it's paid a 7-day balance link (SMS/email + reminders) is sent automatically; printable receipt after each payment.
- [x] Sample receipt page at /receipt-preview (both programs, reservation and balance receipts, hidden from search).
- [x] Receipts use one number per student with -R (advance) and -F (final); advance receipt shows the token amount paid.
- [ ] Razorpay payment confirmations → CRM sheet — waiting on publishing + adding the webhook in Razorpay.
- [x] Curriculum PDF — the uploaded file is identical to the one already on the site.
- [x] Admin panel: webinar details, course pricing, seats, announcement banner; email/password login only, no sign-up or reset.
- [x] Webinar sign-ups send a valid Sheet Source ("Meta Webinar Ad" from ads, "Website" otherwise) and the ad language (English for ?apply, Tamil for ?apply=tamil).
- [x] "Ad Language" column between Source and Background in the Webinar tab - the site fills it (and adds the column on the first sign-up after publishing).
- [x] Home hero shows students Naren and Sridevi; mentor renamed to Nitya everywhere; Nitya's photo centred.
- [x] Optimize every photo on the home and webinar pages to WebP under 100 KB; future uploads are optimized automatically and a test blocks oversized images.
- [x] Responsive check of home, webinar, checkout and receipt pages at phone, tablet, laptop and wide sizes; fixed the phone top bar, heading spacing, footer photo overlap and mentor tab wrapping, the cut-off webinar sign-up popup and squeezed receipt details on small phones.
- [x] English and Tamil webinars have separate details and seats on /admin; dashes removed from webinar copy.
- [x] Tamil webinar: buttons sit below the Upcoming Webinar card; Nitya shown as UX / Product Designer.
- [x] Book a 1:1 Call requests are added to the Leads tab (status New, source Website, next Lead ID).
- [x] Leads tab: "Not Interested" status option; the whole row turns light red when chosen.
- [x] Tamil webinar: 3 Practical Career Resources section below the takeaways.
- [x] Webinar Open / Seats Full status per language on /admin, Get Notified waitlist popup, BONUS badge, smooth section scrolling, sheet Status column (Registered / Interested - Next Webinar).
- [ ] New header logo, waiting on the user to upload the logo file.

# Webinar resume sharing
- [x] Build /sending-file with name, mobile, consent and private PDF uploads, maximum 5 MB.
- [x] Build /resuming-file with authenticated reviewer access, search, preview and downloads.
- [x] Set up support reviewer access without exposing shared credentials.
- [x] Verify real upload, private access and reviewer flow on desktop and phone. Test upload, PDF preview and download passed; test data removed.
- [x] Check the reported utils.ts error against current code and diagnostics. Current six-line utility returns a string; regression test and preview compilation pass.

# Webinar Meet email timing
 - [x] Add a separate confirmed Send webinar update option, including already emailed attendees, preserving reminder history and optionally cancelling selected pending reminders.
 - [x] Verify announcement rules and desktop/phone selection as a temporary admin, without sending student mail. 196 tests passed; independent review clean; temporary admin access removed. Real announcement delivery not exercised.
 [x] Save selected recipients, Meet link and note with a one-hour-before send time.
 [x] Add durable delivery and explicit confirmation for late sending, without resending existing mail.
 [x] Verify time rules, permissions, scheduling UI and current utility diagnostic. 189 tests passed; desktop/phone tested as temporary admin without sending mail; test rows removed. Publish before scheduling live reminders; actual timed Gmail delivery not exercised.

# Current paid webinar request
- [x] Add isolated Tamil and English paid pages, private settings and admin management. Desktop and 360px phone checks pass; real waitlist save and admin read verified, temporary test row/access removed. 210 tests passed, 1 skipped. Current utils diagnostic does not reproduce.
- [ ] Enable real payments and verified group access, waiting for a workspace admin to provide an accessible Razorpay connection.
- [ ] Add paid CRM payloads and abandoned-payment recovery after the Razorpay connection is available; Apps Script must support the separate Paid Webinar tab before sending live data.
- [x] Paid page fixes from the owner's phone and iPad review: resume score card stays inside its box at every width, presenters show photo on top with name below on tablets, Get Notified slides like the reference on hover, attendee stars removed. Checked at 320 to 1510px on both languages; 214 tests passed.
