# Welcome interface and voice reader — local review, 17 December 2026

This implements the two supplied briefs in the existing Django platform. The baseline was `92bbcb33baeee6afd73d7181e2fb02e31f40fcc2`. The voice proposal inspected older commit `72da534`; its applicable behavior was ported by hand so the newer on-device recognizer, raw microphone settings and live-clock correction remain available.

**Validation status: verified locally.** The owner subsequently authorized upstream publication on 17 December 2026 ("make the push"), superseding the voice brief's earlier no-push restriction. GitHub verification and deployment status must be checked separately after publication; this report does not claim a production release. Production data, environment variables and accounts were not changed during implementation. An isolated SQLite preview contains synthetic demo accounts only.

## Welcome and access

The old homepage's apparent slideshow consisted of decorative bars: it had no actual slide collection, navigation listeners or timer. Copyright was inside the left column while the right access column continued below it, and CSS hid the global footer. Large minimum heights, the cohort placeholder and accumulated spacing extended the page beyond the copyright.

The replacement uses two balanced panels, original lightweight engineering SVG illustrations, five slides (ICE, BEV, FCEV, HEV, VD), a six-second timer, looping previous/next navigation, category indicators, pause/resume, hover/focus pause, reduced-motion support and broken-image/no-JavaScript fallbacks. The cohort photo placeholder is removed; compact cohort recognition remains. Copyright is the last footer element; natural mobile scrolling remains enabled.

Discovery retains its separate 60-second timer, manual refresh, pause, recent-fact exclusion, source attribution, Creative Commons link where applicable, cached/local fallback and safe text rendering. Server page rendering never waits for an external provider. Illustration selection uses local allowlisted paths; external text cannot inject HTML or arbitrary image URLs. Long facts get an accessible scroll region on desktop and natural flow on mobile. No paid API was added.

The homepage has one anonymous **Sign in / Sign up** entry to `/accounts/access/`. That page has exactly three role cards. `/accounts/login/?role=student`, `lecturer` or `administrator` reuses the original authentication form. A hint never changes the account's verified role. Incompatible selections route a valid account to its actual dashboard. Same-role protected `next` destinations still work; external redirects are discarded. Student/Lecturer registration remains available within those workflows. Public administrator registration and pending-account access remain prohibited.

General Help at `/help/` now accepts guest support requests, including account-access problems, into the existing administrator support queue. Reply email and message validation, CSRF, a honeypot, a hashed-peer request limit and a per-email hourly limit apply. Guest tickets/contact information are not listed publicly. Existing signed-in private history and notifications remain functional. Staff responses to guests are saved internally; the interface explicitly says no email was automatically sent.

A small additive migration, `core.0004_supportrequest_contact_email_and_more`, adds a guest contact email and permits a null account owner. Existing member tickets retain their owner, content and responses. It has been applied only to the isolated preview/test databases. A future authorized deployment must run the project's ordinary migration step. The cache-based peer limit uses the configured cache backend; the database email limit remains effective across workers. This is basic abuse protection, not a promise against distributed spam.

## Voice starting

The supplied capture-25 fixture records three speech-active requests ending without final words, with 4.49, 2.46 and 4.26 seconds of permission still remaining. This evidence establishes missing recognition results; it does not identify the browser provider's underlying cause. Expiry later obscured that earlier failure.

Listen and Test spoken command no longer force scrolling or focus. Each has its own fixed inline reader; moving a single reader between steps had triggered mobile scroll anchoring during implementation and was corrected. The reader distinguishes connecting, ready, speech activity, provisional words, complete final words, incomplete results, explicit service errors and missing final words. Provisional words are cleared on completion/reset and never put into event logs or exports. Each new request clears stale final words and decisions. The first recognition failure remains visible after permission expires.

After a browser-service NO_RESULT, an optional **Finish manually on next browser-service try** enables one deliberately started retry. It retains all permission and clock checks. **Finish phrase** (or **Finish test phrase** for diagnostics) calls recognition `stop()` and waits for recognition end with complete final results. All primary final segments are combined; an unfinished segment, empty final, extra word or wrong primary alternative prevents a command. **Stop listening** cancels. The on-device Vosk path retains its automatic final-result workflow; this optional retry is specifically for the browser speech service.

The non-modal engine monitor opens only from actual CRANKING/RUNNING controller outputs. It shows source, valid feedback RPM, starter and run supply, and any later FAULT while open. Close changes no engine state and does not reopen on every sample. A matching transcript refused by the voice circuit, or accepted authorization blocked by invalid CAN, gets a specific explanation and no success panel.

Default command remains **Start**, en-US. Historical **Hey Start** study/retest evidence remains dated and separate. Engine equations, timing parameters and `engine.js` are unchanged; SHA-256 is `7e34037a0d2c797f9594d8a9cca8dcb43ca1e8f60336bac74da27dfdb1360279`.

The implementation follows the documented distinction between [requesting final recognition with stop()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/stop) and [the cumulative list of final/interim results](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognitionEvent/results). Finish requests a result; it cannot guarantee one.

## Verification and evidence

