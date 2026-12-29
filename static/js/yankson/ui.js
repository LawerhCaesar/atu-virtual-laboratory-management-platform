(() => {
  const E = YanksonEngine,
    $ = (s) => document.querySelector(s),
    states = ["LOCKED", "AUTHORIZED", "CRANKING", "RUNNING", "FAULT"];
  let parameters = E.defaults.slice(),
    generation = 0,
    engine,
    u,
    rows,
    inputs,
    events,
    playing = false,
    debt = 0,
    last = 0,
    raf = 0,
    gesture = null,
    seq = 0,
    row,
    lastVoiceRejection = 0,
    rawInputs = [],
    receivedCAN = null,
    latestTelemetry = null,
    lastCANAttempt = -1e6,
    commandSource = "none";
  const controls = [
    "powerGood",
    "interlockOK",
    "monitorConnected",
    "ignitionAllowed",
    "CANdrop",
    "badID",
    "badDLC",
    "badRange",
    "useRPMoverride",
  ];
  // Presentation only. State 4 also covers interlocks and crank timeout.
  const scheduled = Object.freeze({
    message: "Run complete — Run relay open",
    compact: "Run complete",
    detail: "Scheduled stop. Wait for coast-down before a fresh contact.",
  });
  const emergency = Object.freeze({
    message: "Emergency stop activated",
    compact: "Emergency stop",
    detail: "Starter off and run relay open. Reset before restarting.",
  });
  let stopStatus = null;
  let duration = document.querySelector("#signal-template") ? 300 : null;
  function reset(reason = "Reset experiment") {
    lastVoiceRejection = 0;
    window.dispatchEvent(new Event("yankson:reset"));
    pause();
    debt = 0;
    generation++;
    stopStatus = null;
    engine = E.createEngine(parameters,duration);
    u = E.defaultInput();
    rows = [];
    inputs = [];
    events = [];
    seq = 0;
    gesture = null;
    rawInputs = [];
    receivedCAN = null;
    lastCANAttempt = -1e6;
    commandSource = "none";
    for (const key of controls)
      $("#ys-" + key).checked = u[E.inputNames.indexOf(key)] === 1;
    window.YanksonEvidence?.begin(
      typeof reason === "string" ? reason : "Reset experiment",
    );
    window.dispatchEvent(new Event("yankson:run-start"));
    step();
    render();
  }
  function read() {
    for (const key of controls)
      u[E.inputNames.indexOf(key)] = Number($("#ys-" + key).checked);
    const load = $("#ys-load").value,
      rpm = $("#ys-rpm").value;
    if (
      load.trim() === "" ||
      rpm.trim() === "" ||
      !Number.isFinite(Number(load)) ||
      !Number.isFinite(Number(rpm)) ||
      Number(load) < 0 ||
      Number(load) > 100 ||
      Number(rpm) < 0 ||
      Number(rpm) > 10000
    )
      throw Error("Use load 0–100 N m and RPM 0–10000.");
    u[15] = Number(load);
    u[16] = Number(rpm);
  }
  function step() {
    if (rows.length >= 240001) {
      pause();
      return;
    }
    try {
      read();
      $("#ys-error").hidden = true;
    } catch (e) {
      pause();
      $("#ys-error").textContent = e.message;
      $("#ys-error").hidden = false;
      return;
    }
    if (gesture) {
      const elapsed = engine.time - gesture.start;
      u[0] = Number(elapsed < gesture.duration);
      u[1] = elapsed < 0.011 ? (gesture.match ? 1 : -1) : 0;
      if (elapsed >= gesture.duration) {
        gesture = null;
        u[0] = 0;
      }
    }
    const before = engine.time;
    rawInputs.push([before, ...u]);
    // Presets and live inputs are assembled first. Every route crosses these constraints.
    window.YanksonPractical?.mapInputs(u);
    window.YanksonCircuit?.mapInputs(u);
    window.YanksonLearning?.restrict(u, rows.at(-1));
    const newFrame = before - lastCANAttempt >= parameters[8] - 1e-9;
    if (newFrame) lastCANAttempt = before;
    inputs.push([before, ...u]);
    row = engine.step(u);
    const priorStop = stopStatus;
    if (u[5] && row[1] === 4) stopStatus = emergency;
    else if (row[6] === 40 && row[1] === 0) stopStatus = scheduled;
    else if (row[1] !== 4 || priorStop !== emergency) stopStatus = null;
    rows.push(row);
    if (newFrame && u[9] < 0.5)
      receivedCAN = {
        time: before,
        identifier: parameters[21] + (u[10] > 0.5 ? 1 : 0),
        dlc: 8 - 4 * (u[11] > 0.5 ? 1 : 0),
        payload: [row[19] & 255, (row[19] >>> 8) & 255, 0, 0, 0, 0, 0, 0].slice(
          0,
          u[11] > 0.5 ? 4 : 8,
        ),
        payloadMeaning:
          "Educational little-endian RPM; remaining demo bytes zero. Not Toyota/uaEFI DBC.",
        rawRPM: row[19],
        decodedRPM: parameters[9] * row[19] + parameters[10],
        accepted: !!row[20],
      };
    latestTelemetry = {
      modelTime: before,
      remainingTicks: engine.remaining,
      stopMessage: stopStatus?.message,
      expected: { identifier: parameters[21], dlc: 8 },
      received: receivedCAN && { ...receivedCAN },
      frameAttempt: newFrame,
      dropped: newFrame && u[9] > 0.5,
      age: row[18],
      valid: !!row[5],
      commandSource,
      rawInput: rawInputs.at(-1),
      effectiveInput: inputs.at(-1),
    };
    window.dispatchEvent(
      new CustomEvent("yankson:telemetry", { detail: latestTelemetry }),
    );
    window.dispatchEvent(
      new CustomEvent("yankson:tick", { detail: row.slice() }),
    );
    if (
      rows.length === 1 || stopStatus !== priorStop ||
      row[1] !== rows.at(-2)[1] ||
      row[14] ||
      row[15] ||
      row[9] ||
      row[10]
    )
      events.push({
        time: row[0],
        state: stopStatus?.message ?? states[row[1]],
        event: row[6],
        voiceAccepted: row[14],
        voiceRejection: row[15],
      });
    u[1] = 0;
    u[5] = 0;
    u[6] = 0;
  }
  function showClockStatus() {
    const clock = playing ? "SIMULATION PLAYING · fixed 0.01 s calculation step" : "PAUSED · model time frozen";
    const text = stopStatus ? clock + " · " + stopStatus.message : clock;
    if ($("#ys-status").textContent !== text) $("#ys-status").textContent = text;
  }
  function pause() {
    playing = false;
    window.dispatchEvent(new Event("yankson:pause"));
    cancelAnimationFrame(raf);
    last = 0;
    $("#ys-run").textContent = "Run / resume";
    showClockStatus();
  }
  function syncClock() {
    if (!playing) return;
    // Input events can arrive before a delayed animation frame. Account for the
    // actual monotonic interval before sampling their edge, using the same 10 ms
    // integration and bounded catch-up as playback. A frame timestamp can predate
    // a handler in that frame, so use performance.now() consistently throughout.
    const now = performance.now();
    if (last) debt += Math.max(0, (now - last) / 1000) * Number($("#ys-speed").value);
    last = now;
    let n = 0;
    while (debt >= 0.01 && n++ < 200 && playing) {
      step();
      debt -= 0.01;
    }
  }
  function tick() {
    if (!playing) return;
    syncClock();
    render();
    if (playing) raf = requestAnimationFrame(tick);
  }
  function start() {
    if (playing) {
      pause();
      return;
    }
    playing = true;
    last = performance.now();
    $("#ys-run").textContent = "Pause";
    showClockStatus();
    raf = requestAnimationFrame(tick);
  }
  function contact(duration, match = true) {
    if (gesture) return;
    commandSource = "simulated preset contact";
    gesture = { start: engine.time, duration, match };
    if (!playing) start();
  }
  function voice(kind) {
    commandSource = "simulated voice event";
    seq++;
    u[2] = seq;
    u[3] = kind === "stale" ? engine.time - 1 : engine.time;
    u[4] = kind === "wrong" ? 2 : 1;
    step();
    window.dispatchEvent(
      new CustomEvent("yankson:voice-decision", {
        detail: {
          source: commandSource,
          accepted: !!row[14],
          reason: row[15],
          sequence: seq,
          commandId: u[4],
          time: row[0],
        },
      }),
    );
    render();
  }
  function render() {
    if (!row) return;
    window.dispatchEvent(
      new CustomEvent("yankson:sample", { detail: row.slice() }),
    );
    const r = Object.fromEntries(E.columns.map((k, i) => [k, row[i]]));
    $("#ys-time").textContent = r.time_s.toFixed(2) + " s";
    const left=duration!=null&&window.YanksonPractical?window.YanksonPractical.readiness().permissionSecondsRemaining:null;
    $("#ys-state").textContent = stopStatus
      ? stopStatus.message + (stopStatus === emergency ? " · FAULT (4)" : "")
      : r.state===1&&left===0?"Permission closed":states[r.state] + " (" + r.state + ")";
    showClockStatus();
    $("#ys-auth").textContent = r.authorized && left!==0
      ? "Voice permission · " +
        Math.max(
          0,
          left??parameters[3] - (r.time_s - r.authentication_time_s),
        ).toFixed(2) +
        " s remaining"
      : "No voice permission";
    $("#ys-contact").textContent =
      `Simulated finger ${u[0] ? "CONTACT" : "RELEASED"} · hold ${r.touch_duration_s.toFixed(2)} s · short ${r.short_event} / long ${r.long_event} / failed ${r.failed_match}`;
    $("#ys-outputs").textContent =
      `Starter ${r.starter ? "ON" : "OFF"} · Run supply ${r.run_supply ? "ON" : "OFF"} · CAN ${r.CAN_valid ? "VALID" : "INVALID"} · RPM ${r.rpm_CAN} · plant ${r.rpm_plant.toFixed(1)} rpm`;
    $("#ys-engine").setAttribute("fill", r.run_supply ? "#16766e" : "#8193a5");
    $("#ys-starter-path").style.opacity = r.starter ? "1" : ".15";
    $("#ys-run-path").style.opacity = r.run_supply ? "1" : ".15";
    $("#ys-raw").textContent = JSON.stringify(r, null, 2);
    $("#ys-events").textContent = events
      .map(
        (e) =>
          `${e.time.toFixed(2)} s · ${e.state} · event ${e.event} · voice accepted ${e.voiceAccepted}, rejection ${e.voiceRejection}`,
      )
      .join("\n");
    if (r.voice_accepted) lastVoiceRejection = 0;
    else if (r.voice_reject_reason) lastVoiceRejection = r.voice_reject_reason;
    $("#ys-reject").textContent = [
      "No voice rejection",
      "Rejected: no current permission",
      "Rejected: stale or invalid capture time",
      "Rejected: wrong command",
    ][lastVoiceRejection];
    draw();
  }
  function draw() {
    const svg = $("#ys-chart");
    const max = Math.max(5, row[0]),
      lo = Math.max(0, max - 20),
      visible = rows.slice(-2001).filter((r) => r[0] >= lo);
    const keys = [4, 8];
    svg.innerHTML =
      '<text x="15" y="20">RPM · CAN (blue), plant (orange)</text><path d="M60 35V170H580" stroke="#8293a0" fill="none"/>' +
      keys
        .map(
          (key, i) =>
            `<path d="${visible
              .filter(
                (_, j) =>
                  j % Math.max(1, Math.floor(visible.length / 500)) === 0,
              )
              .map(
                (r, j) =>
                  (j ? "L" : "M") +
                  (60 + ((r[0] - lo) / (max - lo)) * 520).toFixed(2) +
                  " " +
                  (170 - (Math.min(r[key], 2000) / 2000) * 125).toFixed(2),
              )
              .join(" ")}" stroke="${i ? "#a84d12" : "#176a9b"}" fill="none"/>`,
        )
        .join("") +
      `<text x="60" y="195">${lo.toFixed(1)} s</text><text x="510" y="195">${max.toFixed(1)} s</text>`;
  }
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob(Array.isArray(text)?text:[text], { type })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $("#ys-run").onclick = start;
  $("#ys-step").onclick = () => {
    pause();
    step();
    render();
  };
  $("#ys-reset").onclick = reset;
  $("#ys-stop").onclick = () => {
    window.dispatchEvent(new Event("yankson:stop"));
    u[5] = 1;
    step();
    pause();
    render();
  };
  $("#ys-recover").onclick = () => {
    u[6] = 1;
    step();
    render();
  };
  $("#ys-short").onclick = () =>
    contact(
      Math.min(parameters[2] - 0.01, Math.max(0.3, parameters[1] + 0.01)),
    );
  $("#ys-long").onclick = () => contact(parameters[2] + 0.2);
  $("#ys-fail").onclick = () =>
    contact(
      Math.min(parameters[2] - 0.01, Math.max(0.3, parameters[1] + 0.01)),
      false,
    );
  $("#ys-press").onclick = () => {
    u[0] = 1;
    u[1] = 1;
    step();
    render();
  };
  $("#ys-release").onclick = () => {
    gesture = null;
    u[0] = 0;
    step();
    render();
  };
  for (const kind of ["fresh", "stale", "wrong"])
    $("#ys-voice-" + kind).onclick = () => voice(kind);
  $("#ys-csv").onclick = () =>
    download(
      E.columns.join(",") + "\n" + rows.map((r) => r.join(",")).join("\n"),
      "yankson.csv",
      "text/csv",
    );
  // Keep large traces in bounded chunks. The first line contains all replay inputs.
  function exportRun(data) {
    if(data.rows.length<=5000)return JSON.stringify(data);
    const {signalTrace,...core}=data;
    const {supplementary,...info}=signalTrace;
    const parts=[JSON.stringify({chunkedTrace:1,...core}).slice(0,-1),',\n"signalTrace":',JSON.stringify(info).slice(0,-1),',"supplementary":['];
    for(let i=0;i<supplementary.length;i+=500)
      parts.push(new Blob([(i?',':'')+'\n'+JSON.stringify(supplementary.slice(i,i+500)).slice(1,-1)]));
    parts.push('\n]}}');
    return parts;
  }
  $("#ys-json").onclick = () =>
    download(
      exportRun(
        {
          runSeconds: duration,
          model: "Yankson Concept One",
          version: "1.0",
          type: "interactive virtual-engine samples",
          parameters: engine.parameters,
          practical: window.YanksonPractical?.metadata(),
          electrical: window.YanksonCircuit?.snapshot(),
          signalTrace: window.YanksonTeaching?.trace(),
          columns: E.columns,
          inputs,
          rows,
          events,
          evidence: window.YanksonEvidence?.snapshot(),
          rawInputs,
          supplementarySchema: "atu.yankson.telemetry.v1",
        },
      ),
      "yankson.json",
      "application/json",
    );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", pause);
  reset();
  window.YanksonLab = {
    get stopStatus(){return stopStatus},
    get duration(){return duration},
    get durationLocked(){return engine.locked||row?.[1]===2},
    setDuration(seconds){if(this.durationLocked)throw Error("Reset before changing duration");engine.setDuration(seconds);duration=seconds},
    get telemetry() {
      return latestTelemetry && structuredClone(latestTelemetry);
    },
    get runId() {
      return window.YanksonEvidence?.runId;
    },
    snapshot() {
      return {
        runSeconds:duration,
        parameters: parameters.slice(),
        columns: E.columns.slice(),
        inputNames: E.inputNames.slice(),
        inputs: inputs.map((r) => r.slice()),
        rawInputs: rawInputs.map((r) => r.slice()),
        rows: rows.map((r) => r.slice()),
      };
    },
    get row() {
      return row.slice();
    },
    get time() {
      return engine.time;
    },
    get generation() {
      return generation;
    },
    get playing() {
      return playing;
    },
    get parameters() {
      return parameters.slice();
    },
    get debt() {
      return debt;
    },
    start() {
      if (!playing) start();
    },
    pause,
    syncClock,
    step() {
      step();
      render();
    },
    contact(down, match = 0) {
      commandSource = "measured on-screen contact";
      u[0] = +down;
      u[1] = match;
      step();
      render();
    },
    cancelQueuedContact() {
      gesture = null;
      u[0] = 0;
      u[1] = 0;
      // A changed identity/contact path cancels pending authorization in LOCKED/AUTHORIZED.
      // Native behavior while CRANKING/RUNNING is retained.
      if (row[1] < 2) u[6] = 1;
      step();
      render();
    },
    cancelContact() {
      u[1] = -1;
      u[0] = 1;
      step();
      u[0] = 0;
      step();
      render();
    },
    voice(capture, sourceName = "browser recognition production") {
      commandSource = sourceName;
      seq++;
      u[2] = seq;
      u[3] = capture;
      u[4] = 1;
      step();
      render();
    },
    apply(p) {
      E.validateParameters(p);
      parameters = p.slice();
      reset();
    },
    reset,
  };
})();
