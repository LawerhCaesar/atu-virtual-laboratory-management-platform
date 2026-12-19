# Traceability and execution boundaries

This correction batch is local. It does not certify the thesis or a physical vehicle. References to native channels mean their preserved interface, not a fresh MATLAB execution. Revised thesis objective wording and SLX block names cannot be established from missing files; the groupings below are provisional engineering workstreams.

## Wheel-slip research profile

| Workstream | Written requirement | Implementation | Signals / units | Verification | Native block |
|---|---|---|---|---|---|
| Longitudinal wheel dynamics | Quarter-force scaling, mass, radius, inertia, signed Burckhardt law | `research.mjs`: `simulateResearch`, `tyreCoefficient` | vehicleSpeedMps m/s, wheelAngularSpeedRadS rad/s, tyreForceN N/wheel, distanceM m | Free coast, analytical tyre peak, sign, repeatability tests; CHK-01 | Unavailable |
| ABS feedback | Moving brake window, selected-road band, actuator delay/rates, brake priority | Sampled controller in `simulateResearch` | requested/commanded/applied brake N m, brakeSlip ratio, controllerMode, controllerUpdated | ABS-01…04, timed road event continuity, cutout, bounded torque | Unavailable |
| TCS feedback | Moving traction window, selected-road band, drive actuator, mutual exclusion | Same versioned controller; separate drive state | requested/commanded/applied drive N m, driveSlip ratio, roadClass, effectiveThrottle | TCS-01…03, main wet launch → brake example; paired controller-off | Unavailable |
| Analysis / comparison | Full-rate metrics, masks, both stopping origins, paired manifests | `researchMetrics`, `researchCsv`, worker/UI adapter | RMSE ratio, in-band %, torque IAE N m s, lock/spin/intervention s | ROB-01 matrix and plant refinement; export parity tests | Equations 3.25–3.29 exact manuscript wording unverified |

The educational `1.0.0-spec` equations/defaults remain the default legacy configuration. Research `2.0.0-research-written` uses the new written calibration, separate plant/controller clocks, timed roads and RK4 continuous dynamics. RK4 replaced the initial local Euler prototype after its slip KPIs failed the refinement criterion. This numerical method is disclosed; it is not asserted to match the unavailable native solver.

Plant order: apply road/pedal events, sample current slip, update controller on its clock, record right-continuous commands and current states, integrate the held-command actuator and plant to the next plant instant. Road events must align with the controller clock. Demand events must align with the plant clock. Initial wheel surface speed equals road speed, torque and distance zero. Quarter mass is full mass/4; aero and rolling forces use quarter scaling.

Control KPIs use all saved plant samples with road speed ≥1 m/s and relevant effective pedal active. RMSE and band percentage use that inclusive sampled window. Duration/IAE integrate left-endpoint intervals and exclude the final zero-duration endpoint. Lock/spin threshold is 0.95. Stop is ≤0.1 km/h after brake onset. The <0.02 m/s brake-hold projection is disclosed in source. Raw peaks are never filtered or capped. A negative out-of-domain Burckhardt coefficient is protected at zero for applied tyre force; both raw and applied coefficients are recorded. The legacy-only scalar friction slider is hidden in research mode. Illustrative-domain warnings flag surface speed >250 km/h or absolute slip >1.5; these are declared presentation-domain limits, not validated vehicle limits. FNV-1a-32 is an integrity checksum, not cryptographic authentication.

ROB sensitivity uses mass ±10%, inertia ±20%, radius ±5%, actuator constants ±50%, controller 2.5/5/10 ms (2.5 ms uses a compatible 0.5 ms plant), then half plant step with controller fixed at 5 ms. The main convergence table uses ABS-02, a wet-road braking case. It is not a claim of convergence for every possible input. Native INT-01 remains unverified: no frozen verified SLX trace exists locally.

## Brake allocation

`model.mjs` takes an explicit profile. Guide calculations retain their original interpretation. Wilson study treats motor and battery power limits as electrical boundaries, derives path efficiency once (drive × motor/inverter), and applies the speed factor once to all three force candidates. Tied candidates are exported together; the legacy deterministic primary code is retained. `interface.mjs` supplies all eleven symbolic input mappings and output units. Manuscript numeric codes and live neighbouring-module integration are unverified. The mock contract test is labelled as such.

Supplied original evidence is preserved under `review-evidence/2026-12-17-corrections/brakelab-original`. Fresh study outputs are under `brakelab-after`; the original independent `verify.py` passes all eight supplied checks. A 0.05 s interface sampling declaration does not turn the operating-point allocation or kinematic playback into a validated vehicle stopping solver.

## FCEV

`engine.mjs` and `graph.mjs` remain unchanged. Native 106-channel vectors, flags and raw CSV format remain intact. `eligibility.mjs` separately evaluates completion, the entire history's peak shortfall and unmet energy, grids, paired route/load, gross mass, fuel inventory and prices. Its shared decision feeds overview, comparison, cost displays, study metadata and Markdown report. Battery-only failure does not disqualify an otherwise supported FCEV/diesel pair. Individual recorded segment observations and native flags remain available. USD conversion affects presentation only. Target-SOC charging remains distinct from initial-inventory refill.

## Steering

Only integration timing changed. The continuous bicycle equations, state order, eleven outputs and output grid remain. RK4 intervals split at every step/doublet event. Piecewise forcing is one-sided within each segment; reported algebraic input is right-continuous. Sine stages use their actual times. A separate affine matrix-exponential test validates lateral states and heading for on/off-grid events; it is not a native reference.

## Edward and battery

Browser Calculate → validated settings → dedicated worker → portable RK4 drive engine → returned fresh traces → existing plots/CSV. Shared mode uses a module worker importing the actual `battery-platform-kit.mjs`; no mock/provider replacement is used in that mode. The battery is its existing whole-second Euler implementation. Interval-average current advances its state once per second; voltage/limits are held over that second. Battery internal resistance is included once in series with the separate cable resistance. JSON retains paired battery records, timestamps and run ID. The existing battery API has no network readiness or freshness service: the adapter derives local readiness from its actual current allowance. A sourceStatus callback exists solely for explicit negative-test fault injection; those readiness/stale tests do not demonstrate an external BMS service. A fractional last interval is observed without a fractional battery-state update. Charging/regeneration is unsupported by the positive-speed motor experiment. Independent converters retain their own sources.

Standalone switching: min(0.5 µs,1/(200×frequency)); 20 µs averaged. The 2 µs legacy cap is explicit. Refined/legacy native comparisons must use matching clocks. Original portable runtime is archived byte-for-byte under `docs/reference/edward/portable-legacy-1.0.0.js`. Historical embedded checkpoints run with their actual legacy clock. Fresh MATLAB execution and SLX InitFcn inspection remain unverified.

The battery page itself runs in the browser. The source guide's native files are Windows F: references, absent here. No configured authenticated MATLAB service or actionable native launch error was found in the supplied material. An isolated Django startup succeeds, but startup alone and browser simulation do not demonstrate browser-to-Simulink execution.
