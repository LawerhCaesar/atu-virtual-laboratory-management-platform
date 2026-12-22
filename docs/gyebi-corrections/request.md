# Codex implementation prompt | ATU Virtual Laboratory · HEV

Update the existing [Engine–Generator Fuel-to-Electric Laboratory](https://atuvirtuallab.com/virtual-lab/hev/engine-generator/) in the platform repository. Implement and test the changes. Keep the route, permissions, experiment controls, calculation engine, charts, integration payload and export formats working. Limit changes to this module and any necessary backwards-compatible shared components. Leave deployment to the existing release process.

A student should be able to start a run, watch the engine turn the generator, follow the electricity to the traction motor and explain why the power reaching the DC link differs from the power requested. Make that possible from one view.

## 1. Correct the project credit

Replace “Student name to be confirmed” in “The student behind this module” with the following two labelled fields.

| Field | Display exactly |
|---|---|
| Student name | Gyebi Offei Henry |
| Index number | 0125037M |

Store the index as a string. Keep the leading zero and the final M. Use the same module metadata wherever the project author appears, including any guide and printed credits. Keep the signed-in user's identity and experiment records separate. Hide the empty portrait and biography placeholders until genuine content is available. Do not invent a biography or generate a portrait.

## 2. Rebuild “Energy in Motion” as a working 3D assembly

The current view uses four separate photographs and a narrow flow diagram. Replace the main display with a continuous, interactive 3D test bench. Move useful reference photos and their credits into the guide. Remove obsolete photo instructions from the main view. Use a clear title such as “Follow the power from fuel to motor”.

- Use the platform's existing 3D renderer where possible. Create or source appropriately licensed, locally hosted 3D geometry with separate moving parts. Use realistic proportions, cast and machined metals, copper windings, rubber mounts, fuel lines, high-voltage cables, contact shadows and consistent lighting. A still render, moving photograph, looping video or collection of labelled boxes does not meet acceptance.
- Frame the entire assembly in a three-quarter view. Place the fuel tank and line on the left, a detailed combustion engine and generator on a common bed in the centre, and the electrical hardware and traction motor on the right. Keep the shaft coupling visible and the machines coaxial. Provide a cutaway toggle to expose pistons, connecting rods, crankshaft, generator rotor and stator, motor rotor and output shaft. Outer housings and stators stay fixed.
- Trace the complete path in order. Fuel feeds the engine. The crankshaft drives the coupling and generator. Generator output passes through rectification to the DC link, then through the inverter to the traction motor and its output shaft. Keep the engine mechanically separate from the traction motor. A battery indicator branches from the DC bus as external context. Keep the signal for low-SOC support visually distinct from energy flow.
- Anchor readable labels to parts with short, non-crossing leaders. Add views for Whole system, Engine, Generator, DC link and Motor, with orbit, zoom and Return to overview. Retain a small overview of the full path during close-ups. Selecting a component should explain what enters, what leaves and which value is measured by the model.
- Synchronise crankshaft and generator rotation to engine rpm for the depicted direct coupling. Use a consistent visual slowdown for inspection and label it. Drive piston motion from crank angle and rod geometry. Use directional pulses along real lines and cables. Distinguish fuel, mechanical power, electrical power and losses with labelled colours and arrowheads. Show engine and generator losses leaving their respective components. Scale flow strength to actual power and stop it at zero. A classroom demonstration must remain understandable with motion disabled.

### Respect the model boundary

The quantitative study ends at generated electrical power at the DC link. Draw a clear boundary there. Mark the inverter, motor and output shaft as “Illustrative downstream operation” unless a verified connected motor model supplies their data. Show motor rotation qualitatively when power is available to meet demand. Never infer motor rpm, torque, wheel speed, AC waveforms, vehicle range or measured battery charging from generator kW. Keep external SOC fixed. Do not add a driving animation or a mechanical path from engine to wheels.

For the teaching overlay, use the smaller of nonnegative demand and generated power as the portion available toward demand. Label any positive excess “Surplus at DC link”. Show unmet demand separately. A support request is a target and can differ from actual surplus during delay, ramping or saturation. Do not count surplus as delivered traction power. Preserve the original model outputs.

## 3. Reuse the Genesis cluster

Find the Genesis instrument cluster already used in the other platform work. Search the repository for its component, assets, styles and usage. Identify the reference route and component path in your completion report. Reuse that implementation with a module-specific data adapter. Preserve its dial geometry, typography, graduations, needle behaviour, central display, illumination and warning treatment. If the shared implementation is unavailable, identify the missing dependency and request its location before claiming visual parity. Do not substitute a generic dashboard.

- Keep the cluster visible alongside or directly below the assembly. Use the left dial for engine rpm and the right for generated kW with the rating marked. Put the animated power path in the centre with demand, output and shortfall visible together. Use compact secondary readouts for fuel flow in g/s, shaft kW, instantaneous efficiency, utilisation, tank level and fixed external SOC. Keep whole-run efficiency separately labelled.
- Use one selected simulation sample and one playback clock for the scene, cluster, chart cursor, time and readouts. Interpolate only for drawing. On Step or timeline seek, snap to the correct state. Pause freezes moving parts, pulses and needles. Reset clears the old state. Resume must not create a second animation loop. Pacing changes viewing speed only.
- Show OFF, DELAYED, RAMPING, GENERATING and LIMITED as appropriate. Keep playback state separate from operating state. At a completed or paused sample retain the recorded values and show the time. Provide Replay after “Run complete scenario” so students can watch the recorded sequence without calculating a different run.
- Give the assembly enough width on desktop. Collapse setup controls when useful. Stack the cluster and scene on phones with readable labels, keyboard controls, a motion toggle and reduced-motion support. Offer a labelled dynamic schematic if 3D is unavailable. Keep the numerical experiment usable during loading and on graphics failure.

## 4. Address findings from live testing on 22 December 2026

1. **Fuel budget.** With 0 L loaded the reference run still reported 0.589619 kWh, 0.212971 L required and a 0.212971 L deficit. The page explains this after calculation. Surface “Fuel budget only · running out does not stop this calculation” beside the input before Run. When required fuel exceeds loaded fuel, keep a visible warning on the cluster, results and printout. Distinguish required, loaded, remaining and deficit litres. Mark continued operation as hypothetical. Preserve the reference calculation and avoid implying that an empty tank physically supplies fuel.
2. **Time and efficiency.** At 120 s the reference sample showed 31.218% while the run summary showed 31.322303%. Both are useful. Label them “At selected time” and “Whole run” and explain the latter as total generated energy divided by total fuel energy. With the set disabled both energies were zero. Show “N/A · no fuel input” for undefined conversion efficiency and electricity per litre in the interface and report. Preserve numeric compatibility for existing consumers.
3. **Readability.** The loss chart displayed a tick of −0. Normalise rounded negative zero in labels and tooltips only. Replace internal field names such as generatedEnergyKWh in the visible summary with plain labels and units. Keep raw keys in technical exports. Make the summary identify the starting fuel, capacity, density and price assumption so the fuel figures can be reproduced.
4. **Status wording.** The initial page could show “Paused because tab was hidden” at 0 s with one sample. Reproduce with a fresh idle page and a tab switch. Only show that message if an active run was actually suspended. Keep Ready, Paused, Complete and Inspecting recorded sample distinct.

## 5. Prove the changes work

Repeat the five built-in scenarios with the original demonstration maps, 120 s duration, 0.1 s interval, 43 MJ/kg fuel, 20 L loaded and 55 L capacity. These are observed browser results from model 1.1.0, not native Simulink validation. Use them as regression checks. Compare full precision before rounding, allowing 0.00001 kWh and 0.01 kW for the displayed references.

| Preset | Generated kWh | Unmet kWh | Peak kW | What to check visually |
|---|---:|---:|---:|---|
| Reference gradual demand | 0.589619 | 0.015379 | 22.50 | Output follows the delayed request. At 120 s demand is 18 kW and output is about 17.53 kW. |
| Demand exceeds rating | 0.492342 | 1.007658 | 15.00 | With 45 kW requested, show LIMITED and 30 kW shortfall once settled. |
| Low SOC support | 0.783484 | 0.010810 | 28.50 | External SOC stays at 20%. Show 6 kW requested support. At 120 s show about 23.53 kW generated and 5.53 kW surplus. |
| Pulsed demand | 0.582672 | 0.054528 | 25.20 | Show the request changing before the generator responds. |
| Disabled generating set | 0 | 0.600000 | 0 | No rotation, fuel use or electrical flow from the set. Demand remains visible. |

Verify the default 1 s delay, 8 kW/s rise and 12 kW/s fall. Check the reference fuel mass of 157.598 g and whole-run efficiency of 31.32%. Confirm that fuel power equals electrical output plus both losses within the existing model tolerance. Keep the integration payload, CSV and JSON consistent with the numerical results.

Exercise Step from reset (0.1 s, two samples), live start, pause, resume, reset, replay, chart seeking, scenario changes, 1×/10×/60× pacing, zero fuel, reduced motion and graphics fallback. Check 390 px, 768 px and 1440 px widths for clipping and label collisions. Verify student details after refresh. Test shared cluster behaviour on its original page as well.

Return the changed paths, the Genesis reference used, a short pass/fail table with measured values, and a brief screen recording showing startup, power transfer, a load change, pause and reset. Include a mobile view and any outstanding limitations. Report separately what was actually run and what remains unverified.
