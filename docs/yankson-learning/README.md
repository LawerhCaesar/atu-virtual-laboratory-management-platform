# Authenticated starting learning lab

The candidate extends the course-protected starting experiment from cbd875a. The feature setting is YANKSON_LEARNING_MODE. The default preview setting allows a lecturer or administrator to open the existing route with `?learning=1`. The ordinary link keeps the standard interface. Set the value to off to disable the new workspace. Use live for all authorised course users only after the human speech review. A settings change takes effect on process restart. No changes to account roles, stored exercises or the 28-column controller format are required.

## First trial

1. In the new workspace choose practice identity for a simulated match, or complete the existing device verification. Device verification cannot measure how long you touch the screen.
2. Select Test microphone, allow access, check the live waveform and stop the test. Test spoken command checks the complete phrase “Hey Start” without requesting a start. If recognition fails, inspect the diagnostic message before trying again. Voice diagnostics includes on-device recognition.
3. Hold the contact pad for about half a second, release, select Enable mic and wait for Ready before speaking. Compare the permission timer with the final decision. Repeat with wrong words, then wait out a fresh ten-second window. Neither case should start the engine. Hold past 1.50 seconds for the separate direct route.
4. Select Technical circuit. Follow the two relays. K1 supplies the starter command. K2 keeps the run supply active after the starter releases. A command alone cannot prove voltage reached its load. With 12.6 V and 0.07 ohm total resistance, calculated current is 180 A. A 0.01 ohm cable drops 1.8 V, leaving 10.8 V for the starter.
5. Open the CKP + CMP scope. Two crankshaft turns correspond to one camshaft turn. At 800 crank rpm the cam turns at 400 rpm. The illustrative missing-tooth pattern produces 22 crank pulses and one cam pulse over 720 crank degrees. At rest the traces are flat. These are analytical teaching patterns.
6. Save a baseline before resetting. Under Advanced inputs disconnect CMP. Repeat the direct start and compare a turning crankshaft with valid speed and no combustion. Repeat with CKP disconnected and watch received speed expire. With CAN disabled separately, both local signals may still be present. Restore and retest.
7. Replay lets you inspect a single 10 ms step, ten steps or a marked event. Open the measurement section for sample-specific readings. Compare saves three in-memory snapshots. Export before leaving. The original CSV and JSON controls are under Additional diagnostics and exports. JSON includes versioned shaft data inside signalTrace.supplementary when the new workspace is enabled.

## Control map and evidence

The original contact, identity, microphone, phrase test and command readers are moved under the engine. The left drawer retains device setup, custom phrases, model pacing, simulated events, wiring, electrical settings, parameter checks, CAN faults and lecturer exercises. The original stand, byte display, charts and recorded trials remain in the diagnostics disclosure. Recorder settings are accessible through Record and review. The practice worksheets have local self-check answers. The lecturer-only bench sets one fault for a supervised exercise. Existing server permissions still apply to saved assignments. Never enter confidential answers in shared instructions.

Use the supplied verify.cjs against static/js/yankson/engine.js, then run the Django tests and browser suite. Record device, build, browser, input source, final match, controller decision and state separately. Only an observed human trial counts as microphone acceptance. Do not retain voice recordings or biometric data.
