# Compicasa pre-go-live review

Read-only review, 2026-11-29 (Builder and Tester roles). Inputs: AGENTS.md, STATE.md, `project/strategy.md` section 4, `app/README.md`, `research/2026-11-28-dpia.md` (headings), the Session 40 LOG entry, the code in `app/src`, `app/infra` and `app/tests`, `dotnet test app/Compicasa.slnx -c Release` (**132 of 132 passed**, 13 s), and signed-out GET requests to https://compicasa.com and the test slot. No files were changed and nothing was sent.

Labels: **Verified** means I saw it in the code (file:line) or on the live site. **Assumption** means it's inferred and not checked.

## Verdict: 7 / 10

The code is well above PoC standard. It's consistent, small and well commented. Authorisation is enforced on the server everywhere I looked, the front end escapes every piece of user content under a strict CSP, deletion and export are thorough, and the tests are real. What holds the score down is the product and its operations, not code hygiene:
1. **Nothing brings a person back.** Every notice is in-app only. When people are few, person #1 sees "still early days", leaves, and never learns that person #5 joined.
2. **Sam wouldn't know if it broke.** There are no availability or error alerts and no alert when the crawl fails. The crawl seems not to have refreshed today and nothing said so.
3. **Removing the invite code, the planned go-live step, closes sign-up.**

All three can be fixed in a few days.

## Must fix before go-live

**M1. Removing the invite code shuts sign-up (Verified).** `Accounts.cs:65-66`: `if (string.IsNullOrWhiteSpace(code)) return "signupClosed";`. Checklist item 11 says "remove the invite code", which would make every sign-up fail with «Ahora mismo no se pueden crear cuentas». The front end already hides the field when `invite` is false (`app.js:199-201`), so only the server is wrong. Fix: add an explicit `Auth:SignupOpen` setting (open, invite-only or closed), and add a test for open sign-up. No current test covers it: `signupClosed` appears in no test file.

**M2. Nothing reaches people outside the app (Verified).** Likes, matches, invitations, messages and "someone compatible joined" are rows in `Notifications` (`Api.cs:437-458`, `Social.cs:157-198`). The early-days card promises «te avisaremos en «Avisos»» (`i18n.js:665`), but that promise only holds if the person comes back by themselves. There's no email to users and no web push. Invitations expire after 14 days (`Lifecycle.cs`), so with few users most will expire unseen. ACS now works on compicasa.com (`Email.cs`), so the plumbing exists. Build opt-in, low-frequency transactional email:
- "someone compatible joined" (at most weekly)
- "X liked you" or "it's a match"
- a group invitation, with a reminder at day 10 before it expires
- a daily digest of unread messages

Each email needs an unsubscribe link and a privacy-notice line. Sending email to users is a product change Sam must approve (AGENTS.md section 4), so queue it. This is the single most important change for the first 20 people.

**M3. No monitoring that would tell Sam the site, sign-in or the crawl broke (Verified).**
- `resources.bicep` has Application Insights and a budget alert, and nothing else: no availability test, no metric alerts, no action group (`grep` of `resources.bicep` and `main.bicep`).
- Sign-in failures are swallowed: `OnRemoteFailure` redirects to `/#authError=externalFailed` without logging `ctx.Failure` (`Accounts.cs:219-225`).
- **The crawl appears not to have run today (Verified symptom, cause not checked).** At 12:44 UTC on 2026-11-29, `/api/homes/sources` reported Tecnocasa's `lastChecked` (the newest `LastSeenAt`) as `2026-11-28T04:00:33Z`. A run sets `LastSeenAt` even on unchanged adverts (`Homes.cs:340`), so the 05:00 Madrid run on 2026-11-29 saved nothing. Check `az webapp webjob triggered log`.

Fix:
- a standard availability test on `/healthz/ready` every 5 minutes from 2 to 3 locations, alerting Sam's email
- an alert on server 5xx above a small threshold
- a log line and a count for sign-in failures and `noAccount`/`emailTaken` outcomes
- after each crawl, a check that alerts if the newest `LastSeenAt` is more than 30 hours old

