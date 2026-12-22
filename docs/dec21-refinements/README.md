# Onboarding integrity and homepage refinements

Prepared 21 December 2026. Implementation branch: `codex/onboarding-homepage-refinements`.

## Root cause and repair

A registration is the existing `accounts.User` row, not a separate request identity. The previous `approve_for_academic_setup()` changed `PENDING` to `ACADEMIC_SETUP` before academic details were complete. `pending_approvals()` and the administrator dashboard count selected only `PENDING`. Leaving the setup form therefore hid a legitimate unfinished registration while its unique email remained reserved. This was reproduced with synthetic accounts. It is an application-query/state-visibility defect; no request was deleted by that path.

The queue and count now share `UserManager.incomplete_registrations()`, covering both unfinished states for students/lecturers. Exact normalized email search, name/index search and a Programme needs review filter let administrators resume existing accounts. Starting setup is idempotent under a row lock. Drafts and the review flag persist on the same user row without creating a profile or access. Invalid details stay on the form with errors. Server validation enforces faculty/department/programme relationships, with programme required only for students.

Final setup locks the user again, validates the profile, saves profile and final account state and records the final approval in one database transaction. Two concurrent submissions cannot create two profiles or final approvals. A failure rolls back profile and activation. `ACCOUNT_APPROVED` is now recorded at final activation; starting setup uses `ACADEMIC_SETUP_STARTED`. Historical events are not rewritten. This workflow previously sent no approval email; no new external notification operation or automatic approval email has been introduced.

Public duplicate-email/index submissions get the same neutral receipt as an eligible new request, retain the existing identity and never expose pending/rejected/active status. Duplicate handling also performs password-hash work. Authentication still denies both incomplete states. Privileged roles, passwords and existing academic associations are preserved.

## Recovery of the two reported accounts

**Not production-verified.** Neither connected Supabase account exposes the ATU project, and the two email identifiers were not supplied in the brief. No production identities were reset, approved, deleted, reconstructed or reclassified.

For the reproduced state, deploying the shared queue query restores visibility without changing registration records. Existing `ACADEMIC_SETUP` rows should be resumed, not returned to registration and not duplicated. Administrators can search exact email in Pending approvals after deployment.

`python manage.py reconcile_onboarding` is a read-only, repeatable inventory. It emits masked record references, state, profile-completeness and a proposed disposition, with `mutations: 0`. It reports incomplete ACTIVE accounts for manual review but leaves active, rejected, suspended and privileged accounts unchanged. It does not claim to reconstruct missing identities or infer roles. Optional `--email` is intended for a controlled operator session; prefer the admin search to avoid identifiers in shell history. Never publish unmasked backups.

If a different inconsistent state needs record mutation, first capture an institution-approved restricted backup and relationships using [the existing recovery runbook](../deployment-and-recovery.md), review the masked plan and obtain authorization for that specific repair. No such repair has been executed or invented here.

## Academic catalogue

The existing 67-entry HND/BTech/MTech catalogue is extended with seven newer published offerings: 74 public choices. Another 30 degree/diploma/technician/professional offerings are inventoried separately. Exact official titles and source links are retained; no official programme codes or unsupported index suffixes are invented.

59 programme-to-department assignments are confirmed by the recorded official source evidence and eligible for import across five faculties/schools:

| Faculty / school | Confirmed importable programmes |
| --- | ---: |
| Engineering | 12 |
| Built Environment | 10 |
| Applied Sciences | 14 |
| Applied Arts | 9 |
| ATU Business School | 14 |

There are 17 department records: 16 in the academic directory plus Information Systems and Technology on the Applied Sciences faculty page. **45 offerings still require an explicit verified department assignment**; they are disclosed in the administrator's missing-programme review panel, not silently assigned or activated. MSc/BSc/diploma/certificate index formats are still unconfirmed; public index rules remain HND=D, BTECH=B and MTECH=M. These are coverage gaps, not claims of a complete validated catalogue.