- Backend/model suite: **248 passed** (324 browser tests deselected); no changed engineering source hashes. Existing static-build and permission checks passed.
- Speech lifecycle unit checks: **7 passed**. Integrated supplied controller scenarios plus an actual crank-deadline fault case: **20 passed**, using simulated recognition callbacks.
- Existing affected Chrome browser suite: **24 passed**, including actual local Vosk inference from generated Start/wrong-command/silence audio, real-clock contact timing, personalisation, reset, layout controls and accessibility.
- New rendered acceptance checks: **12 passed**, covering six viewport sizes, role navigation, keyboard/axe checks, independent slideshow/fact timers, image fallback, long text, stationary laptop/mobile readers, manual finalization, expiry, CAN blocking and exact native contact boundaries. Earlier failing runs are retained and superseded by their final reruns.
- Final focused controller/asset/access checks: **10 passed**; after the last feedback-text adjustment, controller/asset checks also passed again (**5 passed**).
- Django system check, migration consistency (`makemigrations --check --dry-run`) and whitespace checks pass. The local asset fingerprint manifest was rebuilt; integrity checks remain enabled.
- The shared on-page/downloadable learning guide was updated; all 12 PDF pages were rendered and visually inspected.

Generated audio passed through the microphone capture pipeline and actual local recognizer; callbacks were not mocked in those three tests. Start reached RUNNING, the wrong phrase stayed AUTHORIZED without cranking, and silence timed out without a result. These are **not human microphone trials or proof of accent accuracy**. A current human Start trial and the optional browser-service manual retry remain to be verified in the owner's foreground browser. No live deployment success is claimed.

### Rendered viewport measurements

The same local sourced fact was used for a consistent comparison. Numbers are document height in pixels; widths never exceeded the viewport. Desktop content fits the viewport; mobile/tablet content flows naturally and ends at the footer.

| Viewport | Original home | Revised home | Access page |
|---|---:|---:|---:|
| 1920 × 1080 | 1145 | 1080 | 1080 |
| 1440 × 900 | 1188 | 900 | 900 |
| 1366 × 768 | 1184 | 768 | 768 |
| 1024 × 768 | 1281 | 768 | 768 |
| 768 × 1024 | 1249 | 1435 | 1024 |
| 390 × 844 | 2139 | 1545 | 1199 |

Original/revised six-size screenshots and measurements:

- [Before folder](../review-evidence/2026-12-17-follow-up/before/)
- [After folder](../review-evidence/2026-12-17-follow-up/after/)
- [Desktop homepage](../review-evidence/2026-12-17-follow-up/after/home-1366.png)
- [Mobile homepage](../review-evidence/2026-12-17-follow-up/after/home-390.png)
- [Access page](../review-evidence/2026-12-17-follow-up/after/access-1366.png)
- [Rendered guide pages](../review-evidence/2026-12-17-follow-up/pdf/)
- [Browser voice screenshots](../test-results/voice-reader/)
- [Actual generated-audio evidence](../test-results/voice-service/)

Test logs live under `review-evidence/2026-12-17-follow-up/`: `unit-final.log`, `browser-existing.log`, `browser-final.log`, `browser-reader-final.log`, `browser-blocking-final.log`, final combined `browser-release-check.log`, `controller-final.log` and `last-checks-final.log`. This ignored folder and `test-results/` remain local, not release assets.

## Files and routes

- Accounts: `apps/accounts/access.py`, `views.py`, `urls.py`; templates `accounts/access.html`, `accounts/login.html`.
- Public support: `apps/core/forms.py`, `models.py`, `views.py`, migration `0004`; templates `core/help.html`, `core/support_management.html`, `core/support_review.html` and hidden-field handling in `includes/form_fields.html`.
- Welcome: `apps/core/welcome.py`; templates `core/home.html`, `base.html`, `includes/public_navigation.html`, `includes/public_footer.html`; `static/css/welcome.css`, scoped cleanup in `platform.css`; `static/js/welcome-slides.mjs`, `learning-facts.mjs`; six original SVGs and provenance note in `static/images/welcome/`.
- Voice: `static/js/yankson/{speech.js,practical.js,workbench.mjs,learning-guide.json,authenticated-starting-learning-guide.pdf,build.js}`. Existing local-recognition vendor/model files are unchanged.
- Tests: new public-access/support, welcome/access-browser and voice-reader-browser checks; updated existing homepage expectations; `tests/yankson/voice-reader.cjs`, the supplied capture fixture and expanded lifecycle tests.
- New route: `/accounts/access/`. Existing `/`, `/help/`, `/accounts/login/`, `/accounts/register/`, protected module routes and discovery API remain in place.

Local preview: [welcome](http://127.0.0.1:8898/) · [access](http://127.0.0.1:8898/accounts/access/) · [voice module](http://127.0.0.1:8898/virtual-lab/ice/authenticated-engine-starting/). These addresses are local previews, not the production website.

## Production-promotion follow-up

The owner subsequently requested production deployment. The first full PostgreSQL/Linux CI run exposed a support-review query that attempted to lock the nullable side of the guest-account outer join. Review now explicitly locks only the support ticket (`select_for_update(of=("self",))`), preserving transactional updates for both guest and account-owned requests. Existing member and guest review tests execute the actual query in PostgreSQL CI. Local SQLite tests alone could not expose that database-specific error.

Additional existing browser assertions were updated for the requested interface: role access replaces the old direct Sign in link, category buttons replace definition-list labels, provisional words live only in the inline reader, the introduction container carries the inherited motion, and Listen is required to stay stationary rather than force the output panel into view. This preserves the underlying accessibility, navigation, privacy and authorization checks. Focused support tests (59), motion/speech checks (3) and desktop/mobile catalogue/decision-layout checks (3) passed locally before republishing. Full production CI and Render results are recorded separately in the release evidence; this section does not pre-claim their success.

The subsequent full run passed the PostgreSQL query checks but caught a timing race in the new image assertion: the discovery refresh could replace its illustration after page load and before the image's own load event. The layout/asset test now waits for the first fact and all visible images to finish loading before asserting dimensions and image validity. This adds bounded synchronization, not a retry or a relaxed image-validity check; the deliberate missing-image fallback test remains separate.
