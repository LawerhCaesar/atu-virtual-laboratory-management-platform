# Engine–generator timing retest, 24 December 2026

[Production route](https://atuvirtuallab.com/virtual-lab/hev/engine-generator/) · [Render release commit](https://github.com/LawerhCaesar/atu-virtual-laboratory-management-platform/commit/290de444f2d6cc86e8e871f33e5fa07cfd2313b4)

The signed-out route redirected to sign-in. Render reported the above commit live. The public engine, interface and assembly files matched that commit byte for byte, including with a cache-busting query. Production contains model 1.1.0 and maps 2026-10. There is no timing selector in that version. The view serves one template for authorised users. The assembly bundle draws the simulation and the numerical calculation runs in engine.mjs.

## Local candidate

Model 1.2.0 uses **Advanced settings → Generation ramp timing → Elapsed time after delay** by default. Select **Legacy replay (1.1.0)** for historical runs. Scenario files from versions 1.0.0 and 1.1.0 automatically use legacy timing. New scenarios, full results and CSV metadata store the mode. The map version remains 2026-10.

The limiter previously counted the whole interval ending at the delay boundary. The new convention counts only the part after the delay. It keeps the original demand, delayed target, time grid and trapezoidal integration. For a 0.15 s delay and 0.1 s steps the first increment at 0.2 s uses 0.05 s.

| Reference case | Legacy | Elapsed |
|---|---:|---:|
| Output at 1.0 s (kW) | 0.8 | 0 |
| Output at 1.1 s (kW) | 1.6 | 0.8 |
| Output at 2.0 s (kW) | 8.8 | 8.0 |
| Generated energy (kWh) | 0.589619 | 0.589089 |
| Unmet energy (kWh) | 0.015379 | 0.015908 |
| Fuel (g) | 157.598429 | 157.459383 |

Run the 18 kW gradual profile at 60% SOC with generation enabled, 30 kW rating, 1 s delay, 8 kW/s rise, 120 s duration and 0.1 s steps. Select Run complete scenario, then Export full JSON. Inspect the three timestamps directly in the 1,201 samples. Repeat with only delay changed to 2 s. Expect 0, 0 and 0.8 kW at 1.9, 2.0 and 2.1 s.

The supplied native totals are 0.589090 kWh and 157.460112 g. These differ slightly from the browser. Establishing the cause requires the native trace and solver outputs. No fresh Simulink run was performed. Keep historical thesis results labelled with their original model version.

## Release checks

Use a new signed-in production session after publication. Verify the printed model, maps, timing and timestamps against a downloaded JSON file. Check the native Chrome print preview at A4 with headers and footers disabled. Local automated print checks use Chromium PDF rendering, which does not exercise the operating-system dialog.

## Additional checks against the timing follow-up

The five teaching scenarios and the 60 s custom scenario ran in local Chrome and Node. The evidence file comparison.csv lists energy, unmet energy, mass, balance residual and maximum pointwise differences. For each case, the new legacy mode reproduced all original Node samples from commit 290de44 exactly. The maximum difference in generated power between Chrome and Node for elapsed timing was 7.11 × 10⁻¹⁵ kW. Both use the same browser equations, so this checks consistency across runtimes only.

| Profile | Earlier energy (kWh) | Elapsed energy (kWh) | Elapsed fuel (g) | Elapsed unmet (kWh) |
|---|---:|---:|---:|---:|
| Gradual | 0.589619 | 0.589089 | 157.459383 | 0.015908 |
| Rating limited | 0.492342 | 0.491925 | 127.326485 | 1.008075 |
| Low charge support | 0.783484 | 0.782778 | 201.212111 | 0.011354 |
| Pulsed | 0.582672 | 0.581972 | 157.618188 | 0.055228 |
| Disabled | 0 | 0 | 0 | 0.600000 |
| Custom | 0.368360 | 0.367451 | 98.641132 | 0.062828 |

The legacy custom result rounds to the reported 0.36836 kWh. The changed timing accounts for the new value. Direct trapezoidal integration of both web histories matched their own totals within 10⁻⁹ kWh and 10⁻⁹ g. This does not resolve the native solver difference.

For the built-in pulsed case, demand falls from 25.2 to 10.8 kW at 10 s. Its delayed target falls at 11 s and generated power reaches 24 kW at that sample. Both web modes have the same falling edge there. The timing change governs elapsed time at initial generation, leaving subsequent pulse edges unchanged. See pulse-edges.csv for timestamps around rising and falling edges. The supplied custom pulse and built-in pulse are not assumed to be C4.

The full JSON, saved scenario, restored scenario and CSV pairs document the reload. The test uses the actual HTML file input through Playwright. Invalid JSON used to disable Run even though no valid inputs had changed. A rejected file now leaves form validity unchanged. Direct invalid edits still block calculation. The desktop file picker and native print dialog require separate manual checks.

### Pending native evidence and thesis impact

The [original shared conversation](https://chatgpt.com/share/6adce024-70e4-83ea-bbf8-a42e812ab059) yielded EngineGenerator_FuelToElectric_SelfContained.slx and EngineGenerator_FuelToElectric_Simulink_R2024b_Package.zip. The package includes the original nine-case design and Expected_L9_Summary.csv. Its expected figures are reference calculations. They are not observed MATLAB runs.

Chrome and Node completed each L1–L9 case in legacy and elapsed modes. Generated power agreed within 1e-6 kW at all 21,618 timestamps across these runs. Legacy matched all ten reference metrics within 1e-8 when using the package sample mean for utilisation. The dashboard uses a trapezoidal time average, so both values are retained in L9-comparison.csv. L7 elapsed energy was 1.019967063 kWh against 1.020922947 kWh in legacy mode, a reduction of 0.000955884 kWh. This accounts for the magnitude reported for L7 without independently verifying native solver output.

The later Gyebi_Engine_Generator_R2024b.slx and Gyebi_Verification_Evidence.zip were not identified in that shared conversation. C1–C4 definitions, native trace integration, C4 edge alignment and Windows R2024b model replay remain open. P1-replay.csv provides 1,201 browser timestamps and the five channels for offline comparison. Fuel-to-electric efficiency is a ratio, utilisation is a percentage. The file does not demonstrate a native run.

Preserve the original thesis figures and tables. Flag plots of startup, time to demand, delayed target and pulse response, plus tables of generated electricity, fuel use, losses, unmet demand, efficiency, utilisation and cross-platform errors. Separate historical and revised results by timing mode. The thesis was unavailable for exact table and figure numbering.
