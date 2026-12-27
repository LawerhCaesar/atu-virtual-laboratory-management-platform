# Authenticated engine starting • Follow-Up 02

This patch extends the existing course route. The controller and microphone reader still own starts. The eight views consume the same operating data. No hardware connects to the teaching simulation.

## Activate or restore

1. Apply the patch to a clean authorised fork based on `d0fe2e42875a8596fd4a415236bf70f677fcfc11` with `git apply --check Follow-Up-02.patch` and then `git apply Follow-Up-02.patch`.
2. Keep the existing account and course gates. Set `YANKSON_LEARNING_MODE=live` and `YANKSON_SIGNAL_LAB=on` in the isolated test environment. Collect static assets and restart the web process. The default for the new switch is off. Staff can also use the existing preview mode with `?learning=1`.
3. Open `/virtual-lab/ice/authenticated-engine-starting/` as an approved student. Check that Engine opens. Test the spoken phrase with an actual microphone, then the authorised command, wrong words, expired permission and cancellation before release. Record observed decisions separately from simulations. Keep audio and device credentials private.
4. Roll back with `YANKSON_SIGNAL_LAB=off` and restart. The prior two-view workspace should return. For a full source rollback restore the base revision and its collected assets. No database migration is needed.

## Student walkthrough

Use a practice match for simulated identity. To test recognition, select Test spoken command. To request a start, hold for about half a second, release, enable the microphone and speak the displayed phrase after Ready. A continuous hold of at least 1.50 seconds gives a separate direct request with default settings. A control step is 10 ms. The permission window lasts ten seconds.

Use Circuit to check the starter and run relays. Trigger wheels lets you select the crank and cam pickups separately. The crank wheel has one missing position in twelve. Over two turns it produces 22 pulses. The cam turns once and its wider tooth identifies the cycle. The default is four teeth. Select three, six or eight to compare.

In ECU signals the gold dots identify timed edges. A Hall input switches between high and low. An inductive VR signal changes with speed. The teaching conditioner produces a 2 ms pulse at an armed downward zero crossing. Until enough edges arrive the index or phase is unknown. The gauge shows plant speed. The measured rate averages the last interval and the received CAN value may be older.

Select Replay run and pause. Timing details lets you step between measured edges. Select any byte pair to see how the receiver reconstructs it. The low byte comes first. For example BB 02 means 187 + 2 × 256 = 699. The two angle pairs count tenths of a degree. FF FF means unavailable. The illustrative 0x180 packet arrives every 20 ms. Only the original speed frame, normally 0x100, feeds the start controller.

Use More views for Oscilloscope, Fault diagnosis and Components. Save your baseline before selecting a fault. Pause the model, choose a fault and perform a fresh start. After a bus interruption the rotating shafts can still generate pulses. A disconnected cam removes phase while crank speed remains available. Choose No fault and repeat to verify recovery. Use Restore and retest to reset wiring too.

## Verification and records

Run `node --test tests/yankson/*.test.*`, `node tests/yankson/voice-reader.cjs static/js/yankson`, `pytest -q` and `pytest -m e2e tests/e2e/test_yankson*.py`. Rebuild the script fingerprints with `python scripts/build_yankson_evidence_manifest.py` after changing scripts.

The numeric CSV retains 28 columns. JSON stores per-sample sensor metadata in `signalTrace.supplementary[].shaft.signals`. Version 2 includes the selected profiles, interval rates, estimated phase, transmission and received fields. Replay overrides do not edit recorded evidence. Earlier single-index records retain their original meaning. Missing version 2 measurements cannot be inferred from them. The wheel patterns and relative amplitudes are teaching examples.
