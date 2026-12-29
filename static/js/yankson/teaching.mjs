const {
  DEFAULT_ELECTRICAL,
  ELECTRICAL_FIELDS,
  evaluateElectrical,
} = await import(window.YanksonAssetURL("./electrical.mjs", import.meta.url));
const $ = (s) => document.querySelector(s),
  lab = window.YanksonLab,
  app = $("#yp-workbench");
const panel = document.createElement("section");
panel.id = "ya-results";
panel.className = "content-panel";
panel.innerHTML = `<p class="eyebrow">Technical result → Physical response</p><h2>Follow the starting system</h2><nav class="ys-buttons" aria-label="Starting output views"><button id="ya-tab-engine" class="btn btn-primary" aria-pressed="true">Engine and starter</button><button id="ya-tab-signals" class="btn btn-outline-primary" aria-pressed="false">Voice, binary and CAN</button><button id="ya-tab-circuit" class="btn btn-outline-primary" aria-pressed="false">Circuit health and faults</button></nav>
<section id="ya-engine-panel"><h3>Future engine-stand concept · starter focus</h3><p>Future concept based on the proposed 1NZ stand, tank, radiator, control panel and protected relays. This is teaching geometry, not a constructed or validated hardware installation.</p><div class="ys-buttons"><button id="ya-camera-wide" class="btn btn-outline-secondary">Whole stand</button><button id="ya-camera-starter" class="btn btn-outline-secondary">Starter close-up</button><button id="ya-transparent" class="btn btn-outline-secondary" aria-pressed="false">Transparent engine casing</button></div><div id="ya-stand"></div><p id="ya-stand-status" role="status"></p><p class="small">Starter pinion engages only with the starter command. Flywheel motion follows calculated plant RPM; rendering can strobe at speed. Qualified CAN feedback releases the starter while run supply stays on.</p></section>
<section id="ya-signals-panel" hidden><h3>Signal conversion and feedback</h3><div id="ya-microphone"></div><div id="ya-chain" class="ya-chain"></div><p class="small">Speech recognition produces text, not raw audio bits in this lab. The binary view encodes that text as UTF-8 bytes; command ID 1 is a separate software decision. The existing demonstration CAN ID 0x100 carries RPM feedback to the supervisor; it is not an OEM start-message definition.</p><div class="ya-signal-grid"><section><h4>Recognized text → UTF-8 bytes</h4><pre id="ya-binary">No live recognition result yet.</pre></section><section><h4>Command and permission</h4><pre id="ya-command">No voice command sampled.</pre></section><section><h4>CAN receiver and validity</h4><pre id="ya-can"></pre></section><section><h4>Electrical differential test sample</h4><pre id="ya-levels"></pre></section></div><div id="ya-charts" class="ya-charts"></div><details><summary>Signal event log</summary><pre id="ya-signal-events"></pre></details></section>
<section id="ya-circuit-panel" hidden><h3>Electrical teaching bench</h3><p>Independent ideal DC and static CAN checks feed the original supervisor as power/interlock/feedback faults. This is not SPICE, a production CAN physical-layer decoder, or a fuse time-current model. Starter supply current is prospective I = V/(cable resistance + starter resistance).</p><div id="ya-electric-fields" class="ys-fields"></div><div class="ys-buttons"><button id="ya-check" class="btn btn-primary">Check circuit integrity</button><button id="ya-fuse" class="btn btn-outline-secondary">Replace virtual fuse</button><button id="ya-good" class="btn btn-outline-secondary">Restore electrical defaults</button></div><div id="ya-preflight" role="status"></div><div id="ya-circuit-meters" class="ya-chain"></div><p id="ya-electrical-values"></p>
<details open><summary>Lecturer trial exercises</summary><p>Save an exercise to your staff account, then share its ID with approved students. Loading an exercise restores its starting faults and resets the experiment. Students repair their browser’s copy; it does not alter the saved question.</p><label for="ya-exercise-title">Exercise title</label><input id="ya-exercise-title" class="form-control" maxlength="120"><label for="ya-instructions">Student instructions</label><textarea id="ya-instructions" class="form-control" maxlength="3000"></textarea><div class="ys-buttons"><button id="ya-save-exercise" class="btn btn-primary">Save lecturer exercise</button><button id="ya-list-exercises" class="btn btn-outline-secondary">My saved exercises</button></div><label for="ya-exercise-list">Saved exercise</label><select id="ya-exercise-list" class="form-select"><option value="">Choose a saved exercise</option></select><label for="ya-exercise-id">Shared exercise ID</label><input id="ya-exercise-id" type="number" class="form-control" min="1"><button id="ya-load-exercise" class="btn btn-outline-primary">Load shared exercise</button><p id="ya-exercise-status" role="status"></p></details></section>`;
app.after(panel);
let telemetry = lab.telemetry || null;
let lastDecision = null;
let supplementary = [];
let config = { ...DEFAULT_ELECTRICAL },
  fuseOpen = false,
  lastRow = lab.row,
  stand = null,
  visible = true,
  series = [],
  events = [],
  voice = null,
  identity = "none",
  lastDraw = -1,
  lastStand = -Infinity;
