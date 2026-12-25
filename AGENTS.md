<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep curriculum investment panels in one shared presentation with terms sourced from course data, so switching courses preserves layout and pricing stays testable.
- Shared accordion triggers accept an optional indicator so page-specific affordances do not change other accordions.
- Discount codes store one course in the `coupons` table; admin creation and editing require a course, and validation calls `check_coupon` with the selected course only from server functions so discounts, limits and expiry remain enforced centrally.
- Webinar sign-ups still go through the Apps Script (it also writes the Leads tab), then the site corrects the Webinar tab row via the Google Sheets connector, because the script fills fixed columns and cannot be edited from here; `register_webinar` saves source/language with the row and a one-time `sync_token` returned only to that visitor, and the sheet copy needs that token, so public callers cannot alter or trigger other people's CRM rows; values sent to the sheet pass `sheetSafe` and direct writes use RAW so names never run as formulas.
- Razorpay and Google Apps Script calls run only in TanStack server code (`src/lib/*.functions.ts`, `src/routes/api/public/razorpay-webhook.ts`) with prices recomputed from course data and coupons re-checked server-side, so the browser never sets amounts or sees keys.
- Course prices, webinar details/seats and the home announcement live in `course_pricing` and `webinar_settings` (edited on `/admin`) and reach public pages only via `public_site_settings()`, so there is one source of truth and unpublished details never leak; checkout reads one course at a time via `course_price()` because the table itself is admin-only; these database functions are executable only by the server (service role), never by anonymous callers.
- Server-side caches store only finished values, never pending promises or background refreshes, because the edge runtime drops promises shared across requests and blanks the page.
- Public site settings bypass server caches, refresh on mount and every 30 seconds, and are invalidated after admin saves; all fee displays including FAQs use these settings so saved prices cannot stay behind a worker-local cache.
- Missing published pricing fails closed instead of displaying fallback fees; payment-return receipts bypass current pricing and use the stored enrollment amounts so later price edits cannot block or rewrite payment confirmations.
- The home and webinar pages wait at most a short moment (`settingsWithin`) for live details and pass them through loader data, filling in after hydration, so slow lookups never hold the first paint and server and browser render the same text.
- Site photos are WebP under 100 KB, produced with `scripts/optimize-image.py` and guarded by `src/test/image-sizes.test.ts`, so ad visitors on slow phones get a fast first paint.
- "Book a 1:1 Call" requests save to `call_requests` via the `requestCall` server function (admin-only reads, listed on `/admin`) and are appended to the CRM Leads tab with the next `CTC-NNNN` Lead ID via the Sheets connector (a sheet failure never blocks the request), with one shared popup opened by `BookCallCta`, so every call button behaves the same.
- Career Communication cohort month and optional start date live in `webinar_settings` and are exposed by `public_site_settings()`, so admin saves refresh only that course's cohort display without altering UI/UX curriculum data.

- The Inter font is self-hosted via `@fontsource-variable/inter` imported in `src/styles.css`, so first paint never waits on a third-party font server.
- Webinar settings use row 1 for English (plus banner/cohort) and row 2 for Tamil, each with its own seat pool counted by ad_language, so the two webinars are managed independently.
- English and Tamil webinar links render one shared page, popup and presenter list; language only selects session data (date, seats, WhatsApp link, sheet language) and language labels, so the two pages cannot drift apart.

- Each webinar's `registration_open` flag is its Open vs Seats Full / Closed status; while closed (or out of seats) every CTA becomes Get Notified and sign-ups go through `register_webinar_interest` with status `Interested - Next Webinar`, and only `Registered` rows count against seats, so waitlist leads never consume seats and the CRM Status column can filter them.
- Webinar WhatsApp community links are stored per language in `webinar_settings.whatsapp_url` (edited on /admin, validated as chat.whatsapp.com invites in both the database and `whatsappFor`) and reach pages via `public_site_settings()`, with the built-in links only as a fallback.
- Loading placeholders live in `src/components/site/Skeletons.tsx` (router `defaultPendingComponent`, admin auth wait, webinar seat counters) and never replace server-rendered content, because the full page HTML already paints on the first frame and hiding it would slow visitors and hurt SEO; waits end after `SKELETON_TIMEOUT_MS`.

- Above-the-fold hero content uses the CSS-only `hero-in` entrance, never the JS `Reveal`, so the first screen paints before scripts load (Reveal kept LCP at 5 s).
- The Tamil sign-up popup shows its own background labels but saves them as the existing `profileOptions` values, so the database check and CRM sheet values stay unchanged.
- WhatsApp share covers for webinar links are 1200x630 JPEG assets with absolute og:image URLs on SITE_ORIGIN, because WhatsApp skips WebP and relative images.
- Enrollment welcome delivery, Razorpay return URL and checkout link rules live in `src/lib/AGENTS.md`.
- Webinar field validation lives in `src/lib/webinar-form.ts`; Enter checks the current field and submit checks all fields, so short valid names work and errors stay beside their fields.
- Webinar sheet copies are sent via `/api/public/webinar-sync` with fetch keepalive (token-gated), so the 3-second WhatsApp redirect cannot cancel them.
- Resume uploads are server-validated; private files use reviewer RLS and short-lived links to prevent public access.
- Keep paid webinar modules isolated; scoped UI and private DTOs preserve existing pages and paid invite privacy.
