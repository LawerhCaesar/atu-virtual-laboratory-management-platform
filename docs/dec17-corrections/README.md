# December correction batch — local review

Implementation and review completed on 19 December 2026. Branch: `codex/dec17-research-corrections`. Baseline: `6b347d2474ae8ed54b45a5e6987e84eb5cb49cbd`.

**GitHub publication authorised after local review.** The initial battery and BrakeLab briefs restricted this batch to local review. After reviewing the missing native dependencies, the user explicitly authorised pushing without them. The local evidence archives capture the pre-publication review checkpoint. Deployment remains separate; no native validation is claimed. Original uploads, archived reference evidence, student records, authentication and production settings remain untouched. The pure FCEV engine and battery engine are unchanged.

| Workstream | Implemented and verified locally | Remaining native limitation |
|---|---|---|
| Unified homepage | Single cinematic scene; 10 reviewed fact/photo pairs across all five topics; one 60 s clock; pause/topics; atomic image decoding/failure recovery; photo credits; fixed normal viewport with accessible overflow fallback | No native dependency |
| Brake allocation | Separate Wilson study and legacy guide profiles; electrical power boundaries; derived path efficiency; all eight supplied checker cases; tied candidates; symbolic interface, profile-aware reset/export | Actual SLX, revised chapters and manuscript numeric codes unavailable; mock exchange is not a live neighbouring-module integration |
| FCEV | Shared journey eligibility across display/report/metadata; timeout, whole-run shortfall, gross-mass and fuel checks; independent battery-only validity; compact cost table; break-even and USD conversion; original 106 channels/CSV preserved | Matching SLX exists, MATLAB unavailable; fresh native trace comparison remains unverified |
| Steering | Event-aligned RK4 at all step/doublet changes, including off-grid; right-continuous readings; independent affine oracle and refinement tests; original output ordering/grid preserved | Native model/data guide/approved chapters unavailable |
| Wheel slip | Versioned research profile; separate controller/plant clocks; timed Burckhardt roads; actuator dynamics; paired control-off; detailed torques/metrics/units/checksums; original demonstration retained | Revised thesis, SLX and frozen native evidence unavailable; research model follows written brief only |
| Edward | Refined 0.5 µs default and labelled legacy 2 µs; background workers; progress/cancel; full fine window; real shared battery co-simulation; limiting source display, fresh run metadata and stale-export prevention | Native runner, SLX InitFcn and full native records unavailable; browser convergence is not native agreement |
| Battery startup | Original guides and source links traced; isolated Django startup succeeds; existing browser simulation checked, without speculative battery-engine edits | The supplied brief contains no identifiable failed native launch command/log or configured MATLAB service; original native references are unavailable Windows F: paths |

## Verification

- 341 backend tests passed.
- 61 numerical model tests passed, including the additional PWM frequency/modulation sensitivity check.
- Affected browser regression: 44 checks passed; its randomized image-failure test selected an already-decoded image and was corrected to force a different, unavailable asset. The final nine-test recheck passed, covering that failure case, the new profiles, source integration and motor regressions. The two counts overlap and must not be added as unique tests. A final two-layout wheel research check also passed after hiding the legacy-only friction control.
- All eight original BrakeLab checker cases pass, with new files separate from the originals.
- Edward 0.5/0.25 µs full-run NRMS: speed 0.002772%, torque 0.289808%, voltage 0.000678%, current 0.543470%; all ≤1%.
- Wheel ABS-02 plant refinement: six checked KPIs change by at most 0.181%; controller remains at 5 ms. Parameter/controller robustness results are exported separately; this is not proof of convergence for every possible experiment.
- All eight requested normal homepage sizes fit within viewport dimensions. Automated keyboard/axe, synchronized timer, topics, image failure and enlarged-text scrolling checks passed.
- Five updated PDFs were generated, every page rendered and visually inspected, with no text outside the checked page margins.

Full traceability, signs, masks, equations, timing and limitations: [traceability.md](traceability.md). Motor thesis evidence: [Chapter_4_Evidence.md](Chapter_4_Evidence.md). Evidence is under ignored `review-evidence/2026-12-17-corrections`; distributable ZIPs and the review patch are under `output/review/2026-12-19`.

## Battery documentation finding

`Downloads/11/PROGRAMMER_GUIDE.docx` and its implementation script explicitly describe portable JavaScript without a MATLAB runtime. They reference `F:\Scripts for codex\Mr. Bernard\Battery_Energy_Management_Organised.slx` and `Battery_Model_Validation_2026-10-25`, not a bundled Mac file or configured native service. The shared ChatGPT link was inaccessible. The separate Bless FCEV SLX is not a substitute for that model.

Fresh local readiness returned HTTP 200, and two browser-driven shared-source runs produced different run IDs, source voltages (352.32 and 369.60 V) and corresponding output voltages. Separate battery-page runs at 50% and 75% initial SOC were exported. The last verified chain is browser → actual JavaScript model → fresh output/export. Direct browser-to-Simulink execution remains unverified because no licensed MATLAB runtime, corresponding battery SLX or configured native runner exists in this environment. The smallest next step for native verification is to supply that matching model/reference bundle on a licensed MATLAB/Simulink computer and its actual launch configuration/error log. No native success has been inferred from Django startup or cached results.

## Reproduce without shared services

Use the project’s existing virtual environment and dependencies. The review settings override the database with an isolated SQLite file and use in-memory email; they contain no credentials.

```sh
mkdir -p review-evidence/2026-12-17-corrections
PYTHONPATH=docs/dec17-corrections:. DJANGO_SETTINGS_MODULE=preview_settings .venv/bin/python manage.py migrate --noinput
PYTHONPATH=docs/dec17-corrections:. DJANGO_SETTINGS_MODULE=preview_settings .venv/bin/python manage.py seed_demo_data
PYTHONPATH=docs/dec17-corrections:. DJANGO_SETTINGS_MODULE=preview_settings .venv/bin/python manage.py runserver 127.0.0.1:8901 --noreload
```

The seed command creates synthetic local demo accounts; use its printed credentials only on this isolated preview. It does not reset production accounts.

```sh
.venv/bin/pytest -q
node --test tests/steering_response/*.test.mjs tests/wheel_slip/*.test.mjs tests/brakelab/*.test.mjs tests/edward/*.test.mjs tests/bless/*.test.mjs
ATU_BROWSER_CHANNEL=chrome .venv/bin/pytest -m e2e tests/e2e/test_home_learning.py tests/e2e/test_welcome_access_revision.py tests/e2e/test_bless_ui.py tests/e2e/test_brakelab_ui.py tests/e2e/test_steering_response_ui.py tests/e2e/test_edward_ui.py tests/e2e/test_wheel_slip_ui.py tests/e2e/test_battery_energy_ui.py tests/e2e/test_dec17_research_profiles.py -q
node scripts/corrections/brake-evidence.mjs
node scripts/corrections/edward-evidence.cjs
node scripts/corrections/shared-battery-evidence.mjs
node scripts/corrections/wheel-evidence.mjs
node scripts/corrections/fcev-evidence.mjs
```

Do not replace missing native records with generated browser results. Original-source and asset checksums are recorded in the evidence manifest. No physical-vehicle, total recovered-energy or thesis-readiness certification is made.

## Review and rollback

The patch contains tracked modifications and new source/test/asset files. Review it against the baseline before applying it elsewhere. Use a separate checkout/worktree for baseline comparison; do not reset a working tree containing unrelated edits. Stop only the review server you started and remove only its isolated review database to reset local data. Production and shared services need no rollback because they were not changed.
