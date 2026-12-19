# Edward — Chapter Four evidence for review

Review completed locally on 19 December 2026, from baseline commit `6b347d2474ae8ed54b45a5e6987e84eb5cb49cbd`. This file supplies evidence for a later dissertation revision; the dissertation was not edited. It does not certify native execution or physical vehicle performance.

## Before and after

| Requirement | Previous condition | Local result | Status / evidence |
|---|---|---|---|
| Switched solver | Original 10 kHz preset used 2 µs | Default 0.5 µs; explicit legacy 2 µs retained; averaged mode remains 20 µs | Passed, `edward/refined-solver.json`, `legacy-solver.json` |
| Full refined run | Previous browser budget 1,500,000 steps could not cover 2,400,000 | Refined 1.2 s run performs 2,400,000 steps; switched budget 5,000,000, averaged budget 1,500,000; excess work rejects without coarsening | Passed, solver metadata and numerical tests |
| Fine export | Legacy final 20 ms: 10,001 samples | Refined final 20 ms: 40,001, including both endpoints | Passed, `refined-fine.csv`; browser download check |
| Responsiveness | Main-thread cooperative calculation | Dedicated browser workers; progress, cancellation and recovery retain the declared solver | Passed, motor browser checks; no backend worker is implied |
| Source mode | Bounded standalone source | Explicit actual BEV battery-engine co-simulation, with paired current/voltage/SOC records | Passed locally, `shared-50pct.json`, `shared-75pct.json`, `shared-current-limit.json` and fresh browser exports |
| Resistance | Standalone cable/feed resistance | Battery internal resistance added once in series with the separate cable resistance; pack terminal voltage separately calculated | Passed, contract and assertions |
| Readiness/stale/loss | No external BMS service exists | Actual battery allowance determines local readiness; negative tests inject unavailable/stale/lost readiness into the adapter | Passed as adapter fault tests, not an external-service certification |
| Native browser launch | No configured MATLAB service | Native execution displayed unavailable; no fake native response or runner added | Unverified: licensed MATLAB/R2024b, matching SLX and full records unavailable |
| InitFcn override | Brief reports native model resetting requested interval | Cannot inspect/execute missing `Edward_BEV_All_In_One.slx` | Unverified |
| Native 46-channel agreement | Brief reports 184 historical comparisons across 12,204 points | Historical embedded checkpoints retained on their actual legacy clocks; no fresh full native comparison | Unverified: `Edward_ATU_Test_Records.zip` and native exports absent |

## Solver convergence — not cross-implementation agreement

Full-run common saved timestamps, 1,201 samples, refined 0.5 µs candidate versus 0.25 µs browser reference. NRMS (%) = 100 × RMS(candidate − reference) / max(1, RMS(reference)), in each signal’s engineering units. Criterion ≤1%.

| Signal | NRMS % | Maximum absolute error | Result |
|---|---:|---:|---|
| Motor speed (rpm) | 0.002772 | 0.233371 rpm | Passed |
| Motor torque (N m) | 0.289808 | 0.231043 N m | Passed |
| DC-link voltage (V) | 0.000678 | 0.015058 V | Passed |
| Source current (A) | 0.543470 | 0.150581 A | Passed |

Unrounded values and counts: `edward/convergence.json` and `convergence-summary.csv`. Recorded and solver-resolution final-window traces are supplied for baseline, lower supply, original switched, lossy converters, refined switched and 0.25 µs convergence cases. Inputs are exported separately. Execution-time measurements in each solver JSON are local wall-clock observations, not performance guarantees.

## Baseline recovery and sensitivity

Baseline motor speed reaches 1,475.879020 rpm at 2.033 s after the load step, then returns within 1% at 2.073 s. Settled buck and boost outputs are 300.00000079 and 399.99999914 V. See `edward/baseline-recovery.json` and the raw baseline recording. These values were calculated, not hard-coded into the model.

The frequency test uses switched fine waveforms at 10 and 20 kHz and verifies different carrier/gate traces at common times. A lowered modulation ceiling is shown to bind and reduce attained speed. Charge allowance is exchanged in shared mode, but this positive-speed motoring model does not establish a regenerative or charger experiment. Do not turn an inactive charge setting into a claimed charging validation.

## Actual execution chain

Browser Calculate → range/schema validation → standalone or shared calculation worker → JavaScript RK4 drive engine → fresh returned traces → plots and CSV. Shared mode imports the actual `battery-platform-kit.mjs` engine. Its SOC/temperature update remains at one second using interval-average drive current; source limits are held between those battery updates. A partial final interval is observed without inventing a fractional battery state step. Initial DC-link voltage uses the actual shared pack OCV. Independent converter sources remain separate.

Run metadata identifies the actual browser engine, clock, settings, timestamps and run ID. Fresh browser exports are under `browser-final/edward-shared-50.json` and `edward-shared-75.json`. They do not represent server-side or native MATLAB jobs. Fault-injection callbacks are test-only and are distinguished from the real in-process engine exchange.

## Consequences for Chapters Three to Five / Tables 4.7–4.10

Update switched-method spacing, step count, fine-window count, resource limits and worker execution description. Keep standalone and shared-source evidence in separate tables. Replace any inference of direct browser-to-Simulink execution with the actual execution chain above. Preserve historical native evidence as historical, and repeat full 46-channel comparisons against a fresh refined native run before asserting current native agreement. Do not derive vehicle range, road validation or charging-system conclusions from this motoring/converter experiment.

All raw evidence paths in this document are relative to the supplied Edward evidence ZIP. Source code and reproducible scripts are included. No native files or screenshots have been fabricated to fill missing references.