// Shared lab-help.js owns click, keyboard, dismissal and popup positioning.
function help(title, text) {
  const span = document.createElement("span");
  const button = document.createElement("button");
  const tip = document.createElement("span");
  span.className = "ya-help";
  button.type = "button";
  button.textContent = "i";
  button.setAttribute("aria-label", "Explain " + title);
  button.setAttribute("aria-expanded", "false");
  tip.id = "ys-tip-" + crypto.randomUUID();
  tip.className = "ys-tooltip";
  tip.setAttribute("role", "tooltip");
  tip.textContent = text;
  tip.hidden = true;
  button.setAttribute("aria-describedby", tip.id);
  span.append(button, tip);
  return span;
}
for (const [key, title, unit, lo, hi, step, description] of ELECTRICAL_FIELDS) {
  const field = document.createElement("div"),
    label = document.createElement("label"),
    input = document.createElement("input");
  label.textContent = title + " (" + unit + ")";
  input.id = "ya-electrical-" + key;
  input.type = "number";
  input.min = lo;
  input.max = hi;
  input.step = step;
  input.value = config[key];
  input.className = "form-control";
  label.htmlFor = input.id;
  field.append(
    label,
    help(
      title,
      description + " Allowed range: " + lo + " to " + hi + " " + unit + ".",
    ),
    input,
  );
  $("#ya-electric-fields").append(field);
  input.oninput = () => {
    try {
      const next = {
        ...config,
        [key]: input.value.trim() === "" ? NaN : Number(input.value),
      };
      evaluateElectrical(next);
      config = next;
      input.removeAttribute("aria-invalid");
      lab.pause();
      showElectrical();
      log("Electrical setting changed: " + key);
    } catch (e) {
      input.setAttribute("aria-invalid", "true");
      $("#ya-preflight").textContent = e.message;
      lab.pause();
    }
  };
}
const meters = [
  ["starterV", "Starter terminal voltage", "V", 0, 16],
  ["drop", "Cable voltage lost", "V", 0, 16],
  ["current", "Prospective starter current", "A", 0, 1000],
  ["differential", "CAN differential sample", "V", -5, 5],
];
for (const [key, title, unit, min, max] of meters) {
  const card = document.createElement("div"),
    label = document.createElement("label"),
    meter = document.createElement("meter"),
    output = document.createElement("output");
  meter.id = "ya-meter-" + key;
  meter.min = min;
  meter.max = max;
  meter.value = 0;
  label.htmlFor = meter.id;
  label.textContent = title;
  output.id = "ya-value-" + key;
  card.append(label, meter, output);
  $("#ya-circuit-meters").append(card);
}
const wires = [
    "power",
    "reference",
    "interlock",
    "match",
    "contact",
    "voice",
    "canh",
    "canl",
    "transceiver",
    "starter",
    "run",
  ],
  faults = [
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
function configuration() {
  return {
    electrical: { ...config },
    parameters: lab.parameters,
    operating: {
      extraLoadNm: Number($("#ys-load").value),
      overrideRPM: Number($("#ys-rpm").value),
    },
    wires: Object.fromEntries(
      wires.map((k) => [k, $("#yp-wire-" + k).checked]),
    ),
    faults: Object.fromEntries(faults.map((k) => [k, $("#ys-" + k).checked])),
  };
}
function health(starter = false) {
  return evaluateElectrical(config, { starter, fuseOpen });
}
function showElectrical() {
  const h = health();
  for (const [key, , unit] of meters) {
    $("#ya-meter-" + key).value = h[key];
    $("#ya-value-" + key).textContent = h[key].toFixed(2) + " " + unit;
  }
  const openPaths = wires.filter((key) => !$("#yp-wire-" + key).checked);
  $("#ya-preflight").textContent = h.ready
    ? "Electrical checks pass. Identity, contact, voice freshness and live CAN feedback must also pass."
    : h.issues.join(" · ");
  if (openPaths.length)
    $("#ya-preflight").textContent +=
      " Disconnected functional paths: " +
      openPaths.join(", ") +
      ". Each affected route remains inhibited.";
  $("#ya-preflight").textContent +=
    " Supervisor state: " +
    (lab.stopStatus?.message ?? ["LOCKED", "AUTHORIZED", "CRANKING", "RUNNING", "FAULT"][lastRow[1]]) +
    ". Identity and current permission are shown above.";
  $("#ya-preflight").dataset.ready = h.ready && !openPaths.length;
  $("#ya-electrical-values").textContent =
    "Prospective starter " +
    h.current.toFixed(1) +
    " A · cable drop " +
    h.drop.toFixed(2) +
    " V · starter terminal " +
    h.starterV.toFixed(2) +
    " V · coil " +
    h.coilA.toFixed(3) +
    " A · fuse " +
    (fuseOpen ? "OPEN" : "intact") +
    ".";
  $("#ya-levels").textContent =
    "Dominant test CANH " +
    config.canHighV.toFixed(2) +
    " V; CANL " +
    config.canLowV.toFixed(2) +
    " V\nDifferential " +
    h.differential.toFixed(2) +
    " V; common mode " +
    h.common.toFixed(2) +
    " V\nCombined termination " +
    config.terminationOhm +
    " Ω\nStatic electrical receiver check: " +
    (h.canOK ? "PASS" : "FAIL") +
    ". No propagation/ringing model.";
}
function log(text) {
  events.push({ time: lab.time, text });
  if (events.length > 300) events.shift();
  $("#ya-signal-events").textContent = events
    .map((e) => e.time.toFixed(2) + " s · " + e.text)
    .join("\n");
}
window.YanksonCircuit = {
  mapInputs(u) {
    const h = health(!!lastRow[3]);
    if (h.blows) {
      fuseOpen = true;
      log("Ideal fuse opened on over-current crank");
    }
    if (
      !h.powerOK ||
      fuseOpen ||
      document.querySelector("#ya-electric-fields [aria-invalid=true]")
    )
      u[7] = 0;
    if (!h.canOK) u[9] = 1;
  },
  snapshot() {
    return {
      configuration: configuration(),
      fuseOpen,
      computed: health(),
      assumptions:
        "Ideal DC circuit and static CAN test levels; not hardware calibration.",
    };
  },
};
$("#ya-check").onclick = () => {
  lab.pause();
  showElectrical();
  log(
    "Circuit integrity check: " +
      (health().ready ? "electrical pass" : "repair required"),
  );
};
$("#ya-fuse").onclick = () => {
  lab.pause();
  if (health().current > config.fuseA) {
    $("#ya-preflight").textContent =
      "Overload still present. Repair resistance/supply/fuse selection first.";
    return;
  }
  fuseOpen = false;
  lab.reset();
  showElectrical();
  log("Virtual fuse replaced; new authorization required.");
};
$("#ya-good").onclick = () => {
  lab.pause();
  config = { ...DEFAULT_ELECTRICAL };
  fuseOpen = false;
  for (const [key] of ELECTRICAL_FIELDS) {
    $("#ya-electrical-" + key).value = config[key];
    $("#ya-electrical-" + key).removeAttribute("aria-invalid");
  }
  lab.reset();
  showElectrical();
};
for (const tab of ["engine", "signals", "circuit"])
  $("#ya-tab-" + tab).onclick = () => {
    for (const view of ["engine", "signals", "circuit"]) {
      $("#ya-" + view + "-panel").hidden = view !== tab;
      $("#ya-tab-" + view).setAttribute("aria-pressed", view === tab);
      $("#ya-tab-" + view).classList.toggle("btn-primary", view === tab);
      $("#ya-tab-" + view).classList.toggle(
        "btn-outline-primary",
        view !== tab,
      );
    }
    stand?.setVisible(visible && tab === "engine");
    if (tab === "signals") draw();
  };
$("#ya-camera-wide").onclick = () => stand?.focus(false);
$("#ya-camera-starter").onclick = () => stand?.focus(true);
$("#ya-transparent").onclick = () => {
  const enabled = $("#ya-transparent").getAttribute("aria-pressed") !== "true";
  $("#ya-transparent").setAttribute("aria-pressed", String(enabled));
  stand?.setTransparent(enabled);
};
const observer = new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  stand?.setVisible(visible && !$("#ya-engine-panel").hidden);
});
observer.observe($("#ya-stand"));
function updateStandStatus(row) {
  $("#ya-stand-status").textContent =
    "State " +
    (lab.stopStatus?.message ?? ["LOCKED", "AUTHORIZED", "CRANKING", "RUNNING", "FAULT"][row[1]]) +
    " · starter " +
    (row[3] ? "REQUESTED" : "not requested") +
    " · delivered coil / pinion " +
    (deliveredRow(row)[3] ? "ENERGIZED / ENGAGED" : "OFF / RELEASED") +
    " · run supply " +
    (row[7] ? "ON" : "OFF") +
    " · plant " +
    row[8].toFixed(1) +
    " rpm · CAN " +
    (row[5] ? "valid" : "invalid");
}
function mountStand() {
import(window.YanksonAssetURL("./engine-stand.bundle.mjs", import.meta.url))
  .then(({ createStand }) => {
    try {
      stand = createStand($("#ya-stand"));
      stand.setVisible(visible);
      updateStandStatus(lastRow);
      stand.update(
        deliveredRow(lastRow),
        matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    } catch {
      $("#ya-stand").textContent =
        "3D unavailable. Starter/run indicators and numerical charts remain available.";
    }
  })
  .catch(
    () =>
      ($("#ya-stand").textContent =
        "3D unavailable; use the numerical response and original circuit diagram."),
  );
}
window.addEventListener("yankson:recognized", (e) => {
  voice = e.detail;
  const bytes = new TextEncoder().encode(voice.normalized);
  $("#ya-binary").textContent =
    "Text: " +
    voice.phrase +
    "\nNormalized: " +
    voice.normalized +
    "\nUTF-8 hex: " +
    [...bytes].map((x) => x.toString(16).padStart(2, "0")).join(" ") +
    "\nUTF-8 binary: " +
    [...bytes].map((x) => x.toString(2).padStart(8, "0")).join(" ");
  log(
    "Live recognition: " +
      (voice.matched ? "complete phrase matches" : "command mismatch"),
  );
});
window.addEventListener("yankson:voice-decision", (e) => {
  lastDecision = { ...e.detail, runId: lab.runId };
  window.YanksonEvidence?.add("command-decision", lastDecision);
  log("Voice decision: " + JSON.stringify(lastDecision));
  renderSignals(lab.row);
});
window.addEventListener("yankson:telemetry", (e) => {
  telemetry = e.detail;
  const delivered = deliveredRow(lab.row);
  supplementary.push({
    ...telemetry,
    ...(window.YanksonLearning?.record(lab.row, delivered, telemetry) || {}),
    runId: lab.runId,
    starterRequest: lab.row[3],
    energizedStarter: delivered[3],
    deliveredRunSupply: delivered[7],
  });
});
function deliveredRow(row) {
  const delivered = row.slice();
  const power = health().powerOK && !fuseOpen;
  delivered[3] = Number(!!row[3] && power && $("#yp-wire-starter").checked);
  delivered[7] = Number(!!row[7] && power && $("#yp-wire-run").checked);
  return delivered;
}
function renderSignals(r) {
  $("#ya-command").textContent =
    "Command ID: " +
    (voice?.matched ? "1 / 00000001" : "0 / 00000000 (no matching text)") +
    "\nPermission " +
    r[2] +
    "; accepted " +
    r[14] +
    "; rejection reason " +
    r[15] +
    "\nSequence " +
    r[25] +
    "; capture " +
    r[26].toFixed(2) +
    " s; permission epoch " +
    r[24].toFixed(2) +
    " s";
  const raw = Math.round(r[19]),
    bytes = [raw & 255, (raw >>> 8) & 255];
  $("#ya-can").textContent =
    "Expected feedback ID 0x" +
    Math.round(lab.parameters[21]).toString(16) +
    "\nIdentifier bits: " +
    Math.round(lab.parameters[21]).toString(2).padStart(11, "0") +
    " · expected DLC 8 · raw scaled RPM " +
    raw +
    "\nTeaching little-endian RPM bytes: " +
    bytes.map((b) => b.toString(16).padStart(2, "0")).join(" ") +
    "\nBits: " +
    bytes.map((b) => b.toString(2).padStart(8, "0")).join(" ") +
    "\nAccepted frame " +
    r[20] +
    "; valid/fresh " +
    r[5] +
    "; age " +
    r[18].toFixed(3) +
    " s\nDecoded CAN " +
    r[4] +
    " rpm; plant " +
    r[8].toFixed(1) +
    " rpm. Byte layout is illustrative; no OEM DBC.";
  const received = telemetry?.received;
  const receivedDetail = received
    ? `\nReceived payload: ${received.payload?.map((byte) => byte.toString(16).padStart(2, "0")).join(" ")} · frame model time ${received.time.toFixed(2)} s. Demo bytes, not a Toyota or uaEFI DBC.`
    : "";
  $("#ya-can").textContent =
    "Expected ID 0x" +
    Math.round(lab.parameters[21]).toString(16) +
    " · expected DLC 8\n" +
    (received
      ? "Received ID 0x" +
        received.identifier.toString(16) +
        " · received DLC " +
        received.dlc +
        " · decoded " +
        received.decodedRPM +
        " rpm · frame accepted " +
        received.accepted
      : "No received frame yet") +
    "\nRejection reason: " +
    (received && received.identifier !== lab.parameters[21]
      ? "unexpected identifier"
      : received && received.dlc !== 8
        ? "invalid DLC"
        : received &&
            (received.decodedRPM < 0 ||
              received.decodedRPM > lab.parameters[12])
          ? "RPM outside range"
          : !r[5]
            ? "stale or absent valid feedback"
            : "none") +
    "\nCurrent frame dropped " +
    !!telemetry?.dropped +
    " · accepted-feedback age " +
    r[18].toFixed(3) +
    " s · valid " +
    !!r[5] +
    "\nRejected fields do not replace the last accepted RPM. CAN RPM " +
    r[4] +
    " · plant RPM " +
    r[8].toFixed(1) +
    receivedDetail;
  if (lastDecision)
    $("#ya-command").textContent =
      "Command ID " +
      lastDecision.commandId +
      " / " +
      Number(lastDecision.commandId).toString(2).padStart(8, "0") +
      "\nLast evaluated command: " +
      JSON.stringify(lastDecision, null, 2) +
      "\nCurrent sampled flags: permission " +
      r[2] +
      ", accepted " +
      r[14] +
      ", rejection " +
      r[15];
  const chain = [
    ["Identity", $("#yp-identity-source").textContent],
    ["Speech text", voice ? voice.normalized : "Await recognized speech"],
    [
      "Command ID",
      lastDecision
        ? lastDecision.commandId + " · " + lastDecision.source
        : "No evaluated production command",
    ],
    ["Permission", r[2] ? "active" : "not active"],
    [
      "Supervisor",
      (lab.stopStatus?.message ?? ["LOCKED", "AUTHORIZED", "CRANKING", "RUNNING", "FAULT"][r[1]]),
    ],
    ["Relay feedback", "starter " + r[3] + " · run " + r[7]],
    ["CAN RPM", "valid " + r[5] + " · " + r[4] + " rpm"],
  ];
  $("#ya-chain").replaceChildren(
    ...chain.map(([title, value]) => {
      const d = document.createElement("div"),
        b = document.createElement("strong"),
        p = document.createElement("p");
      b.textContent = title;
      p.textContent = value;
      d.append(b, p);
      return d;
    }),
  );
}
const chartDefs = [
  [
    "Starter, run supply and permission",
    [3, 7, 2],
    ["Starter relay", "Run-supply relay", "Voice permission"],
  ],
  [
    "Plant and decoded CAN RPM",
    [8, 4],
    ["Calculated plant RPM", "CAN decoded RPM"],
  ],
  [
    "Supervisor and CAN validity",
    [1, 5],
    ["Supervisor state code", "CAN feedback valid"],
  ],
  [
    "Voice decision flags and codes",
    [14, 15],
    ["Voice accepted (0/1)", "Voice rejection code (0–3)"],
  ],
  ["Feedback age (seconds)", [18], ["CAN age (s)"]],
];
for (const [title, keys, labels] of chartDefs) {
  const fig = document.createElement("section");
  fig.className = "ya-chart";
  fig.innerHTML =
    '<h4></h4><svg viewBox="0 0 520 220" role="img"></svg><div class="ya-legend"></div>';
  fig.querySelector("h4").textContent = title;
  fig
    .querySelector("svg")
    .setAttribute("aria-label", title + " versus model time");
  for (let i = 0; i < labels.length; i++) {
    const item = document.createElement("span");
    item.textContent =
      (i === 0 ? "Solid: " : i === 1 ? "Dashed: " : "Dotted: ") + labels[i];
    item.append(
      help(
        labels[i],
        keys[i] === 18
          ? "Seconds since the last accepted RPM frame. Age beyond CAN freshness makes the numeric RPM invalid."
          : keys[i] === 1
            ? "0 locked, 1 authorized, 2 cranking, 3 running, 4 fault."
            : keys[i] === 15
              ? "0 no rejection, 1 no permission, 2 stale capture, 3 wrong command."
              : labels[i] +
                " at each recorded 10 ms sample. Binary signals use 1 for on and 0 for off.",
      ),
    );
    fig.querySelector(".ya-legend").append(item);
  }
  $("#ya-charts").append(fig);
}
function draw() {
  const end = Math.max(5, lastRow[0]),
    start = Math.max(0, end - 20),
    rows = series.filter((r) => r[0] >= start),
    colors = ["#176b9c", "#a4511c", "#674b9d"];
  [...$("#ya-charts").children].forEach((fig, i) => {
    const keys = chartDefs[i][1];
    let max = 1;
    for (const r of rows) for (const k of keys) max = Math.max(max, r[k]);
    const x = (t) => 50 + ((t - start) / (end - start)) * 450,
      y = (v) => 180 - (v / max) * 145;
    let svg =
      '<path d="M50 25V180H500" stroke="#a1b3bf" fill="none"/><text x="8" y="30">' +
      max.toFixed(1) +
      '</text><text x="28" y="184">0</text><text x="50" y="209">' +
      start.toFixed(1) +
      ' s</text><text x="450" y="209">' +
      end.toFixed(1) +
      " s</text>";
    keys.forEach((k, j) => {
      const sparse = rows.filter(
        (r, index) =>
          index % Math.max(1, Math.floor(rows.length / 500)) === 0 ||
          (k !== 8 &&
            k !== 4 &&
            k !== 18 &&
            index > 0 &&
            r[k] !== rows[index - 1][k]),
      );
      if (rows.length && sparse.at(-1) !== rows.at(-1))
        sparse.push(rows.at(-1));
      svg +=
        '<path d="' +
        sparse
          .map(
            (r, index) =>
              (index ? "L" : "M") +
              x(r[0]).toFixed(1) +
              " " +
              y(r[k]).toFixed(1),
          )
          .join(" ") +
        '" fill="none" stroke="' +
        colors[j] +
        '" stroke-width="2" stroke-dasharray="' +
        (j === 1 ? "7 4" : j === 2 ? "2 4" : "none") +
        '"/>';
    });
    fig.querySelector("svg").innerHTML = svg;
  });
}
window.addEventListener("yankson:tick", (e) => {
  lastRow = e.detail;
  series.push(lastRow);
  if (series.length > 6000) series.splice(0,1000);
});
let displayedStop = null;
window.addEventListener("yankson:sample", (e) => {
  lastRow = e.detail;
  const stopChanged = displayedStop !== lab.stopStatus;
  displayedStop = lab.stopStatus;
  if (stopChanged || lastRow[0] - lastDraw >= 0.1 || lastRow[0] < lastDraw) {
    lastDraw = lastRow[0];
    renderSignals(lastRow);
    showElectrical();
    if (!$("#ya-signals-panel").hidden) draw();
  }
  if (stopChanged || performance.now() - lastStand > 50) {
    lastStand = performance.now();
    stand?.update(
      deliveredRow(lastRow),
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }
  updateStandStatus(lastRow);
});
window.addEventListener("yankson:run-start", () => {
  events = [];
  supplementary = [];
  telemetry = null;
  lastDecision = null;
  $("#ya-signal-events").textContent = "No events in this run.";
  series = [];
  voice = null;
  lastDraw = -1;
  $("#ya-binary").textContent = "No live recognition result yet.";
});
window.YanksonTeaching = {
  replay(row) {
    const stored = supplementary[Math.round(row[0]*100)];
    const visual = row.slice();
    visual[3] = stored?.energizedStarter || 0;
    visual[7] = stored?.deliveredRunSupply || 0;
    stand?.update(
      visual,
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    $("#ya-stand-status").textContent =
      "RECORDED REPLAY · " + (stored?.stopMessage ? stored.stopMessage + " · " : "") + "model time " +
      row[0].toFixed(2) +
      " s · plant " +
      row[8].toFixed(1) +
      " rpm · starter request " +
      row[3] +
      " · delivered " +
      visual[3];
  },
  get sampledRows() {
    return supplementary.length;
  },
  trace: () => ({
    voice,
    events: events.slice(),
    supplementarySchema: "atu.yankson.telemetry.v1",
    supplementary: supplementary.slice(),
    explanation:
      "Transcript UTF-8 and demonstration CAN byte layout; not raw sampled audio or OEM DBC.",
  }),
};
async function api(path, options = {}) {
  const response = await fetch("/virtual-lab/ice/starting/exercises/" + path, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": document.querySelector("[name=csrfmiddlewaretoken]").value,
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Exercise request failed.");
  return data;
}
$("#ya-save-exercise").onclick = async () => {
  try {
    if (document.querySelector("#ya-electric-fields [aria-invalid=true]"))
      throw Error("Correct the highlighted electrical input before saving.");
    for (const selector of ["#ys-load", "#ys-rpm"])
      if (!$(selector).value.trim() || !$(selector).checkValidity())
        throw Error("Correct the operating inputs before saving.");
    const result = await api("save/", {
      method: "POST",
      body: JSON.stringify({
        title: $("#ya-exercise-title").value,
        instructions: $("#ya-instructions").value,
        configuration: configuration(),
      }),
    });
    $("#ya-exercise-status").textContent =
      "Exercise saved. Share ID " + result.id + " with approved students.";
  } catch (e) {
    $("#ya-exercise-status").textContent = e.message;
  }
};
$("#ya-list-exercises").onclick = async () => {
  try {
    const data = await api("");
    $("#ya-exercise-list").replaceChildren(
      new Option("Choose a saved exercise", ""),
      ...data.items.map((e) => new Option(e.title, e.id)),
    );
  } catch (e) {
    $("#ya-exercise-status").textContent = e.message;
  }
};
$("#ya-exercise-list").onchange = (e) =>
  ($("#ya-exercise-id").value = e.target.value);
$("#ya-load-exercise").onclick = async () => {
  try {
    const id = Number($("#ya-exercise-id").value);
    if (!Number.isSafeInteger(id) || id < 1)
      throw Error("Enter a valid shared exercise ID.");
    const data = await api(id + "/"),
      c = data.configuration;
    evaluateElectrical(c.electrical);
    YanksonEngine.validateParameters(c.parameters);
    lab.pause();
    config = { ...c.electrical };
    fuseOpen = false;
    lab.apply(c.parameters);
    for (const key of wires) $("#yp-wire-" + key).checked = c.wires[key];
    for (const key of faults) $("#ys-" + key).checked = c.faults[key];
    $("#ys-load").value = c.operating.extraLoadNm;
    $("#ys-rpm").value = c.operating.overrideRPM;
    for (const key of wires)
      $("#yp-wire-" + key).dispatchEvent(new Event("change"));
    for (const [key] of ELECTRICAL_FIELDS) {
      $("#ya-electrical-" + key).value = config[key];
      $("#ya-electrical-" + key).removeAttribute("aria-invalid");
    }
    for (const input of document.querySelectorAll("#yp-parameter-fields input"))
      input.value = c.parameters[Number(input.id.replace("yp-param-", ""))];
    $("#ya-exercise-title").value = data.title;
    $("#ya-instructions").value = data.instructions;
    lab.step();
    showElectrical();
    $("#ya-exercise-status").textContent =
      "Loaded " + data.title + ". " + data.instructions;
    log("Loaded lecturer exercise " + id);
  } catch (e) {
    $("#ya-exercise-status").textContent = e.message;
  }
};
const learnerHelp = [
  [
    "#ys-step",
    "Step 10 ms",
    "One press calculates one hundredth of a virtual second. One hundred steps span one second. It is unrelated to how long you touch the fingerprint sensor.",
  ],
  [
    "#ys-CANdrop",
    "Drop CAN frames",
    "Stop incoming feedback frames. Last RPM can remain visible, but it is not valid once freshness expires. The accepted crank retains its original deadline.",
  ],
  [
    "#ys-badID",
    "Wrong CAN ID",
    "Reject feedback with an unexpected identifier. Receiving any CAN traffic is not enough: ID, length, range and age must pass.",
  ],
  [
    "#ys-badDLC",
    "Wrong CAN length",
    "Reject a frame whose declared data length differs from the demonstration format.",
  ],
  [
    "#ys-badRange",
    "Invalid RPM",
    "Reject a decoded RPM outside the permitted range.",
  ],
  [
    "#ys-ignitionAllowed",
    "Ignition allowed",
    "Disable combustion while keeping the starter circuit present. The crank should time out and latch a fault.",
  ],
  [
    "#ys-powerGood",
    "Supply power",
    "A simulated supply failure removes outputs. The electrical bench can independently inhibit power.",
  ],
  [
    "#ys-interlockOK",
    "Stand interlock",
    "A stand permit must be closed. An open interlock inhibits operation and can latch a fault.",
  ],
  [
    "#ys-monitorConnected",
    "Monitor",
    "Monitoring is observational. Losing it does not grant permission or change a crank deadline.",
  ],
];
for (const [selector, title, text] of learnerHelp) {
  const target = $(selector),
    label = target.closest("label");
  if (label) {
    const wrapper = document.createElement("div");
    wrapper.className = "ya-field-help";
    label.before(wrapper);
    wrapper.append(label, help(title, text));
  } else target.after(help(title, text));
}
showElectrical();
renderSignals(lastRow);
draw();
window.addEventListener("pagehide", () => {
  observer.disconnect();
  stand?.destroy();
});
const { mountMicrophone } = await import(window.YanksonAssetURL("./microphone.mjs", import.meta.url));
mountMicrophone(document.querySelector("#ya-microphone"));
const { mountGuide } = await import(window.YanksonAssetURL("./guide.mjs", import.meta.url));
const { mountWorkbench } = await import(window.YanksonAssetURL("./workbench.mjs", import.meta.url));
mountWorkbench();
window.YanksonEvidence?.setInitialConfiguration(configuration());
const { mountEvidenceControls } = await import(window.YanksonAssetURL("./experiments.mjs", import.meta.url));
mountEvidenceControls();
if (document.getElementById('yl-template')) {
  try {
    const {mountLearning}=await import(window.YanksonAssetURL('./learning.mjs',import.meta.url));
    await mountLearning();
  } catch(error) {
    console.error(error);
    document.getElementById('ys-layout-loading').textContent='Learning panel unavailable. Return to the standard experiment using the link above.';
    window.YanksonLab.pause();
    throw error;
  }
}
document.getElementById('ys-layout-source').hidden=false;
document.getElementById('ys-layout-source').dataset.ready='true';
document.getElementById('ys-layout-loading').remove();
// Guide fetch and GPU initialization must not delay the usable workspace.
mountGuide(help).finally(()=>requestAnimationFrame(()=>setTimeout(mountStand,0)));
