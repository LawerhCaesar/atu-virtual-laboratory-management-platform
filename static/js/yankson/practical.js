/* Review-only browser/device and functional-circuit adapter. No physical actuator endpoint. */
(() => {
  const $ = (s) => document.querySelector(s),
    lab = window.YanksonLab,
    desk = $("#yp-workbench");
  if (!lab || !desk) return;
  const wires = [
    [
      "power",
      "Battery → fuse → regulated controller supply",
      "Power / protected supply",
      7,
      0,
      "Controller supply is disconnected. Outputs are inhibited.",
    ],
    [
      "reference",
      "Common reference → controller / transceiver / ECU",
      "Power / common reference",
      8,
      0,
      "Common reference is missing. Teaching interlock inhibits operation.",
    ],
    [
      "interlock",
      "Emergency stop and stand interlock → controller permit",
      "Command / permit",
      8,
      0,
      "Stand interlock circuit is open.",
    ],
    [
      "match",
      "R503 identity result → ESP32 match input",
      "Data / functional UART result",
      1,
      0,
      "R503 identity-result path is disconnected.",
    ],
    [
      "contact",
      "Contact-presence source → ESP32 contact input",
      "Command / contact timing",
      0,
      0,
      "Contact-presence signal cannot reach the controller.",
    ],
    [
      "voice",
      "Voice command ID → ESP32 command input",
      "Data / functional command",
      4,
      0,
      "Voice command path is disconnected.",
    ],
    [
      "canh",
      "SN65HVD230 CANH → ECU CANH",
      "Feedback / twisted pair",
      9,
      1,
      "ECU RPM feedback cannot reach the controller because CANH is disconnected.",
    ],
    [
      "canl",
      "SN65HVD230 CANL → ECU CANL",
      "Feedback / twisted pair",
      9,
      1,
      "ECU RPM feedback cannot reach the controller because CANL is disconnected.",
    ],
    [
      "transceiver",
      "ESP32 CAN TX/RX ↔ SN65HVD230 logic interface",
      "Feedback / 3.3 V transceiver",
      9,
      1,
      "Controller/transceiver interface is disconnected.",
    ],
    [
      "starter",
      "ESP32 start → protected driver → starter relay / solenoid",
      "Command / protected driver",
      14,
      0,
      "Starter driver path open: teaching equivalent inhibits ignition and applies resisting load; no physical starter endpoint.",
    ],
    [
      "run",
      "ESP32 run → protected driver → run-supply relay",
      "Command / protected driver",
      14,
      0,
      "Run-supply path is disconnected: virtual ignition is disabled.",
    ],
  ];
  const paramDefs = [
    [1, "Short contact minimum", "s", 0.05, 1.4],
    [2, "Long contact minimum", "s", 0.2, 5],
    [3, "Voice permission duration", "s", 1, 30],
    [4, "Original crank deadline", "s", 0.5, 10],
    [5, "Running RPM threshold", "RPM", 100, 3000],
    [6, "Running qualification", "s", 0.01, 2],
    [7, "CAN freshness", "s", 0.02, 2],
    [8, "CAN frame period", "s", 0.01, 0.5],
    [11, "Stopped RPM upper bound", "RPM", 0, 200],
    [20, "Voice event maximum age", "s", 0.1, 2],
  ];
  desk.insertAdjacentHTML(
    "beforeend",
    `<div class="yp-status-grid"><p id="yp-voice-source">Voice: not enabled</p><p id="yp-contact-source">Contact: none</p><p id="yp-identity-source">Identity: not selected</p><p id="yp-engine-state">Virtual engine: LOCKED</p></div>
 <button id="yp-check" class="btn btn-outline-primary">Check this device</button><p id="yp-capabilities" role="status">Device capabilities not checked.</p>
 <label><input id="yp-practice" type="checkbox"> Practice identity (simulated match)</label>
 <p>Use device verification below for a real signed authentication response. Practice identity remains a separate simulation option. External R503 contact transport is not configured.</p>
 <div class="yp-start-grid"><section><h3>Authorize by contact</h3><button id="yp-hold" class="yp-hold" type="button" aria-describedby="yp-thresholds">Press and hold here<br>Touch, pointer or Space / Enter</button><output id="yp-contact-timer" aria-label="Measured contact duration" aria-live="off">0.00 s</output><p id="yp-contact-classification" role="status">Not held yet.</p><p id="yp-thresholds"></p><progress id="yp-progress" value="0" max="1.5" aria-label="Measured contact duration"></progress><p id="yp-contact-result" role="status">Release to classify a short contact; hold for direct start.</p></section>
 <section><h3>Speak your command</h3><label for="yp-command">Personal command</label><input id="yp-command" class="form-control" maxlength="80" value="Start"><div class="ys-buttons"><button id="yp-save" class="btn btn-outline-primary">Save command</button><button id="yp-default" class="btn btn-outline-secondary">Restore default command</button></div><p id="yp-active-command"></p><label for="yp-language">Recognition language</label><select id="yp-language" class="form-select"><option value="en-US">English (United States) · en-US</option><option value="en-GB">English (United Kingdom) · en-GB</option></select><p>Before activating a new phrase, use Test spoken command to check these draft words. Choose clearer words if the transcript differs. Matching always requires the whole normalized phrase.</p><p id="yp-phrase-check" role="status">Draft phrase has not been tested.</p><p>Recognition uses the browser speech service, which may process audio remotely and require a network connection. It is not guaranteed offline. Raw audio is not stored by this laboratory.</p><div class="ys-buttons"><button id="yp-test-phrase" class="btn btn-outline-primary">Listen for test · phrase only</button><button id="yp-listen" class="btn btn-primary">Enable microphone / Listen</button><button id="yp-stop-listening" class="btn btn-outline-secondary">Stop listening</button></div><p id="yp-speech" role="status">Not listening.</p><p id="yp-transcript"></p></section></div>
 <p id="yp-listen-help" class="small">Release a matched short contact before Listen.</p><p id="yp-start-source" role="status">Start source: none.</p><p id="yp-reason" class="yp-reason" role="status">Verify this device or select practice identity, then use a short contact and speak, or hold for direct start.</p>
 <details id="yp-circuit"><summary>Interactive component and circuit workbench</summary><p>Functional circuit simulation, not analog/SPICE analysis. Terminals are functional names, not verified ECU pin numbers. ECU board revision and DFRobot voice-module model must be confirmed. No GPIO directly powers a relay coil or starter.</p>
 <p class="small">On narrow screens, scroll the schematic horizontally to inspect terminal labels.</p><div class="yp-diagram-scroll" tabindex="0" role="region" aria-label="Scrollable functional circuit"><svg viewBox="0 0 920 330" role="img" aria-label="Functional engine starting circuit with protected drivers and CAN feedback"><g fill="#e8f2f5" stroke="#46667a" stroke-width="2"><rect x="10" y="20" width="200" height="55" rx="10"/><rect x="10" y="120" width="200" height="55" rx="10"/><rect x="10" y="230" width="200" height="65" rx="10"/><rect x="300" y="100" width="200" height="100" rx="10"/><rect x="580" y="20" width="325" height="60" rx="10"/><rect x="580" y="130" width="325" height="60" rx="10"/><rect x="580" y="240" width="325" height="65" rx="10"/></g><g font-size="16" fill="#173b58"><text x="20" y="52">R503 / separate contact</text><text x="20" y="152">Voice module / browser</text><text x="20" y="256">Battery, fuse, regulator</text><text x="20" y="280">E-stop / interlocks / GND</text><text x="323" y="145">ESP32-WROOM-32</text><text x="320" y="173">10 ms virtual controller</text><text x="595" y="45">SN65HVD230 → CANH / CANL</text><text x="595" y="68">↔ ECU 121-pin (revision TBD)</text><text x="595" y="155">Protected driver + suppression</text><text x="595" y="178">→ starter relay / Toyota 1NZ</text><text x="595" y="267">Separate protected run relay</text><text x="595" y="290">→ ECU / virtual engine run supply</text></g><g fill="none" stroke-width="4"><path data-wire="match" d="M210 45H250V115H300" stroke="#7954a0"/><path data-wire="voice" d="M210 145H300" stroke="#7954a0"/><path data-wire="power" d="M210 260H250V190H300" stroke="#ad6015"/><path data-wire="canh" d="M500 115H540V45H580" stroke="#146c97"/><path data-wire="canl" d="M500 125H550V65H580" stroke="#146c97"/><path data-wire="starter" d="M500 150H580" stroke="#1c7a68"/><path data-wire="run" d="M500 185H540V270H580" stroke="#1c7a68"/></g></svg></div>
 <p>Legend: orange = protected power · purple = data · blue = CAN feedback · green = relay commands. CAN requires appropriate bus-end termination; this logical model does not solve impedance, EMC or electrical voltage drop.</p>
 <div id="yp-wires" class="ys-fields"></div><button id="yp-good" class="btn btn-outline-primary">Restore known-good circuit</button><p id="yp-wiring-status" role="status"></p><p id="yp-component-note">Inspect each connection label for terminals, model effect and experiment.</p></details>
 <details><summary>Timing and CAN parameters</summary><p>Teaching parameters, not hardware calibration. Apply resets the experiment, cancels devices and requires new authorization. The integration step remains 0.01 s.</p><form id="yp-parameters"><div id="yp-parameter-fields" class="ys-fields"></div><div class="ys-buttons"><button class="btn btn-primary">Apply parameters / new experiment</button><button id="yp-parameter-default" type="button" class="btn btn-outline-secondary">Restore parameter defaults</button></div><p id="yp-parameter-error" role="alert"></p></form></details>
 <details><summary>Guided CAN and starting experiments</summary><div id="yp-experiments"></div></details>`,
  );
  let verifiedDevice = null;
  let diagnosticMatches = 0;
  let testedDraft = null;
  let previousAuthorization = false;
  let permissionWallEpoch = null;
  let livePermissionInvalid = false;
  let lastDecision = null;
  const defaultPhrase = document.getElementById?.("yl-template") ? "Hey Start" : "Start";
  let command = defaultPhrase,
    active = null,
    contact = null,
    contactRAF = 0,
    identityToken = 0,
    lastAuth = null,
    events = [],
    source = { voice: "none", contact: "none", identity: "none" },
    listening = false,
    reasonPinned = false;
  let localVoice = false, preparingVoice = false;
  let lastSpeechFailure = null, manualRetryAvailable = false;
  let liveVoiceRequest = false, previousStarter = false, startSource = "none";
  const normalize = (s) =>
    s
      .normalize("NFKC")
      .toLocaleLowerCase("en")
      .replace(/[\p{P}\p{S}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  function note(reason) {
    reasonPinned =
      /wrong command|rejected|denied|failure|no usable|no speech|no current|require 1×|no verified/i.test(
        reason,
      );
    $("#yp-reason").textContent = reason;
    lastDecision = { reason, modelTime: lab.time, runId: lab.runId };
    window.YanksonEvidence?.add("decision", lastDecision);
    events.push({
      wallTime: new Date().toISOString(),
      modelTime: lab.time,
      reason,
      source: { ...source },
      generation: lab.generation,
    });
  }
  function invalidate(reason) {
    identityToken++;
    speech.cancel(reason);
    active = null;
    listening = false;
  }
  function liveReady() {
    lab.syncClock();
    if (Number($("#ys-speed").value) !== 1) {
      note(
        "Live contact and microphone require 1× normal time. Select 1× before using live inputs.",
      );
      return false;
    }
    if (lab.debt > 0.1) {
      note(
        "Simulation is catching up. Retry live input after the normal-time clock is current.",
      );
      return false;
    }
    return true;
  }
  const followUp=!!document.getElementById?.("signal-template");
  function draftStatus(){
    if(!followUp)return;
    const draft=$("#yp-command").value.trim();
    const canSave=testedDraft?.matched && testedDraft.phrase===normalize(draft) &&
      testedDraft.language===$("#yp-language").value && testedDraft.local===localVoice;
    $("#yp-save").disabled=!canSave;
    $("#yp-draft-help").textContent=(draft?'Say “'+draft+'” for the test. ':'Enter draft words. ')+
      (canSave?'Exact match. Save to activate for this page only.':'Save requires an exact spoken match in the current mode and language.');
    if(localVoice)$("#yp-local-status").textContent='On-device voice ready. Test “'+draft+'”. For an engine start, use a new short contact and say “'+command+'”. Audio stays on this device.';
  }
  if(followUp){
    const help=document.createElement("p");
    help.id="yp-draft-help";help.setAttribute("role","status");
    $("#yp-command").after(help);
  }
  function updateCommand() {
    $("#yp-command").value = command;
    $("#yp-active-command").textContent =
      `Active command: “${command}”. Complete phrase only; case, punctuation and whitespace are normalized.`;
    draftStatus();
    window.dispatchEvent(new CustomEvent("yankson:command", {detail: command}));
  }
  $("#yp-language").value = "en-US";
  function invalidateDraft() {
    testedDraft = null;
    $("#yp-phrase-check").textContent =
      "Draft changed. Test it before activation.";
    draftStatus();
    invalidate("Draft phrase or language changed.");
  }
  $("#yp-command").addEventListener("input", invalidateDraft);
  $("#yp-language").addEventListener("change", () => {
    invalidateDraft();

  });
  function save(value) {
    if (!normalize(value) || value.length > 80) {
      note("Enter a command of 1–80 characters containing words.");
      return;
    }
    if (
      normalize(value) !== normalize(defaultPhrase) &&
      normalize(value) !== normalize(command) &&
      !(
        testedDraft?.matched &&
        testedDraft.phrase === normalize(value) &&
        testedDraft.local===localVoice && testedDraft.language === $("#yp-language").value
      )
    ) {
      note(
        "Test this draft phrase and obtain an exact MATCH before activating it, or choose clearer words.",
      );
      return;
    }
    invalidate("Command changed; listen again.");
    if(followUp && lab.row[2])revoke();
    command = value.trim();
    testedDraft=null;
    if(followUp)$("#yp-phrase-check").textContent='Active on this page only · “'+command+'”. Use fresh contact to start.';
    updateCommand();
  }
  $("#yp-save").onclick = () => save($("#yp-command").value);
  $("#yp-default").onclick = () => save(defaultPhrase);
  updateCommand();
  $("#yp-check").onclick = async () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    let permission = "unknown";
    try {
      permission = (await navigator.permissions.query({ name: "microphone" }))
        .state;
    } catch {}
    let auth = "unavailable";
    try {
      if (
        window.PublicKeyCredential
          ?.isUserVerifyingPlatformAuthenticatorAvailable
      )
        auth =
          (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
            ? "available (method unknown; not proof of fingerprint)"
            : "unavailable";
    } catch {
      auth = "unknown";
    }
    $("#yp-capabilities").textContent =
      `Speech recognition: ${Speech ? "supported" : "unavailable"}; microphone permission: ${permission}; pointer contact: ${window.PointerEvent ? "supported" : "unavailable"}; touch points: ${navigator.maxTouchPoints || 0}; platform device verification: ${auth}; fingerprint contact timing: unavailable; external reader: not configured.`;
  };
  $("#yp-practice").onchange = () => {
    invalidate("Identity mode changed.");
    cancelContact("Identity mode changed");
    source.identity = $("#yp-practice").checked
      ? "practice identity (simulated)"
      : "none";
    $("#yp-identity-source").textContent = "Identity: " + source.identity;
    const faults = [
      ...document.querySelectorAll("#ys-faults input[type=checkbox]"),
    ].map((e) => [e, e.checked]);
    lab.reset();
    for (const [e, v] of faults) e.checked = v;
    lab.step();
    note("Identity source changed; start with a fresh contact.");
  };
  function resetContactDisplay() {
    $("#yp-contact-timer").textContent = "0.00 s";
    $("#yp-progress").value = 0;
    $("#yp-contact-classification").textContent = "Not held yet.";
  }
  function beginContact(kind, id) {
    if (contact) return;
    resetContactDisplay();
    if (!liveReady()) {
      $("#yp-contact-classification").textContent = "Rejected: live inputs need a current 1× clock.";
      return;
    }
    if (
      !$("#yp-practice").checked &&
      !(verifiedDevice && performance.now() < verifiedDevice.expires)
    ) {
      note(
        "No verified identity available. Verify this device, or explicitly select practice identity.",
      );
      $("#yp-contact-classification").textContent = "Rejected: verify identity first.";
      return;
    }
    invalidate("New contact started.");
    lab.start();
    contact = {
      start: performance.now(),
      modelStart: lab.time,
      debtAtStart: lab.debt,
      kind,
      id,
      generation: lab.generation,
      modelLongFired: false,
    };
    source.contact = kind;
    source.identity = $("#yp-practice").checked
      ? "practice identity (simulated)"
      : "server-verified platform device (modality unknown)";
    $("#yp-identity-source").textContent = "Identity: " + source.identity;
    $("#yp-contact-source").textContent = "Contact: " + kind;
    lab.contact(true, 1);
    animateContact();
  }
  function animateContact() {
    if (!contact) return;
    const elapsed = (performance.now() - contact.start) / 1000;
    $("#yp-progress").value = elapsed;
    $("#yp-contact-timer").textContent = elapsed.toFixed(2) + " s";
    $("#yp-contact-classification").textContent = elapsed < lab.parameters[1] ? "Holding: below short threshold." : elapsed < lab.parameters[2] ? "Holding: release for the voice route." : contact.modelLongFired ? "Controller: long-contact request sent once." : "Measured long threshold reached; waiting for the controller sample.";
    $("#yp-contact-result").textContent =
      `Measured ${source.contact}: ${elapsed.toFixed(2)} s · ${source.identity}`;
    contactRAF = requestAnimationFrame(animateContact);
  }
  function endContact() {
    if (!contact) return;
    const c = contact,
      elapsed = (performance.now() - c.start) / 1000;
    contact = null;
    cancelAnimationFrame(contactRAF);
    if (c.generation !== lab.generation || !liveReady()) {
      lab.cancelContact();
      $("#yp-contact-timer").textContent = elapsed.toFixed(2) + " s";
      $("#yp-contact-classification").textContent = "Rejected: clock or experiment changed.";
      $("#yp-progress").value = 0;
      return;
    }
    lab.contact(false);
    const p = lab.parameters;
    const classification =
      elapsed < p[1]
        ? "below short threshold"
        : elapsed < p[2]
          ? "short contact"
          : "long contact";
    $("#yp-contact-timer").textContent = elapsed.toFixed(2) + " s";
    $("#yp-progress").value = elapsed;
    const controllerDecision = c.modelLongFired ? "LONG request sent once" : lab.row[9] ? (lab.row[2] ? "SHORT: voice permission granted" : "SHORT: permission not granted") : "REJECTED: no new request";
    const timing = {
      measuredSeconds: elapsed,
      modelContactSeconds: lab.row[12],
      modelAdvanceSeconds: lab.time - c.modelStart,
      measuredMinusModelContactSeconds: elapsed - lab.row[12],
      pendingModelSecondsAtStart: c.debtAtStart,
      pendingModelSecondsAtRelease: lab.debt,
      integrationStepSeconds: p[0],
      interpretation: "Wall contact uses performance.now; the controller advances through scheduled fixed steps and immediate input samples. Differences include scheduling/queued time and edge sampling, not just display rounding. Long events require a held sample at the threshold; releasing exactly there can produce neither event."
    };
    $("#yp-contact-classification").textContent = (elapsed < p[1] ? "Rejected: too short" : classification + " measured") + " · Controller: " + controllerDecision + ".";
    $("#yp-contact-result").textContent =
      `Measured ${elapsed.toFixed(3)} s · ${classification}. Model contact ${lab.row[12].toFixed(3)} s (0.01 s controller sampling). Difference ${(timing.measuredMinusModelContactSeconds * 1000).toFixed(1)} ms; scheduled model advance ${timing.modelAdvanceSeconds.toFixed(3)} s, queued ${lab.debt.toFixed(3)} s. These clocks can differ through scheduling and edge sampling, not just rounding. ${controllerDecision}.`;
    events.push({
      type: "measured contact",
      durationSeconds: elapsed,
      modelDurationSeconds: lab.row[12],
      measuredClassification: classification,
      controllerDecision,
      timing,
      source: c.kind,
      identity: source.identity,
      modelTime: lab.time,
    });
    note(
      c.modelLongFired ? "Long-contact request sent once. Inspect the actual start source and supervisor response." :
      lab.row[2] ? (classification === "long contact" ? "Measured hold reached the long boundary, but the sampled controller granted short-contact voice permission. Use Listen, or reset and hold longer for the direct route." : "Short-contact voice permission granted. Click Listen and say the active phrase before expiry.") :
      "Contact rejected by the sampled controller: no new voice permission or direct request. Inspect timing and circuit readiness, then try a fresh contact away from the boundary.",
    );
  }
  function cancelContact(reason) {
    if (!contact) return;
    const elapsed = (performance.now() - contact.start) / 1000;
    contact = null;
    $("#yp-contact-timer").textContent = elapsed.toFixed(2) + " s";
    $("#yp-progress").value = 0;
    $("#yp-contact-classification").textContent = "Rejected: cancelled (" + reason + ").";
    cancelAnimationFrame(contactRAF);
    lab.cancelContact();
    $("#yp-contact-result").textContent = "Contact cancelled: " + reason;
    note("Interrupted contact does not authorize a start.");
  }
  const hold = $("#yp-hold");
  // Touch events stay targeted to the original pad even if the finger drifts.
  // Use just one event family per contact on phones that also emit pointers.
  const nativeTouch = "ontouchstart" in window;
  if (nativeTouch) {
    hold.addEventListener("touchstart", (e) => {
      if (e.cancelable) e.preventDefault();
      if (contact || e.touches.length !== 1) return;
      beginContact("touchscreen contact", "touch:" + e.changedTouches[0].identifier);
    }, { passive: false });
    const ownsTouch = (e) => Array.from(e.changedTouches).some(
      (finger) => contact?.id === "touch:" + finger.identifier,
    );
    hold.addEventListener("touchend", (e) => {
      if (ownsTouch(e)) endContact();
    });
    hold.addEventListener("touchcancel", (e) => {
      if (ownsTouch(e)) cancelContact("touch cancelled");
    });
    hold.addEventListener("contextmenu", (e) => {
      if (contact?.kind === "touchscreen contact" || e.pointerType === "touch")
        e.preventDefault();
    });
  }
  hold.onpointerdown = (e) => {
    if (nativeTouch && e.pointerType === "touch") return;
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    hold.setPointerCapture(e.pointerId);
    beginContact(
      e.pointerType === "touch"
        ? "touchscreen contact"
        : e.pointerType + " press",
      e.pointerId,
    );
  };
  hold.onpointerup = (e) => {
    if (contact?.id === e.pointerId) endContact();
  };
  hold.onpointercancel = () => cancelContact("pointer cancelled");
  hold.onlostpointercapture = (e) => {
    if (contact?.id === e.pointerId) cancelContact("capture lost");
  };
  hold.onkeydown = (e) => {
    if ([" ", "Enter"].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) beginContact("keyboard hold", e.key);
    }
  };
  hold.onkeyup = (e) => {
    if (contact?.id === e.key) {
      e.preventDefault();
      endContact();
    }
  };
  hold.onblur = () => cancelContact("target lost focus");
  const captureProgress = document.createElement("p");
  captureProgress.id = "yp-capture-progress";
  captureProgress.setAttribute("role", "status");
  captureProgress.textContent = "Audio capture → sound → speech → transcript: not tested yet.";
  $("#yp-speech").after(captureProgress);
  const manualOption = document.createElement("label");
  manualOption.id = "yp-manual-option"; manualOption.hidden = true;
  const manual = document.createElement("input"); manual.id = "yp-manual"; manual.type = "checkbox";
  manualOption.append(manual, document.createTextNode(" Finish manually on next browser-service try (one retry)"));
  const finishButton = document.createElement("button"); finishButton.id = "yp-finish"; finishButton.type = "button";
  finishButton.className = "btn btn-outline-primary"; finishButton.textContent = "Finish phrase"; finishButton.hidden = true;
  $("#yp-stop-listening").after(finishButton, manualOption);
  const speech = YanksonSpeech.create({
    progress(state) {
      captureProgress.textContent =
        `Audio capture: ${state.audioCaptured ? "started" : "not reported"} · Sound: ${state.soundDetected ? "detected" : "not reported"} · Speech: ${state.speechDetected ? "detected" : "not reported"}.` +
        (state.code === "RESULT" ? " Final transcript returned." : "");
    },
    preview(text) {
      window.dispatchEvent(new CustomEvent("yankson:speech-preview", { detail: { text } }));
    },
    recognitionFactory() {
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
      return localVoice ? new YanksonLocalSpeech.Recognition() : Speech ? new Speech() : null;
    },
    beforeStart() {
      window.dispatchEvent(new Event("yankson:recognition-request"));
    },
    status(code, message, busy) {
      const diagnosticRequest = active?.mode === "diagnostic" ? active : null;
      if (!busy && diagnosticRequest && code !== "RESULT") {
        testedDraft = null;
        $("#yp-phrase-check").textContent =
          `Target: “${diagnosticRequest.command}” · Language: ${diagnosticRequest.language} · ${code}: ${message} · No final matching transcript in this attempt.`;
      }
      listening = busy && ["LISTENING", "SPEECH", "PROCESSING"].includes(code);
      if (code === "NO_RESULT") {
        manualRetryAvailable = !localVoice;
        manualOption.hidden = !manualRetryAvailable;
      }
      if (!busy && !["RESULT", "CANCELLED"].includes(code)) {
        lastSpeechFailure = { epoch: lab.row[24], message: code + " · " + message };
        reasonPinned = true;
        $("#yp-reason").textContent = lastSpeechFailure.message;
      }
      finishButton.hidden = !(busy && speech.active?.context.manualFinish);
      finishButton.disabled = !speech.active?.started || !!speech.active?.finishRequested;
      $("#yp-speech").dataset.state = code;
      $("#yp-speech").dataset.mode = active?.mode || "none";
      $("#yp-speech").dataset.message = message;
      window.dispatchEvent(new CustomEvent("yankson:speech-status", { detail: { code, message, busy } }));
      if (!busy) active = null;
      $("#yp-speech").dataset.state = code;
      $("#yp-speech").textContent = code + " · " + message;
      $("#yp-listen").disabled = busy;
      $("#yp-test-phrase").disabled = busy;
      if (code === "LISTENING") {
        source.voice =
          speech.active?.mode === "diagnostic"
            ? (localVoice ? "on-device recognition diagnostic only" : "browser recognition diagnostic only")
            : (localVoice ? "on-device recognition production" : "browser recognition production");
        $("#yp-voice-source").textContent = "Voice: " + source.voice;
      }
    },
    event(entry) {
      if (entry.runId && entry.runId !== lab.runId) return;
      events.push({ ...entry, runId: lab.runId, modelTime: lab.time });
      window.YanksonEvidence?.add("speech", entry);
    },
    result(detail) {
      const request = detail.context;
      const matched = detail.matched;
      const elapsedMs = detail.receivedMonotonicMs - request.wallStart;
      const capturedAt = request.modelStart + Math.floor(elapsedMs/10)*0.01;
      $("#yp-transcript").textContent =
        "Last transcript · Recognized: " + detail.phrase + " · normalized: " + detail.normalized;
      window.dispatchEvent(
        new CustomEvent("yankson:recognized", {
          detail: {
            ...detail,
            source:
              detail.mode === "diagnostic"
                ? (localVoice ? "on-device phrase-only diagnostic" : "browser phrase-only diagnostic")
                : (localVoice ? "on-device recognition production" : "browser recognition production"),
            captureModelTime: capturedAt,
          },
        }),
      );
      window.YanksonEvidence?.add("speech-attempt", {
        target: request.command,
        language: request.language,
        transcript: detail.phrase,
        matched,
        mode: detail.mode,
        permissionAtRequest: request.permissionAtRequest,
        identity: request.identity,
        requestToResultMs: detail.receivedMonotonicMs - request.wallStart,
        latencyMeaning:
          "Service request to final callback, not measured acoustic onset",
        inputSource:
          request.recognitionEngine + "; human involvement requires operator attestation",
      });
      if (detail.mode === "diagnostic") {
        testedDraft = {
          local:localVoice, phrase: normalize(request.command),
          language: request.language,
          matched,
        };
        $("#yp-phrase-check").textContent =
          `Target: “${request.command}” · Final transcript: “${detail.phrase}” · Language: ${request.language} · ${matched ? "MATCH — may activate" : "NO MATCH — choose clearer words and retest"}`;
        draftStatus();
        if (matched) diagnosticMatches++;
        $("#yp-diagnostic-count").textContent =
          "Command detected: " +
          (matched ? "MATCH" : "NO MATCH") +
          " · matching diagnostic events " +
          diagnosticMatches +
          ". Engine inputs unchanged.";
        note(
          "Phrase-only diagnostic completed. Match " +
            matched +
            ". No engine permission or command was issued.",
        );
        return;
      }
      lab.syncClock();
      const current = lab.row;
      const wallElapsed = (performance.now() - request.wallStart) / 1000;
      // Anchor the final callback to the original request. Processing or manual
      // finish delays must never make an old final result fresh again.

      const valid =
        detail.receivedMonotonicMs >= request.wallStart &&
        detail.receivedMonotonicMs <= performance.now() &&
        performance.now()-detail.receivedMonotonicMs <= lab.parameters[20]*1000 &&
        capturedAt <= lab.time + 1e-9 && lab.time - capturedAt <= lab.parameters[20]+1e-9 &&
        request.runId === lab.runId &&
        request.generation === lab.generation &&
        request.epoch === current[24] &&
        (!followUp||readiness().permissionSecondsRemaining>0) &&
        request.token === identityToken &&
        request.command === command &&
        lab.playing &&
        current[2] &&
        wallElapsed <
          lab.parameters[3] - (request.modelStart - request.epoch) &&
        Math.abs(wallElapsed - (lab.time - request.modelStart)) <= 0.25;
      if (!valid) {
        note(
          "Delayed result rejected: permission, clock, command or experiment changed.",
        );
        return;
      }
      if (!matched) {
        note("Wrong command: the complete normalized phrase must match. Try Listen again with the active phrase.");
        return;
      }
      liveVoiceRequest = true;
      try { lab.voice(capturedAt, localVoice ? "on-device recognition production" : "browser recognition production"); } finally { liveVoiceRequest = false; }
      const decision = {
        source: localVoice ? "on-device recognition production" : "browser recognition production",
        accepted: !!lab.row[14],
        reason: lab.row[15],
        sequence: lab.row[25],
        commandId: 1,
        time: lab.row[0],
        requestId: detail.requestId,
      };
      window.dispatchEvent(
        new CustomEvent("yankson:voice-decision", { detail: decision }),
      );
      note(
        decision.accepted
          ? (lab.row[1] >= 2 ? "Voice command accepted. Inspect the actual engine state." : "Voice command matched, but cranking is blocked. Check CAN feedback and supervisor conditions.")
          : "Voice command matched, but the controller refused it. Check the voice circuit connection and supervisor.",
      );
    },
  });
  const diagnostic = document.createElement("p");
  diagnostic.id = "yp-diagnostic-count";
  diagnostic.setAttribute("role", "status");
  diagnostic.textContent = "No phrase-only diagnostic result yet.";
  $("#yp-speech").after(diagnostic);
  let browserConsent=false;
  function listen(mode = "production") {
    if (speech.active || preparingVoice) return;
    if (mode === "production") {
      if (!liveReady()) {
        $("#yp-listen-help").textContent = "Unavailable: " + $("#yp-reason").textContent;
        return;
      }
      if (
        !lab.row[2] ||
        livePermissionInvalid ||
        permissionWallEpoch === null ||
        (performance.now() - permissionWallEpoch) / 1000 >= lab.parameters[3]
      ) {
        const reason = lab.row[1] >= 2 ?
          "No current voice permission. The engine has already received a start. Reset experiment, then use a matched short contact (about 0.3–0.5 s), release and select Listen." :
          "No current voice permission. Use a matched short contact (about 0.3–0.5 s) and release first, then select Listen.";
        note(reason);
        $("#yp-listen-help").textContent = "Unavailable: " + reason;
        return;
      }
      lab.start();
    }
    if(followUp&&!localVoice&&!browserConsent){
      browserConsent=window.confirm("Use browser speech for this page? Audio may be processed off this device. Cancel to set up on-device voice instead.");
      if(!browserConsent){
        const help=mode==="diagnostic"?"#yp-phrase-check":"#yp-listen-help";
        $(help).textContent="Browser speech cancelled. Select on-device voice in Personal command.";
        return;
      }
      lab.syncClock();
      if(mode==="production"&&!readiness().permissionSecondsRemaining){
        revoke();return;
      }
    }
    lastSpeechFailure = null;
    reasonPinned = false;
    lastDecision = null;
    $("#yp-reason").textContent = "New recognition request. Waiting for complete final words; no engine command has been issued.";
    if(!followUp)$("#yp-transcript").textContent = "";
    const manualFinish = !localVoice && manualRetryAvailable && manual.checked;
    manual.checked = false; manualRetryAvailable = false; manualOption.hidden = true;
    const context = {
      meter: mode==="diagnostic" && !localVoice && !!document.getElementById?.("yp-meter")?.checked,
      hints: !localVoice && !!document.getElementById?.("yp-hints")?.checked,
      manualFinish,
      runId: lab.runId,
      generation: lab.generation,
      epoch: lab.row[24],
      token: identityToken,
      command: mode === "diagnostic" ? $("#yp-command").value.trim() : command,
      language: $("#yp-language").value,
      permissionAtRequest: !!lab.row[2],
      identity: source.identity,
      recognitionEngine: localVoice ? "on-device Vosk 0.0.8 / English small 0.15" : "browser speech service",
      wallStart: performance.now(),
      modelStart: lab.time,
    };
    active = { mode, ...context };
    if (mode === "diagnostic") {
      testedDraft = null;draftStatus();
      $("#yp-phrase-check").textContent =
        `Target: “${context.command}” · Language: ${context.language} · Waiting for a final transcript; no engine permission will be issued.`;
    }
    if (!normalize(context.command)) {
      note("Enter a phrase containing words before testing.");
      active = null;
      return;
    }
    if (!speech.start(mode, context.command, context)) active = null;
  }
  const voiceSetup=document.createElement("div");
  voiceSetup.id="yp-local-controls";
  voiceSetup.innerHTML='<div class="ys-buttons"><button type="button" id="yp-local-prepare" class="btn btn-outline-primary">Set up on-device voice</button><button type="button" id="yp-browser-voice" class="btn btn-outline-secondary" hidden>Use browser speech service</button></div><p id="yp-local-status" class="small" role="status">If the browser listens but returns no words, set up on-device voice. It downloads about 40 MB once, then processes microphone audio on your device. Audio is not uploaded or saved. The model uses US English.</p>';
  $("#yp-test-phrase").parentElement.before(voiceSetup);
  const voiceKey="atu:yankson:voice-engine:v1:"+$("#yp-workbench").dataset.user;
  function rememberVoice(value){try{localStorage.setItem(voiceKey,value);}catch{}}
  async function prepareVoice(){
    if(preparingVoice)return;
    invalidateDraft();invalidate("Voice engine changed.");
    preparingVoice=true;
    $("#yp-local-prepare").disabled=true;$("#yp-test-phrase").disabled=true;$("#yp-listen").disabled=true;
    $("#yp-local-status").textContent="Preparing on-device voice. The first download is about 40 MB. Keep this page open; microphone capture has not started.";
    try{
      const host=$("#yp-workbench");
      await YanksonLocalSpeech.prepare(host.dataset.voiceLibrary,host.dataset.voiceModel);
      localVoice=true;rememberVoice("local");
      $("#yp-language").value="en-US";$("#yp-language").disabled=true;
      $("#yp-local-status").textContent="On-device voice ready. Select Test spoken command and say "+command+". For an engine start, first make a valid short contact, then select Listen. Audio stays on this device.";
      $("#yp-local-prepare").textContent="On-device voice ready";$("#yp-browser-voice").hidden=false;
    }catch(error){
      localVoice=false;rememberVoice("browser");
      $("#yp-local-status").textContent="On-device voice could not prepare: "+error.message+" You can retry setup or test the browser speech service.";
      $("#yp-local-prepare").disabled=false;
    }finally{
      preparingVoice=false;draftStatus();$("#yp-test-phrase").disabled=false;$("#yp-listen").disabled=false;
    }
  }
  $("#yp-local-prepare").onclick=prepareVoice;
  $("#yp-browser-voice").onclick=()=>{
    invalidate("Voice engine changed.");localVoice=false;rememberVoice("browser");invalidateDraft();
    $("#yp-language").disabled=false;$("#yp-browser-voice").hidden=true;
    $("#yp-local-prepare").disabled=false;$("#yp-local-prepare").textContent="Use on-device voice";
    $("#yp-local-status").textContent="Browser speech service selected. This mode may send audio to the browser provider and needs a working recognition service.";
  };
  try{if(localStorage.getItem(voiceKey)==="local")prepareVoice();}catch{}
  finishButton.onclick = () => speech.finishPhrase();
  $("#yp-listen").onclick = () => listen("production");
  $("#yp-test-phrase").onclick = () => listen("diagnostic");
  let deadline;
  function revoke(){
    clearTimeout(deadline);
    livePermissionInvalid=true;
    if(lab.row[2]){
      $("#ys-auth").textContent="No voice permission";
      $("#ys-state").textContent="Permission closed";
      $("#yp-engine-state").textContent="Virtual engine: Permission closed";
      $("#yp-reason").textContent=$("#yp-contact-classification").textContent=$("#yp-contact-result").textContent="Permission closed. Make a fresh short contact.";
      $("#yp-listen-help").textContent="Unavailable. Make a fresh short contact.";
    }
    window.dispatchEvent(new Event("yankson:permission"));
  }
  $("#yp-stop-listening").onclick = () =>{
    invalidate("Listening cancelled by user.");
    if(followUp)revoke();
  };
  for (const [key, label, kind, , , effect] of wires) {
    const l = document.createElement("label"),
      input = document.createElement("input");
    input.type = "checkbox";
    input.checked = true;
    input.id = "yp-wire-" + key;
    l.append(input, document.createTextNode(" " + label));
    l.title = kind + ". " + effect;
    l.tabIndex = 0;
    l.addEventListener(
      "focus",
      () => ($("#yp-component-note").textContent = kind + ". " + effect),
    );
    l.addEventListener(
      "mouseenter",
      () => ($("#yp-component-note").textContent = kind + ". " + effect),
    );
    input.onchange = () => {
      invalidate("Circuit changed.");
      cancelContact("circuit changed");
      if (["match", "contact"].includes(key)) lab.cancelQueuedContact();
      events.push({
        type: "circuit change",
        key,
        connected: input.checked,
        time: lab.time,
      });
      updateWires();
    };
    $("#yp-wires").append(l);
  }
  function updateWires() {
    const broken = wires.filter(([key]) => !$("#yp-wire-" + key).checked);
    $("#yp-wiring-status").textContent = broken.length
      ? broken.map((x) => x[5]).join(" ")
      : "Known-good functional circuit. Hardware pinout and electrical verification still required.";
    for (const path of document.querySelectorAll("[data-wire]")) {
      const connected = $("#yp-wire-" + path.dataset.wire).checked;
      path.classList.toggle("yp-disconnected", !connected);
    }
  }
  $("#yp-good").onclick = () => {
    invalidate("Circuit restored; new request required.");
    for (const [key] of wires) $("#yp-wire-" + key).checked = true;
    updateWires();
  };
  for (const [i, label, unit, min, max] of paramDefs) {
    const l = document.createElement("label");
    l.textContent = label + " (" + unit + ")";
    const input = document.createElement("input");
    input.id = "yp-param-" + i;
    input.type = "number";
    input.step = "any";
    input.min = min;
    input.max = max;
    input.value = lab.parameters[i];
    input.className = "form-control";
    l.append(input);
    $("#yp-parameter-fields").append(l);
  }
  function labels() {
    const p = lab.parameters;
    $("#ys-can-explanation").textContent =
      `CAN freshness limit: ${p[7]} s; frame period: ${p[8]} s. Monitoring loss never grants permission or extends a crank.`;
    $("#ys-parameter-explanation").textContent =
      `Fixed 0.01 s Euler model; one-sample command delay. Running: valid RPM at least ${p[5]} for ${p[6]} s. Crank: ${p[4]} s from original acceptance. Voice: ${p[3]} s permission, ${p[20]} s maximum event age. CAN: ${p[8]} s period, ${p[7]} s freshness. Live input requires 1×. Undefined human recognition metrics remain not performed.`;
    $("#yp-thresholds").textContent =
      `Short ${p[1]}–<${p[2]} s · Long ≥${p[2]} s (1×).`;
    $("#yp-progress").max = p[2];
  }
  $("#yp-parameters").onsubmit = (e) => {
    e.preventDefault();
    try {
      const p = lab.parameters;
      for (const [i, label, , min, max] of paramDefs) {
        const value = $("#yp-param-" + i).value;
        if (
          !value.trim() ||
          !Number.isFinite(Number(value)) ||
          Number(value) < min ||
          Number(value) > max
        )
          throw Error(label + ": use " + min + " to " + max);
        p[i] = Number(value);
      }
      YanksonEngine.validateParameters(p);
      invalidate("Parameters applied.");
      cancelContact("new configuration");
      lab.apply(p);
      $("#yp-parameter-error").textContent =
        "Parameters applied; experiment reset. Fresh authorization required.";
      labels();
    } catch (error) {
      $("#yp-parameter-error").textContent = error.message;
    }
  };
  $("#yp-parameter-default").onclick = () => {
    invalidate("Defaults restored.");
    cancelContact("defaults");
    lab.apply(YanksonEngine.defaults);
    for (const [i] of paramDefs) $("#yp-param-" + i).value = lab.parameters[i];
    labels();
  };
  const experiments = [
    [
      "Missing feedback before start",
      "Disconnect CANL, then make a contact request.",
      "No valid RPM feedback; a new crank is inhibited.",
    ],
    [
      "CAN loss during crank",
      "Disable ignition, start a crank, then disconnect CANH.",
      "The original crank deadline remains active; no fresh timer begins.",
    ],
    [
      "Malformed or stale CAN",
      "Use wrong ID, length, range or drop-frame switches below.",
      "Each validity predicate must pass; last numeric RPM can remain visible while invalid.",
    ],
    [
      "Brief RPM spike",
      "Set RPM override above the running threshold briefly, then lower it.",
      "Qualification resets before its required continuous period; starter does not release merely for a spike.",
    ],
    [
      "Qualified running speed",
      "Hold RPM above the running threshold for the qualification duration.",
      "Starter releases and run supply stays enabled.",
    ],
    [
      "Failed ignition",
      "Disable simulated ignition, then start.",
      "Crank expires and FAULT latches.",
    ],
    [
      "Monitor loss",
      "Uncheck Monitor connected while operating.",
      "Observation changes only; local authorization and supervision continue.",
    ],
    [
      "Supply/interlock fault",
      "Open power or interlock connection.",
      "Outputs are removed. Restore circuit and deliberately recover.",
    ],
  ];
  for (const [title, change, expected] of experiments) {
    const d = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = title;
    const p = document.createElement("p");
    p.textContent =
      "Change: " +
      change +
      " Expected effect: " +
      expected +
      " Observed effect: compare the live reason, CAN validity and recorded signals. Why: independent identity, RPM-validity and starter-supervisor conditions.";
    d.append(summary, p);
    $("#yp-experiments").append(d);
  }
  function readiness() {
    const row = lab.row;
    return {activeCommand: command, startSource,
      permissionSecondsRemaining: row[2] && !livePermissionInvalid && permissionWallEpoch !== null ?
        Math.max(0, Math.min(lab.parameters[3] - (row[0] - row[24]), lab.parameters[3] - (performance.now() - permissionWallEpoch) / 1000)) : 0};
  }
  window.YanksonPractical = {
    readiness,
    setDeviceIdentity(value) {
      invalidate("Device identity changed.");
      cancelContact("device identity changed");
      verifiedDevice = value;
      if (value) {
        $("#yp-practice").checked = false;
        source.identity = "server-verified platform device (modality unknown)";
      } else
        source.identity = $("#yp-practice").checked
          ? "practice identity (simulated)"
          : "none";
      $("#yp-identity-source").textContent = "Identity: " + source.identity;
    },
    mapInputs(input) {
      for (const [key, , , ,] of wires)
        if (!$("#yp-wire-" + key).checked) {
          const wire = wires.find((x) => x[0] === key);
          input[wire[3]] = wire[4];
          if (key === "starter") input[15] = 100;
        }
    },
    metadata() {
      return {
        adapterVersion: "3.2-on-device-voice",
        ...readiness(),
        caseId: "interactive-practical-session",
        activeCommand: command,
        recognitionLanguage: $("#yp-language").value,
        recognitionEngine: localVoice ? "on-device Vosk" : "browser speech service",
        sources: { ...source },
        events: events.slice(),
        circuit: Object.fromEntries(
          wires.map(([k]) => [k, $("#yp-wire-" + k).checked]),
        ),
        recognitionEvidence: window.YanksonEvidence?.snapshot().trials || [],
        latestDecision: lastDecision,
        diagnosticMatches,
        fingerprintTrial:
          "OS assertions do not expose biometric modality; inspect selected-run device and operator-attested trial records before making a fingerprint claim",
        externalR503: "not configured",
      };
    },
  };
  // Observe single-step events before display-frame batching can hide them.
  window.addEventListener("yankson:tick", (e) => {
    const r = e.detail;
    if (contact && r[10]) contact.modelLongFired = true;
    if (r[3] && !previousStarter) {
      startSource = r[14] ? (liveVoiceRequest ? (localVoice ? "accepted voice (on-device recognition)" : "accepted voice (browser recognition)") : "simulated voice test event") :
        r[10] ? (contact ? "long contact (measured screen pad)" : "simulated long-contact test event") : "supervisor request (inspect advanced trace)";
      $("#yp-start-source").textContent = "Start source: " + startSource + ".";
    }
    previousStarter = !!r[3];
  });
  window.addEventListener("yankson:sample", (e) => {
    const r = e.detail;
    $("#yp-listen").setAttribute("aria-describedby", "yp-listen-help");
    $("#yp-listen-help").textContent = speech.active ? "Recognition is busy. Stop listening to cancel the current request." :
      !localVoice && !(window.SpeechRecognition || window.webkitSpeechRecognition) ? "Unavailable: this browser does not provide speech recognition. Select Set up on-device voice, or try a supported Chrome or Edge browser." :
      Number($("#ys-speed").value) !== 1 ? "Unavailable: switch to 1× normal time for live speech." :
      r[1] >= 2 ? "Unavailable: a start is already in progress or completed. Reset experiment for a new voice trial, then use a short contact and release." :
      !r[2] || livePermissionInvalid ? "Unavailable: make a matched short contact (about 0.3–0.5 s), release, then select Listen." :
      "Ready: click Listen and say the whole active phrase before permission expires.";
    for (const path of document.querySelectorAll("[data-wire]")) {
      const key = path.dataset.wire,
        connected = $("#yp-wire-" + key).checked;
      const live =
        key === "starter"
          ? r[3]
          : key === "run"
            ? r[7]
            : ["canh", "canl"].includes(key)
              ? r[5]
              : key === "match"
                ? !!contact
                : key === "voice"
                  ? r[14]
                  : true;
      path.style.opacity = connected ? (live ? "1" : ".3") : ".15";
      path.classList.toggle("yp-path-live", !!live && connected);
    }
    $("#yp-engine-state").textContent =
      "Virtual engine: " +
      (lab.stopStatus?.message ?? ["LOCKED", "AUTHORIZED", "CRANKING", "RUNNING", "FAULT"][r[1]]);
    if (lastAuth !== r[24]) {
      lastAuth = r[24];
      permissionWallEpoch = performance.now();
      livePermissionInvalid = false;
      clearTimeout(deadline);
      if(followUp && r[2])deadline=setTimeout(()=>{
        if(!lab.row[2])return;
        if(active?.mode==="production")invalidate("Permission expired.");
        revoke();
      },lab.parameters[3]*1000);
      invalidate("Authorization epoch changed; listen again.");
    }
    if(r[1]===1&&livePermissionInvalid)$("#yp-engine-state").textContent="Virtual engine: Permission closed";
    if (active?.mode === "production" && !r[2])
      invalidate("Permission expired or consumed.");
    if (previousAuthorization && !r[2]) {
      const ended = r[1] === 0 && !r[27] ? "Permission expired. Press again. 0.0 s remaining." : "Permission closed. 0.0 s remaining.";
      $("#yp-contact-classification").textContent = ended;
      $("#yp-contact-result").textContent = ended;
    }
    if (previousAuthorization && !r[2] && r[1] < 2) {
      reasonPinned = false;
      if (lastSpeechFailure?.epoch === r[24]) {
        reasonPinned = true;
        $("#yp-reason").textContent = lastSpeechFailure.message + " Voice permission has now expired; make a new valid contact before retrying.";
      } else note("Voice permission expired. Make a new valid contact.");
    }
    previousAuthorization = !!r[2];
    if (lab.stopStatus) $("#yp-reason").textContent = lab.stopStatus.message;
    else if (r[1] === 3)
      $("#yp-reason").textContent =
        "Running speed confirmed—starter released; run supply retained.";
    else if (r[1] === 4)
      $("#yp-reason").textContent =
        r[6] === 21
          ? "Original crank deadline reached. Restore conditions and deliberately recover."
          : "Hard-stop, power or interlock fault. Deliberate recovery required.";
    else if (!r[5])
      $("#yp-reason").textContent =
        "RPM feedback invalid or stale. A new crank is inhibited; an accepted crank retains its deadline.";
    else if (r[2] && !livePermissionInvalid && !active && !reasonPinned)
      $("#yp-reason").textContent =
        "Permission granted. Click Enable microphone / Listen, wait for LISTENING, then say “" +
        command +
        "” within " +
        readiness().permissionSecondsRemaining.toFixed(1) +
        " s.";
  });
  window.addEventListener("yankson:run-start", () => {
    lastSpeechFailure = null; manualRetryAvailable = false; manual.checked = false; manualOption.hidden = true; finishButton.hidden = true;
    window.dispatchEvent(new CustomEvent("yankson:speech-preview", { detail: { text: "" } }));
    contact = null;
    cancelAnimationFrame(contactRAF);
    resetContactDisplay();
    $("#yp-contact-result").textContent = "Release to classify a short contact; hold for direct start.";
    startSource = "none"; previousStarter = false; liveVoiceRequest = false;
    source.voice = "none"; source.contact = "none";
    $("#yp-voice-source").textContent = "Voice: none";
    $("#yp-contact-source").textContent = "Contact: none";
    clearTimeout(deadline);permissionWallEpoch = null; livePermissionInvalid = false;
    $("#yp-start-source").textContent = "Start source: none.";
    events = [];
    diagnosticMatches = 0;
    previousAuthorization = false;
    reasonPinned = false;
    lastAuth = null;
    lastDecision = null;
    testedDraft = null;draftStatus();
    $("#yp-phrase-check").textContent =
      "Draft phrase has not been tested in this run.";
    $("#yp-reason").textContent =
      "LOCKED — no voice permission. Check the circuit and make a new valid contact.";
    $("#yp-speech").textContent =
      "NOT RUN — no recognition request in this run.";
    $("#yp-speech").dataset.state = "NOT RUN";
    $("#yp-speech").dataset.mode = "none";
    $("#yp-speech").dataset.message = "";
    $("#yp-transcript").textContent = "";
    captureProgress.textContent = "Audio capture → sound → speech → transcript: not tested yet.";
    $("#yp-diagnostic-count").textContent =
      "No phrase-only diagnostic result in this run.";
  });
  for (const name of ["pause", "reset", "stop"])
    window.addEventListener("yankson:" + name, () => {
      if (lab.row[2]) {
        livePermissionInvalid = true;
        $("#yp-contact-classification").textContent = "Permission closed. Press again. 0.0 s remaining.";
        $("#yp-contact-result").textContent = $("#yp-contact-classification").textContent;
        note("Permission closed. Press again.");
      }
      if(followUp)revoke();
      invalidate("Experiment " + name + ".");
      cancelContact(name);
      $("#yp-listen-help").textContent = "Unavailable: the experiment stopped or paused. Make a fresh matched short contact before listening.";
    });
  window.addEventListener("blur", () => {
    invalidate("Window lost focus.");
    cancelContact("window lost focus");
    lab.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      invalidate("Page hidden.");
      cancelContact("page hidden");
    }
  });
  window.addEventListener("pagehide", () => {
    invalidate("Navigated away.");
    cancelAnimationFrame(contactRAF);
  });
  $("#ys-speed").addEventListener("change", () => {
    invalidate("Playback speed changed.");
    cancelContact("playback speed changed");
    lab.pause();
  });
  labels();
  updateWires();
})();