A few euros a month at most (Assumption; the price isn't checked).

**M4. Finish the domain switch and test sign-in on it end to end (Verified).** `https://www.compicasa.com/` returns 200 and serves the app instead of redirecting, because the `Program.cs:95-105` redirect is committed but not deployed. Its `/signin-oidc` isn't in the sign-in app's return addresses, so anyone who arrives on `www` and signs in will fail at External ID (Assumption, but it follows from LOG Session 40). The LOG's own next step, "sign in once on compicasa.com", hasn't been done. Before opening, run one real sign-up, sign-in, sign-out, delete and data download on `compicasa.com` itself.

**M5. Deletion of the sign-in record: what the privacy notice says isn't true yet (Verified, plus a Reported point).**
- The live notice says the External ID record "se borra automáticamente (normalmente al momento, como mucho en un día)" (`i18n.js:1506`). F-054 (Sam runs `erase-signins.ps1`) is still open, so today nothing is removed: the requests just queue in `SignInErasures`.
- Microsoft Graph `DELETE /users/{id}` (`Erasure.cs:247`) soft-deletes: the user stays restorable in "deleted items" for 30 days (Reported from Microsoft's documentation as I remember it; not re-checked this session). For a real erasure, also call `DELETE /directory/deletedItems/{id}`, or change the notice to "within 30 days".
- Before the 12-month secret runs out, add a reminder or an alert that fires when `SignInErasures` rows are older than a day.

**M6. Legal texts still have placeholders (Verified).** The privacy notice's controller line reads «Su nombre y datos de contacto aparecerán aquí antes de que el servicio se abra al público» (`i18n.js:1500`). The terms version is `2026-11-28-draft` (`Accounts.cs:315`) and the pages show «Borrador, pendiente de revisión legal». GDPR art. 13 needs a named controller, and LSSI art. 10 probably needs an operator notice (legal reading: Assumption). The content is Sam's (F-037, F-055). The code part is to swap in the final version string and remove the draft labels.

Still open on Sam's side of the checklist, not repeated above: item 8 (named safety responder), item 10 (native Spanish review, B-031), and the trademark search.

## Should fix soon after go-live

**S1. No re-acceptance when the terms change (Verified).** The version is checked only at sign-up (`Accounts.cs:70`). Everyone invited during the preview accepted a draft. When the final terms ship, show a "we've updated the terms" screen and record the new version and date.

**S2. Deleting an account deletes the groups it proposed, for everyone (Verified).** `Api.cs:64-67` collects `created` groups and deletes their members, chats (`Threads.ForgetAsync`), shortlists and notices. The remaining real members lose the group, its chat and its votes without being told. Instead, hand the group to the next accepted member and notify them "X left".

**S3. Stale homes stay up indefinitely if the crawler breaks (Verified).** `HomeIndex` shows every home with `GoneAt == null` (`Caches.cs:70`). Homes are marked gone only when the sitemap was read (`Homes.cs:320, 375`), so a broken adapter or a missed run (see M3) leaves sold homes and old prices on show. Hide homes not seen for 7 days, and show "last checked" on each home.

**S4. Polling costs grow with the number of users (Verified code; the numbers are Assumptions).** `/api/inbox/count` (every 30 s) and each chat refresh (every 10 s) call `Community.LoadAsync`, which reads and parses every onboarded real account's profile JSON (`Community.cs:25-26`). That's fine for 50 people. On a 5-DTU Basic database it will become the bottleneck somewhere in the hundreds of active users. Cache real profiles the way `DemoProfiles` does (stamped on profile save), or make `inbox/count` not need the community.

**S5. Suspension evasion (Verified).** A suspended person can delete their account (allowed while suspended, `Moderation.cs:43-45`) and sign up again with the same email, since nothing remembers it. Keep a salted hash of suspended emails and refuse them at sign-up, and mention it in the privacy notice.

**S6. "Someone compatible joined" fires only once (Verified).** It fires only when the newcomer first finishes the wizard (`Api.cs:144-147`). If either person later widens their areas or changes purpose, nobody is told. At low density, that later change is the most likely way two people become compatible.

**S7. Browser test and ITP checks aren't in CI (Verified).** `.github/workflows/app.yml` runs only the .NET tests, and the README says the same for `itp-check.mjs`. Run `e2e.mjs` against the test slot after each deploy to it, before anyone runs the production workflow.

**S8. Getting found and shared once `noindex` goes (Verified).**
- `noindex` is in two places: `Program.cs:117` (header) and `index.html:7` (meta). Both must go together.
- `/robots.txt` and `/sitemap.xml` return 404. The fallback serves the SPA for every other path with 200 (Verified: `/nonexistent-page` gives 200).
- There are no Open Graph or Twitter tags, so a WhatsApp or Telegram share (the likely first channel in Spain) shows a bare link (Assumption on how it renders; the missing tags are Verified).
- Every view is a `#hash`, so search engines see one page. The strategy's indexable cost calculator per region needs real paths that render on the server.

**S9. Email deliverability (Verified from LOG).** There's no DMARC record. Add `v=DMARC1; p=none; rua=…`, and test that an admin alert lands outside spam in Gmail and Outlook. This matters even more once M2 exists. Also confirm `Admin__AccountIds` holds Sam's id on production, or the alerts go to nobody (`Email.cs:172-176`; the setting wasn't read, by design).

**S10. Hosting risk (Verified config; consequences are Assumptions).**
- Production runs on the shared BuildSyncProd P1v2 plan under a Visual Studio subscription whose credit is for development and testing (R-024). A spending-limit stop, or a heavy neighbour app, takes Compicasa down with no alert (see M3).
- The Basic database keeps 7 days of point-in-time restore, and no restore has ever been tried (B-104).
- Do one restore drill to a scratch database before real data piles up, and write down the steps.

**S11. A cold-start lever that's already planned: bring your own co-buyers (B-075).** An invite link that pairs you with a friend's account is the one thing that makes the app useful to person #1 regardless of who else is nearby. I'd build it before M2's digest emails if forced to choose.

## Nice to have

- **Unknown `/api` paths return HTML (Verified).** `/api/nonexistent` gives 200 with `index.html`, because the fallback in `Program.cs:158` catches `/api/*`. Map `/api/{**rest}` to a JSON 404 so client bugs show up.
- **Likes and reports aren't limited to people the liker can see (Verified).** `PUT /api/reactions/{id}` accepts any onboarded, unblocked account (`Api.cs:174-176`), so an incompatible person can be pinged with "liked you" if their id is known. Require `Matching.Hard(...).Ok`. Add per-account rate limits on likes, reports and group proposals.
- **Admin alerts are dropped inside the 15-minute window, not delayed (Verified, `Email.cs:167`).** A report that arrives 10 minutes after the first sends no email. Send one trailing email at the end of the window if anything arrived.
- **Sign-out is a GET (Verified, `Accounts.cs:299`).** A third-party page can sign people out. Harmless, but easy to make a POST.
- **The rate limits depend on the proxy (Verified config).** Limits are per client IP with all proxies trusted (`Program.cs:79-84`). That's correct while Cloudflare is DNS-only (Verified: `Server: Microsoft-IIS`, no `cf-ray`). If the orange cloud is ever turned on, every limit becomes per Cloudflare edge address. Note it in the README.
- **Orphan sign-in records (Assumption).** People who create an External ID account from its sign-in page with no ticket get `noAccount` (`Accounts.cs:137`) but keep a record at External ID holding their email. Turn off sign-up on the sign-in flow if External ID allows it, or erase those records too.
- **Docs drift (Verified).** README "Limits" still says the database pauses after 60 idle minutes. Production has been Basic, always on, since D-058. The boot screen's «El servidor se está despertando» line is now mostly unneeded.
- **Wording (Verified).** The ribbon says «Versión de prueba» (`i18n.js` `ribbonH_r`) while everything else says «versión preliminar»; English says "Preview". Pick one. The Spanish I sampled (privacy notice, ribbon, early-days card) reads natural, but a native review is still checklist item 10.
- `/favicon.ico` returns 404 (Verified). Older browsers and some crawlers ask for it.

## Go-live with very few users: how it feels

- **Person #1 (Verified flow, Assumption on feelings).** Sign-up at External ID (email, code, password), a 10-step wizard, then People shows the early-days card with "Complete my profile" and "Look at homes". The house browser is the solo payoff: 3,197 Tecnocasa homes (Verified live), filters, saving, and a per-person cost estimate later. That's real value, but it's one agency, so coverage thins fast outside big cities. Then there's nothing to do and nothing to bring them back (M2).
- **Person #5.** Compatibility needs the same purpose, an overlapping area among 56, an overlapping home type, and smoking and pets acceptable both ways (`Matching.cs:44-70`). Five people spread across Spain and two purposes will mostly see nobody. Person #5's arrival notifies the others in-app only. Promotion focused on Madrid (strategy stage 2) is essential. So is a gentle prompt like "widen your areas to see more people", which shows no count and so stays within D-059.
- **Person #20.** The first mutual matches and chats appear. Invitations expire after 14 days without email reminders (M2). If a group's proposer deletes their account, the group disappears for everyone (S2).
- **What could make the first people leave:** an empty People page with no follow-up; stale or sold homes if the crawl silently stops (M3, S3); a failed sign-in on `www` (M4); and, for privacy-minded users, a notice that over-promises on deletion (M5).
- **Performance at low load (Verified live).** `/`, `/api/config`, `/api/homes/sources` and `/healthz/ready` all answered in 60 to 330 ms. The first `/healthz/ready` took 2.0 s, the rest under 0.1 s. Always On is set and the database doesn't pause, so cold starts aren't a problem. The test slot (Always On off, serverless) also answered at once today.
- **Cookies:** a consent banner isn't needed as long as only the session cookie and the language and theme preferences in local storage exist (Verified in code and the Session 39 live check; the legal reading, under the AEPD cookie guide's exemptions, is an Assumption). Advert photos load straight from `cdn-media.medialabtc.it`, which sees the visitor's IP (no referrer is sent). The privacy notice could say so.

## What's solid (briefly, so nothing gets "fixed" by mistake)

- **Authorisation:** every `/api/admin/*` handler calls `Funnel.AllowedAsync` (`Moderation.cs:108-166`, `Contact.cs:288-315`, `Funnel.cs:366`). Group, shortlist and chat endpoints check active membership. Suspension is enforced in one middleware (`Moderation.cs:49-63`).
- **CSRF:** a custom header is required on every API call that changes something, plus a SameSite=Strict cookie (`Program.cs:120-126`, `Accounts.cs:156-160`).
- **XSS:** every interpolation of names, bios, messages, URLs and photos goes through `esc()` (`app.js:87, 113-116, 923-925, 1275-1283`). The CSP has no inline scripts or styles (Verified live header). Advert URLs are constrained to `https://www.tecnocasa.es/` (`Homes.cs:154`).
- **Deletion:** it runs as one transaction (`Api.cs:58-75`) and covers reactions, saved homes, contact and feedback, messages, read marks, notices, blocks, reports made, votes and groups. Export covers the same set.
- **Data minimisation:** the cookie holds only the account id and the sign-in time. Admin alert emails carry no personal data (`Email.cs:148-154`). Feedback stores the kind of screen, never an id (`Contact.cs:220-230`).
- **Tests:** 132 .NET tests passed. Untested parts that matter: the Graph erasure itself (only the queue is tested), the alert throttle, open sign-up (M1), and the OIDC round trip, which can only be tested live.

## Top 5 last suggestions

1. **Add an explicit "sign-up open" setting (M1)** and test it, so removing the invite code doesn't lock everyone out on launch day.
2. **Turn on monitoring today (M3):** an availability test, 5xx and sign-in-failure alerts, and a crawl-freshness alert. Then find out why today's crawl didn't save.
3. **Ask Sam to approve opt-in email to users (M2)** for "someone compatible joined", likes and matches, invitations with a reminder, and a message digest, and build it on the ACS sender that already works.
4. **Deploy the `www` redirect and do one full real-account run on compicasa.com (M4)**, including deletion after F-054, then correct the deletion wording, 30-day soft delete included (M5).
5. **Before opening, build bring-your-own co-buyers (B-075) and a "widen your areas" prompt (S11, S6)** so the first people have something to do with no one else around. Launch in one city only.
