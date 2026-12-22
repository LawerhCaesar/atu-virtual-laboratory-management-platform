# Engine–Generator corrections · 22 December 2026

Request: [supplied correction brief](request.md). No deployment is part of this batch; use the existing release process.

## Implementation

- `templates/core/engine_generator.html`, `static/css/engine-generator.css`: continuous interactive test bench, cutaway/views, DC-link boundary, full-path overview, mobile cluster scroll region and readable secondary values. Useful component references live in the guide.
- `frontend/engine-generator-3d.mjs` → `static/js/engine-generator/assembly.bundle.mjs`: original locally bundled Three.js parametric geometry, orbit/zoom/keyboard navigation, fixed housings/stators, moving pistons/rods/crank/coupling/generator rotor and illustrative motor. Piston travel follows slider-crank geometry. Direct engine/generator rotation shares integrated selected-sample rpm with a 60× slowdown. Fuel/electrical/loss paths carry directional markers; motor feed is capped at power available toward demand. Violet dashed SOC support is a request signal, not energy.
- `static/js/engine-generator/ui.mjs`: recorded-sample replay/pause/resume, one existing playback loop, selected-sample scene/cluster/chart state, zero-fuel accounting warnings in cluster/results/print, selected-time versus whole-run efficiency, rounded negative-zero formatting, plain summary names and reproducible fuel assumptions. Numeric core, payload, CSV and JSON remain unchanged.
- `static/js/micro-hybrid/cluster.mjs`: backward-compatible optional data adapter. Original reference route: `/virtual-lab/hev/12v-micro-hybrid-stop-start/`. Original component: this file's `createCluster`; existing photo `static/images/micro-hybrid/genesis-cluster.jpg`, styles `static/css/micro-hybrid.css`, reference template `templates/core/micro_hybrid.html`. Same dial geometry, ticks, typography, needle artwork and illumination; Engine Generator uses left rpm/right kW and marks the rating.
- `static/js/engine-generator/project.json`: single project-credit source. Backend module student metadata and guide generation use Gyebi Offei Henry, string index `0125037M`. No empty portrait/biography or account identity changes.
- `static/js/engine-generator/learning.mjs`, generated guide JSON/PDF, guide scripts and image sources: basic explanations, model boundary, replay, fuel/efficiency interpretation, project credit and reference-photo/cluster licences.
- `templates/includes/module_student.html`: optional labelled index, absent for unaffected modules.

Build: `node_modules/.bin/esbuild frontend/engine-generator-3d.mjs --bundle --format=esm --minify --outfile=static/js/engine-generator/assembly.bundle.mjs`; then `node scripts/build_engine_generator_guide_data.mjs` and `.venv/bin/python scripts/build_engine_generator_learning_guide.py`.

## Numerical evidence (full precision comparisons before rounding)

Original maps, 120 s, 0.1 s, 43 MJ/kg, 20 L loaded / 55 L capacity:

| Scenario | Generated kWh | Unmet kWh | Peak kW | Result |
|---|---:|---:|---:|---|
| Reference gradual | 0.5896190751 | 0.0153785949 | 22.50 | PASS |
| Demand exceeds rating | 0.4923416667 | 1.0076583333 | 15.00 | PASS |
| Low SOC support | 0.7834840837 | 0.0108101818 | 28.50 | PASS |
| Pulsed | 0.5826722222 | 0.0545277778 | 25.20 | PASS |
| Disabled | 0 | 0.6000000000 | 0 | PASS |

Energy tolerance 0.00001 kWh, peak tolerance 0.01 kW. Reference fuel 157.5984286067 g; whole-run efficiency 31.322303077%. All five power-balance residual maxima below 1e-9 kW. Existing numerical tests exercise delay interpolation, rate limits, external disable, maps, streaming equivalence and exports. Defaults remain 1 s delay / 8 kW/s rise / 12 kW/s fall. Numeric disabled efficiencies remain zero for consumers; visible and printable undefined conversions say N/A.

## Verification record

- 14 numerical Node tests passed; 5 module route/permission/numerical-port pytest checks passed; Django check clean.
- First complete local Chrome suite: 14 browser tests passed, including original Micro-Hybrid tests, exports, map validation, live pause/hidden-tab behavior, desktop/mobile accessibility, cutaway/views, Step (0.1 s / two samples), immutable replay samples, fuel warning, 768 px state checks, graphics fallback and printable guide.
- Visual review identified and corrected a narrow-view camera framing issue. Final local Chrome recheck: 10 passed (revised module at 390/768/1440 px, printable guide, replay/step/reset, recording, fallback and original Micro-Hybrid behavior). Additional five-preset browser-control and final graphics-fallback run: 2 passed. The five-preset test initially expected an incorrect displayed surplus of 5.529; it now checks the actual full-precision value against 5.53 ±0.01 and the correctly rounded 5.53 kW label. No model change was needed.
- PDF first page rendered and visually checked; no native Simulink validation or physical machine testing performed.

Evidence is under ignored `review-evidence/2026-12-22-gyebi/`, `test-results/engine-generator/` and `test-results/engine-generator-revision/`. Recording is `test-results/engine-generator/engine-generator-preview.webm` (automated local browser, no microphone audio). A transient sign-in-field timeout occurred on the first final recheck; retained in test artifacts. A later retry request had an automatic approval-review timeout before execution, then successfully started on the permitted retry.

## Limits

The assembly is original parametric teaching geometry, not manufacturer CAD, a photogrammetric scan or a validated physical rig. The end of the quantitative model is generator electrical output at the DC link; downstream rectification/inverter/motor is illustrative, and external SOC is fixed. No measured AC, motor rpm/torque, range or battery charging is invented. Inter-sample angular integration is a visual construction, not a combustion solver. Fuel depletion is accounting only; hypothetical continued operation is prominently labelled. The fixed power dial covers 0–60 kW; larger configured powers remain numeric/chart values beyond the dial range. Phone cluster uses a local horizontal scroll region to preserve readable original geometry. Public production behavior has not been tested for this batch.