Current checks include the [official directory](https://atu.edu.gh/academic-departments/), [HND list](https://atu.edu.gh/higher-national-diploma-3-years/), [BTech list](https://atu.edu.gh/bachelor-of-technology-programmes-4-year-straight-2-year-top-up-degree/), [2026/2027 admissions publication](https://atu.edu.gh/gradsch/wp-content/uploads/2026/05/ADMISSION-AD-2026-2027-ACADEMIC-YEAR.pdf), [December special admissions](https://atu.edu.gh/wp-content/uploads/2026/12/ATU-SPECIAL-ADMISSION.pdf), [Graduate School programme list](https://atu.edu.gh/gradsch/academic-programmes/) and [diploma/professional list](https://atu.edu.gh/diploma-professional-programmes/). Source dates and ambiguity notes are stored in the catalogue JSON. A limited special-admissions extension does not erase the full academic-year inventory. Conflicting or combined programme wording is explicitly flagged.

`python manage.py import_atu_catalogue` validates the source manifest and performs an atomic trial import that is rolled back; **it is not a read-only SQL probe**. The output lists proposed creations and unconfirmed IDs. `--apply` explicitly applies confirmed additive entries only. Running it again creates no duplicates. Names, codes and linked profiles already present are retained; nothing is destructively reseeded. The `ATU-...` codes are stable internal platform references, not official ATU codes. The existing restricted Django programme administration can add a verified entry; new entries require an award, official source and check date.

The setup selector now filters departments by faculty, programmes by department, and programme titles by an instant local search. The same relationships are enforced server-side. There is no network dropdown dependency: unavailable or missing catalogue entries can be deferred without consuming registration.

## Homepage

The existing unified layout, crest, colours, navigation, role selection, cohort recognition and copyright remain. Slogan: **Engineering at Your Fingertips**.

One state machine coordinates a 60-second discovery cycle and a five-second category introduction. It decodes the next asset before atomically updating image, alt, title, educational source and photo credit. New facts in the current category skip the introduction. Manual changes invalidate obsolete asynchronous callbacks. Pause/hidden-tab state freezes scheduled phases; manual selection remains available while paused. Automatic rotation covers all five systems. Per-category shuffled queues avoid immediate item/image repetition where remaining alternatives exist. The decoded-image cache is bounded. Failed assets advance only to another complete, matching fact/image item in that category, or retain the existing scene.

Five distinct category introductions now show: Toyota K engine cutaway (ICE), Nissan Leaf battery/electric-drive cutaway (BEV), Toyota Mirai stack/storage/electric-drive cutaway (FCEV), Honda hybrid hardware (HEV), and a labelled AI-generated four-channel ABS teaching illustration (VD). The ABS illustration is not represented as a Genesis OEM pipe-routing diagram, manufacturer photo or ATU facility. Its provenance and engineering limitations are public in `static/images/welcome/refined/provenance.json`.

There are **30 source-matched discoveries, six per system**, up from ten. This is **45 short of the suggested 75-item target**. More distinct verified subject assets and facts are needed; repeated or loosely matched content was not added to hit a number. Existing relevant items are retained with corrected/resolved imagery.

Responsive WebP variants preserve aspect ratio without enlargement, at up to 720/1440/2560 pixels depending on actual source width. Largest source photographs range from 1920 to 4581 pixels except the retained brake-booster photograph (1600×856). The generated ABS source is 1672×941, also below the preferred 1920×1080 detail target; it is not falsely labelled 4K or upscaled. Both limits remain explicit visual-quality gaps. Three older low-resolution/mismatched uses were replaced by higher-resolution sources or appropriately described component examples. Identical source photographs share an image identity for repeat avoidance.

Creative Commons/public-domain photo creators, source pages, licences, modifications, dimensions and variant checksums are recorded with each asset. AI provenance is separate. No per-visitor generation, paid API dependency, scraping or third-party image fetch is added. The entire collection uses local static assets.

## Migration and rollout

Additive migrations include persistent database defaults for new non-null columns, so an older application release can still insert users/programmes after code rollback. A legacy-column insert regression verifies this behavior.

Additive migrations:

- `accounts.0005_onboarding_draft`: persisted safe draft values and review flag.
- `academics.0004_programme_provenance`: award and optional source/date fields; existing records remain valid.

Deployment was authorized on 22 December 2026. The release uses the established main-branch checks/Render workflow. Startup now runs the additive migrations and validated idempotent catalogue import in the isolated application schema before serving traffic; an import failure prevents readiness. The existing trial-import/preservation evidence covers the reviewed catalogue. No account-state repair is performed during startup. Any separate production record repair still requires a restricted backup and reviewed authorization. Final live status is recorded separately in the deployment receipt. After deployment, verify public release assets/readiness and use an authorized administrator session to search/resume the two exact reported registrations. Do not create or approve synthetic accounts in production.

For code rollback, retain the additive fields/catalogue entries and deploy the previous code revision; do not reverse migrations or delete referenced academic records. The prior code's queue defect would return, so a rollback needs an explicit temporary admin lookup procedure for `ACADEMIC_SETUP` rows.

## Evidence

Synthetic-only evidence is under ignored `review-evidence/2026-12-21-refinements/` and `test-results/refinements/`. Screenshots cover all five overviews and representative subject views at 1366×768, 1920×1080 and 390×844, plus the synthetic administrator draft/resume interface. Existing viewport/accessibility tests also cover eight desktop/mobile sizes, keyboard navigation, enlarged-text overflow and reduced motion.

The handover distinguishes local implementation/testing from production verification. Native laboratory equations, simulation APIs, assessments and protected research datasets were not changed.

### Recorded verification

- Broad backend suite: 348 passed; its row-lock test is skipped on SQLite and separately passes on PostgreSQL.
- PostgreSQL onboarding/academic/management suite: 116 passed, including concurrency, rollback, terminal decisions, and catalogue preservation.
- Combined homepage/accessibility/phase/onboarding browser suite: 17 passed.
- Catalogue command rehearsal: trial proposes 59 programmes, first apply creates 59, repeated apply creates zero; all on disposable local PostgreSQL.
- JavaScript syntax, Django system/migration checks and whitespace checks passed.
- A later nine-test browser recheck covering the final search-field placement/Enter-key guard plus existing registration flows is **blocked**, not passed: automatic escalation review timed out twice, and sandbox-only fallback could not bind the local test port. No production operation was attempted. The disposable PostgreSQL server was successfully stopped after testing.

These suite counts overlap and must not be summed. GitHub verification and deployment are not asserted by these local receipts.
