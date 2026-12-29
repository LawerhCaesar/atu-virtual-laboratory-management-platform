// Approved Follow-Up 02 views, scoped to this experiment. Playback and input
// ownership stay with the existing workspace, including stop and expiry.
export function mountSignals(host, api, hooks) {
  const shadow = host.attachShadow({ mode: "open" });
  shadow.append(
    document.getElementById("signal-template").content.cloneNode(true),
  );
  const root = shadow.querySelector("#atu-shaft-lab"),
    q = (s) => root.querySelector(s),
    $ = (id) => q("#" + id);
  const {
    pickups,
    rotorSignal,
    shaftSignals,
    signalAt,
    sample,
    instantText,
    pickupName,
    upperTime,
    payloadKeys,
    wirePeriod,
    pulseTicks,
    hex8,
    messageAt,
    measurements,
    toothCounts,
  } = api;
  let toothCount = api.teeth,
    camTeeth = api.targets,
    sweepView = "time",
    capture;
  const drive = hooks.drive,
    manual = false;
  $("driveSlot").replaceWith(hooks.art);
  function setCamTeeth(n) {
    api.setCamTeeth(n);
    toothCount = api.teeth;
    camTeeth = api.targets;
  }
  function ensureDecoder() {
    return (capture = api.ensureDecoder(frames));
  }
  function tx(
    x,
    y,
    text,
    size = 16,
    col = "#eef6ff",
    bold = 500,
    anchor = "middle",
  ) {
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      anchor +
      '" font-size="' +
      size +
      '" font-weight="' +
      bold +
      '" fill="' +
      col +
      '">' +
      text +
      "</text>"
    );
  }
  const colors = {
    cam: "#e5acff",
    power: "#ffb84c",
    input: "#52d8ff",
    control: "#43e2b4",
    can: "#bf9aff",
    idle: "#647b93",
    fault: "#ff777c",
    mech: "#dce6f0",
  };
  const tips = {
    battery: [
      "12 V battery",
      "The simulated supply normally feeds the starter’s B terminal even when the starter relay is open. Voltage at B does not prove that the motor is turning.",
    ],
    fuse: [
      "Fuse and cable",
      "This simplified circuit represents a protected supply. A broken fuse opens the path. Raising the cable resistance reduces the voltage available under starter load.",
    ],
    finger: [
      "R503 fingerprint module",
      "Practice identity supplies a simulated match. Release after 0.15 s but before the long-press limit to authorise speech. A sustained match requests a direct start.",
    ],
    voice: [
      "DFRobot voice module",
      "The diagram shows the role of the voice module. The microphone service supplies final words. Only a fresh match inside the ten-second permission window can request a voice start.",
    ],
    esp: [
      "ESP32-WROOM-32",
      "The virtual supervisor checks permission, electrical readiness and fresh speed data. This diagram groups the protective driver with the relay control. No physical device is connected.",
    ],
    K1: [
      "K1 · Starter relay",
      "The control signal energises the coil and closes a normally open contact. A closed contact sends the supply to terminal S on the solenoid. The battery feed to B is separate.",
    ],
    K2: [
      "K2 · Run relay",
      "The run relay supplies the simulated engine management system during cranking and running. The starter relay can therefore release while the engine continues to run.",
    ],
    sol: [
      "Starter solenoid",
      "The S terminal receives the start signal. The solenoid closes its main contact to connect battery terminal B to the motor. The control circuit and motor supply are distinct.",
    ],
    starter: [
      "Starter motor",
      "The motor turns the crankshaft while the solenoid contact is closed. A valid running-speed signal releases the starter. A three-second limit protects against excessive cranking in the default model.",
    ],
    engine: [
      "Toyota 1NZ model",
      "The engine model returns speed to the ECU. The illustrated engine is a visual concept. Its appearance does not constitute physical validation.",
    ],
    ecu: [
      "rusEFI uaEFI 121-pin ECU",
      "The crankshaft position sensor (CKP) supplies a speed and position reference. The camshaft position sensor (CMP) identifies cycle phase. The ECU reports speed on CAN. Select CKP + CMP scope to inspect the two teaching signals. Its monitoring logic is available before the run relay powers the simulated engine services.",
    ],
    can: [
      "SN65HVD230 transceiver",
      "The 3.3 V CAN transceiver connects the ESP32 CAN controller to the bus. Missing or stale speed data blocks a new crank. A dropout during cranking leaves the original deadline in effect.",
    ],
    monitor: [
      "Remote monitoring",
      "This link lets a student monitor the experiment remotely. Disconnecting it does not remove the local CAN signal or prevent a start.",
    ],
  };
  const units = {
    battery: [12, 10, 181, 60, "Battery"],
    fuse: [275, 10, 166, 60, "Fuse + cable"],
    finger: [12, 91, 181, 69, "R503 sensor"],
    voice: [12, 184, 181, 70, "DFRobot voice"],
    esp: [249, 91, 193, 163, "ESP32"],
    sol: [780, 84, 185, 78, "Solenoid"],
    K1: [525, 84, 192, 78, "K1 · Starter relay"],
    K2: [525, 184, 192, 78, "K2 · Run relay"],
    starter: [1005, 84, 183, 78, "Starter motor"],
    engine: [1005, 184, 183, 78, "1NZ engine"],
    ecu: [730, 283, 235, 70, "uaEFI · 121-pin ECU"],
    can: [483, 283, 199, 70, "SN65HVD230"],
    monitor: [12, 283, 181, 70, "IoT monitor"],
  };
  let defs =
    "<defs>" +
    Object.entries(colors)
      .map(
        ([k, c]) =>
          '<marker id="m' +
          k +
          '" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="' +
          c +
          '" d="M0 0L6 3L0 6Z"/></marker>',
      )
      .join("") +
    "</defs>";
  const links = {
    feed: "M193 40H275",
    bus: "M441 40H869V84",
    s1: "M612 40V84",
    s2: "M480 40V108 Q494 119 480 132 V175H612V184",
    match: "M193 124H249",
    command: "M193 219H249",
    start: "M442 119H525",
    run: "M442 219H525",
    toS: "M717 123H780",
    bm: "M965 123H1005",
    shaft: "M1096 162V184",
    toECU: "M717 225H766V283",
    ignite: "M888 283V219H1005",
    rpmLine: "M1045 262V302H965",
    camLine: "M1146 262V338H965",
    network: "M730 318H682",
    data: "M483 318H346V254",
    iot: "M287 254V318H193",
  };
  let wires =
    defs +
    Object.entries(links)
      .map(
        ([k, d]) =>
          '<g id="line' +
          k +
          '"><path class="route" d="' +
          d +
          '"/><path class="march" d="' +
          d +
          '"/></g>',
      )
      .join("");
  function relayMark(k, x, y) {
    return (
      '<g transform="translate(' +
      x +
      " " +
      y +
      ')" id="relay' +
      k +
      '"><path d="M0 12H8q6-22 12 0q6-22 12 0q6-22 12 0H51" stroke="currentColor" fill="none" stroke-width="2"/><path d="M62 10h11 M118 10h33" stroke="#91a4b8" stroke-width="2.6"/><circle cx="73" cy="10" r="3" fill="#ffb84c"/><circle cx="118" cy="10" r="3" fill="#b2c6db"/><path class="lever" d="M73 10L118 10" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" style="transform-origin:73px 10px"/><text class="relayword" x="78" y="31" font-size="14" font-weight="600" fill="currentColor" text-anchor="middle"></text></g>'
    );
  }
  for (let [k, [x, y, w, h, label]] of Object.entries(units)) {
    let relay = ["K1", "K2", "sol"].includes(k);
    wires +=
      '<g tabindex="0" role="button" class="unit" data-key="' +
      k +
      '" aria-label="' +
      label +
      ' details"><title>' +
      tips[k][0] +
      '</title><rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" class="plate" rx="10" stroke-width="1.7" fill="#122e48"/>' +
      tx(
        x + w / 2,
        y + (k === "esp" ? 34 : 23),
        label,
        k === "esp" ? 22 : 17,
        "#f4f8ff",
        650,
      );
    if (relay) wires += relayMark(k, x + 19, y + 38);
    else {
      if (k === "esp")
        wires +=
          tx(x + 96, y + 57, "WROOM-32", 15, "#b3c8dd") +
          '<path d="M268 162H423" stroke="#49637e"/>' +
          tx(x + 96, y + 97, "Start controller", 16, "#d9eaf7") +
          tx(x + 96, y + 143, "Relay drivers", 15, "#b3c8dd");
      wires +=
        '<text class="unitword" x="' +
        (x + w / 2) +
        '" y="' +
        (y + (k === "esp" ? 120 : h - 14)) +
        '" font-size="16" font-weight="600" text-anchor="middle"></text>';
    }
    wires += "</g>";
  }
  $("wires").innerHTML =
    wires +
    tx(1005, 293, "CKP", 16, colors.input, 700) +
    tx(1090, 329, "CMP", 16, colors.cam, 700) +
    tx(885, 73, "B", 15, colors.power, 600) +
    tx(765, 111, "S", 15, colors.power, 600) +
    tx(1034, 45, "Starting circuit", 20, "#adc3d9", 600) +
    tx(1034, 65, "Functional view", 14, "#9fb6cd");
  function wire(k, kind, flow = true) {
    let g = $("line" + k);
    if (g.dataset.style === kind + flow) return;
    g.dataset.style = kind + flow;
    g.firstChild.setAttribute("stroke", colors[kind]);
    g.firstChild.setAttribute("marker-end", "url(#m" + kind + ")");
    g.lastChild.style.display =
      flow && kind !== "idle" && kind !== "fault" ? "" : "none";
  }
  function unit(k, kind, caption, closed = false) {
    let u = q('[data-key="' + k + '"]');
    if (u.dataset.state === kind + caption + closed) return;
    u.dataset.state = kind + caption + closed;
    let tint = colors[kind];
    u.querySelector("rect").setAttribute("stroke", tint);
    let t =
      u.querySelector("text.unitword") || u.querySelector("text.relayword");
    t.textContent = caption;
    t.setAttribute("fill", kind === "idle" ? "#c3d4e3" : tint);
    let lever = u.querySelector(".lever");
    if (lever) {
      u.style.color = kind === "idle" ? "#aabed3" : tint;
      lever.style.transform = closed ? "rotate(0deg)" : "rotate(-23deg)";
    }
  }

  function diagram(x) {
    let { c, r, pressed: p, kind } = x,
      on = !!r[3] && c.k1 && c.fuse,
      run = !!r[7] && c.k2 && c.fuse,
      power = c.fuse ? "power" : "fault",
      good = !!r[5],
      auth = p || r[2] || r[1] === 2 || r[1] === 3,
      spk = !!r[2] || kind === "Voice",
      sig = good ? "can" : "fault",
      live = on || run;
    wire("feed", c.v ? "power" : "fault", live);
    wire("bus", c.fuse ? "power" : "idle", on);
    wire("s1", c.fuse ? "power" : "idle", on);
    wire("s2", c.fuse ? "power" : "idle", run);
    wire("match", !c.match ? "fault" : auth ? "input" : "idle", p || !!r[2]);
    wire("command", spk ? "input" : "idle", spk && r[1] < 3);
    wire("start", !c.k1 ? "fault" : on ? "control" : "idle");
    wire("run", !c.k2 ? "fault" : run ? "control" : "idle");
    wire("toS", on ? "power" : "idle");
    wire("bm", on ? "power" : "idle");
    wire("shaft", on && !manual ? "mech" : "idle");
    wire("toECU", run ? "power" : "idle");
    wire(
      "ignite",
      manual
        ? "idle"
        : !c.spark || c.shaft === "ckp" || c.shaft === "cmp"
          ? "fault"
          : run
            ? "control"
            : "idle",
    );
    wire("rpmLine", c.shaft === "ckp" ? "fault" : r[8] > 0 ? "input" : "idle");
    wire("camLine", c.shaft === "cmp" ? "fault" : r[8] > 0 ? "cam" : "idle");
    wire("network", sig);
    wire("data", sig);
    wire("iot", c.monitor ? "input" : "fault", live && c.monitor);
    unit("battery", "power", c.v.toFixed(1) + " V");
    unit(
      "fuse",
      !c.powerOK ? "fault" : power,
      c.fuse ? c.starterV.toFixed(2) + " V" : "Open",
    );
    unit(
      "finger",
      !c.match ? "fault" : auth ? "input" : "idle",
      c.match ? (p ? "Reading" : auth ? "Match" : "Ready") : "Rejected",
    );
    unit(
      "voice",
      spk ? "input" : "idle",
      r[2] ? "Permitted" : kind === "Voice" && live ? "Accepted" : "Standby",
    );
    unit(
      "esp",
      r[1] === 4 ? "fault" : live ? "control" : "input",
      manual
        ? "Relay test"
        : x.stopStatus?.compact ?? ["Locked", "Authorised", "Cranking", "Running", "Fault"][r[1]],
    );
    for (let [k, state, ok] of [
      ["K1", on, c.k1],
      ["K2", run, c.k2],
      ["sol", on, true],
    ])
      unit(
        k,
        ok ? (state ? "control" : "idle") : "fault",
        ok ? (state ? "Closed" : "Open") : "Path open",
        state,
      );
    unit(
      "starter",
      on ? "power" : "idle",
      on ? (manual ? "Test load" : "Engaged") : "Off",
    );
    unit("engine", r[8] > 0 ? "control" : "idle", Math.round(r[8]) + " rpm");
    if (c.shaft === "ckp" || c.shaft === "cmp")
      unit(
        "ecu",
        "fault",
        c.shaft === "ckp" ? "CKP disconnected" : "CMP disconnected",
      );
    else
      unit(
        "ecu",
        c.spark ? "input" : "fault",
        !c.spark ? "No ignition" : run ? "Run supply on" : "Standby",
      );
    unit("can", sig, good ? r[4] + " rpm" : "No valid data");
    unit(
      "monitor",
      c.monitor ? "input" : "fault",
      c.monitor ? "Connected" : "Offline",
    );
  }
  const tau = Math.PI * 2,
    wrap = (a, n = tau) => ((a % n) + n) % n,
    blue = "#66ddff",
    violet = "#dfaeff",
    mint = "#65e9bf",
    gold = "#ffc368",
    red = "#ff9491",
    muted = "#acbed2",
    white = "#f3faff";
  const text = (id, s) => {
    const n = $(id);
    if (n && n.textContent !== String(s)) n.textContent = s;
  };
  const note = (id, s, cl = "") => {
    text(id, s);
    if ($(id)) $(id).className = cl;
  };
  const rowVal = (label, id) =>
    '<div class="pair"><span>' + label + '</span><b id="' + id + '"></b></div>';
  const num = (n, d = 1) => Number(n.toFixed(d)).toString();
  const pageNames = {
    engine: "Engine",
    circuit: "Technical circuit",
    wheels: "Trigger wheels and sensors",
    can: "CAN data inspector",
    scope: "Virtual oscilloscope",
    fault: "Fault diagnosis",
    condition: "ECU signal path",
    components: "System components",
  };
  let mystery = false,
    guess = "",
    answerShown = false,
    frames = [],
    runTime = 0,
    playing = false,
    tab = "engine",
    zoom = "both",
    component = "ECU",
    scale = 140,
    fault = "normal";

  function pen(el) {
    return el.getContext("2d");
  }
  function shape(g, pts, fill, stroke, width = 1, closed = true) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (closed) g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.lineWidth = width;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function disc(g, x, y, r, fill, edge, w = 1, sy = 1) {
    g.beginPath();
    g.ellipse(x, y, r, r * sy, 0, 0, tau);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (edge) {
      g.lineWidth = w;
      g.strokeStyle = edge;
      g.stroke();
    }
  }
  function box(g, x, y, w, h, r, fill, edge) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (edge) {
      g.lineWidth = 1.2;
      g.strokeStyle = edge;
      g.stroke();
    }
  }
  function metal(
    g,
    x,
    y,
    w,
    h,
    pal = [
      "#273d54",
      "#72899d",
      "#d8e8ed",
      "#91abc1",
      "#4d6c88",
      "#192e47",
      "#708ca2",
    ],
  ) {
    const grad = g.createLinearGradient(x, y, x + w, y + h);
    pal.forEach((s, i) => grad.addColorStop(i / (pal.length - 1), s));
    return grad;
  }
  function label(
    g,
    s,
    x,
    y,
    size = 15,
    color = white,
    align = "center",
    weight = 550,
  ) {
    g.textAlign = align;
    g.textBaseline = "middle";
    g.font = weight + " " + size + 'px "Segoe UI",Arial,sans-serif';
    g.fillStyle = color;
    g.fillText(s, x, y);
  }
  function rod(g, x, y, u, v, w, c) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(v - y, u - x));
    let length = Math.hypot(v - y, u - x);
    box(g, 0, -w / 2, length, w, 2, metal(g, 0, -w / 2, 0, w, c), "#233a50");
    g.restore();
  }
  function cog(g, x, y, r, a, count, tone, missing = false) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    let p = [];
    for (let j = 0; j < count; j++) {
      for (const [k, m] of [
        [-0.5, 0.88],
        [-0.26, 0.88],
        [-0.2, 1],
        [0.2, 1],
        [0.26, 0.88],
        [0.5, 0.88],
      ]) {
        const v = ((j + k) * tau) / count - Math.PI / 2,
          l = r * (missing && j === count - 1 ? 0.88 : m);
        p.push([l * Math.cos(v), l * Math.sin(v)]);
      }
    }
    shape(g, p, metal(g, -r, -r, r * 2, r * 2), tone, 1.4);
    disc(g, 0, 0, 0.76 * r, "#1a3044", "#c2d4e3", 1.4);
    for (let i = 0; i < 6; i++) {
      g.rotate(tau / 6);
      rod(g, 0, 0, r * 0.72, 0, r * 0.13);
    }
    disc(g, 0, 0, 0.36 * r, metal(g, -0.27 * r, 0, 0.53 * r, 0), "#3f617a");
    disc(g, 0, 0, r * 0.175, "#091d32", "#c3d8e6", 1.6);
    disc(g, 0, -r * 0.814, r * 0.055, tone);
    g.restore();
  }
  function wheel(canvas, s, cam) {
    const g = pen(canvas);
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 200, 150);
    const key = cam ? "cmp" : "ckp",
      vr = pickups[key] === "vr",
      value = rotorSignal(key, s);
    const ok = s[key],
      hot = cam ? s.camHigh : s.crankHigh,
      angle = ((cam ? s.camAngle : s.angle) * tau) / 360,
      tone = !ok ? red : cam ? violet : blue;
    g.save();
    g.translate(97, 86);
    const radius = 57;
    if (!cam) {
      g.save();
      g.rotate(angle);
      const pts = [];
      for (let i = 0; i < 12; i++) {
        let edge = i === 11 ? 44 : radius;
        for (let [d, r] of [
          [0, 44],
          [0, edge],
          [-15, edge],
          [-15, 44],
          [-30, 44],
        ]) {
          let p = ((-30 * i + d) * Math.PI) / 180 - Math.PI / 2;
          pts.push([Math.cos(p) * r, Math.sin(p) * r]);
        }
      }
      shape(g, pts, metal(g, -52, -45, 98, 95), tone, 1.6);
      disc(g, 0, 0, 34, "#162f49", "#7ca3bc");
      for (let i = 0; i < 6; i++) {
        g.rotate(tau / 6);
        rod(g, 0, 0, 34, 0, 7);
      }
      disc(g, 0, 0, 16, "#96acba", "#1e3545");
      disc(g, 0, 0, 8, "#21394d");
      g.rotate(-Math.PI / 2 + 0.24);
      disc(g, 39, 0, 3, gold);
      g.restore();
    } else {
      g.save();
      g.rotate(angle);
      for (const [i, t] of camTeeth.entries()) {
        const a = -Math.PI / 2 - (t.end * Math.PI) / 180,
          b = -Math.PI / 2 - (t.start * Math.PI) / 180;
        g.beginPath();
        g.arc(0, 0, 57, a, b);
        g.arc(0, 0, 41, b, a, true);
        g.closePath();
        g.fillStyle = !ok ? "#98a9b8" : hot && s.tooth === i ? "#fbf1ff" : tone;
        g.fill();
        g.strokeStyle = i === 0 ? gold : "#c59adc";
        g.lineWidth = i === 0 ? 1.9 : 1;
        g.stroke();
        if (!i)
          disc(
            g,
            50 * Math.cos((a + b) / 2),
            50 * Math.sin((a + b) / 2),
            2.7,
            "#643f13",
            gold,
            1.4,
          );
      }
      disc(g, 0, 0, 43, metal(g, -41, -36, 87, 74), "#a4c0d9", 1.6);
      for (let i = 0; i < 3; i++) {
        g.rotate(tau / 3);
        disc(g, 27, 0, 10, "#18334a", "#c3d4e5");
      }
      disc(g, 0, 0, 12, "#243952", "#5f7f95", 3);
      g.restore();
    }
    box(g, -15, -82, 30, 15, 3, "#425a71", tone);
    box(g, -6, -67, 12, 7, 1, hot ? tone : "#6a7b8a", tone);
    if (vr) {
      for (let i = -9; i <= 9; i += 4) {
        shape(
          g,
          [
            [i - 2, -79],
            [i + 1, -70],
          ],
          null,
          "#ffca8a",
          1.7,
          false,
        );
      }
    } else
      shape(
        g,
        [
          [-11, -72],
          [-6, -72],
          [-6, -78],
          [5, -78],
          [5, -72],
          [11, -72],
        ],
        null,
        white,
        1.5,
        false,
      );
    if (ok && s.turning) {
      const glow = vr ? Math.abs(value) : value;
      disc(g, 77, -63, 6 + 5 * glow, tone + "2d");
    }
    shape(
      g,
      [
        [15, -75],
        [39, -75],
        [52, -63],
        [73, -63],
      ],
      null,
      tone,
      2,
      false,
    );
    disc(g, 77, -63, 4, Math.abs(value) > 0.025 ? tone : "#47576a", tone);
    g.restore();
  }
  function dial(z) {
    let g = pen($("gauge"));
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 245, 235);
    g.translate(122, 119);
    const polar = (v, r) => [
      Math.cos(2.4 + 4.62 * v) * r,
      Math.sin(2.4 + 4.62 * v) * r,
    ];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40;
      shape(
        g,
        [polar(a, 101), polar(a, i % 5 ? 96 : 89)],
        null,
        i === 24 ? gold : muted,
        i % 5 ? 1 : 2,
        false,
      );
      if (i % 10 === 0) label(g, String(i * 25), ...polar(a, 76), 12);
    }
    let ratio = Math.min(1, z.rpm / 1000);
    g.beginPath();
    g.arc(0, 0, 107, 2.4, 2.4 + 4.62 * ratio);
    g.lineWidth = 5;
    g.strokeStyle = blue;
    g.stroke();
    shape(g, [[0, 0], polar(ratio, 84)], null, gold, 3, false);
    disc(g, 0, 0, 6, white);
    label(g, Math.round(z.rpm), 0, 42, 33);
    label(g, "rpm", 0, 68, 13, muted);
  }
  // All traces and both rotors share the integrated engine angle. Values are illustrative, not voltages.
  function trace(el, z, source, period = 0, hue = null) {
    const g = pen(el),
      W = el.clientWidth,
      H = el.clientHeight;
    if (!W || !H) return;
    const k = source === "cmp" || source === "ckp" ? source : null,
      cam = source === "cmp",
      vr = k && pickups[k] === "vr",
      down = k && !z.s[k];
    const start = 25,
      end = W - 12,
      hi = 12,
      lo = H - 25,
      mid = (hi + lo) * 0.5,
      span = lo - hi;
    const density = 2;
    if (el.width !== W * density || el.height !== H * density) {
      el.width = W * density;
      el.height = H * density;
    }
    g.setTransform(density, 0, 0, density, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = "round";
    g.lineJoin = "round";
    const line = (x, y, X, Y, c, w = 1) =>
      shape(
        g,
        [
          [x, y],
          [X, Y],
        ],
        null,
        c,
        w,
        false,
      );
    const tone = down ? red : hue || (cam ? violet : blue);
    // No square graticule. Only an electrical reference and short time or angle ticks.
    const axis = vr ? mid : lo;
    line(start, axis, end, axis, "#52708a", 1);
    if (vr) {
      label(g, "+1", start - 6, hi, 11, muted, "right");
      label(g, "0", start - 6, mid, 11, muted, "right");
      label(g, "−1", start - 6, lo, 11, muted, "right");
    } else {
      label(g, "H", start - 6, hi, 11, muted, "right");
      label(g, "L", start - 6, lo, 11, muted, "right");
    }
    const ticks = W < 300 ? 2 : 4;
    for (let j = 0; j <= ticks; j++) {
      const p = j / ticks,
        x = start + (end - start) * p;
      line(x, H - 19, x, H - 16, "#66829a", 1);
      label(
        g,
        period
          ? j === ticks
            ? "Now"
            : num((p - 1) * period, 1) + " ms"
          : p * 720 + "°",
        x,
        H - 7,
        11,
        muted,
        j === 0 ? "left" : j === ticks ? "right" : "center",
      );
    }
    const yOf = (v) => (vr ? mid - span * 0.5 * v : lo - span * v);
    const N = Math.max(1440, Math.ceil((end - start) * 2.5)),
      xstep = (end - start) / N;
    let prev = 0;
    g.beginPath();
    for (let j = 0; j <= N; j++) {
      let f = j / N,
        x = start + xstep * j,
        v;
      if (period) {
        let pos = Math.max(0, runTime - ((1 - f) * period) / 10);
        if (k) v = rotorSignal(k, signalAt(pos));
        else
          v =
            frames[Math.floor(pos)].r[
              source === "run" ? 7 : source === "valid" ? 5 : 3
            ];
      } else {
        const shaft = shaftSignals(
          ((720 * f + 0.00000001) * Math.PI) / 180,
          z.rpm,
          fault,
        );
        v = rotorSignal(k, shaft);
      }
      const y = yOf(v);
      if (j === 0) g.moveTo(x, y);
      else {
        if (!vr && prev !== v) g.lineTo(x, yOf(prev));
        g.lineTo(x, y);
      }
      prev = v;
    }
    g.lineWidth = 1.85;
    g.strokeStyle = tone;
    g.stroke();
    const x = period ? end : start + ((end - start) * z.s.angle) / 720,
      y = yOf(k ? rotorSignal(k, z.s) : prev);
    if (!period) line(x, hi - 5, x, lo + 5, gold, 1.35);
    disc(g, x, y, 6.8, gold + "38");
    disc(g, x, y, 3.8, gold, "#0a2036", 1.2);
  }
  let details = false,
    spanMS = 180,
    canPane = "decoder",
    field = 0;
  const nameFor = (k) => (k === "ckp" ? "Crank" : "Cam");
  const edgeTag = (k) =>
    pickups[k] === "vr"
      ? "↓ Zero crossing · 2 ms pulse"
      : "↑ Rising edge · digital buffer";
  function pressWord(i) {
    return (
      '<button data-field="' +
      i +
      '" aria-label="Inspect ' +
      payloadKeys[i].toLowerCase() +
      ' bytes"' +
      (tab === "can" ? ' aria-pressed="' + (i === field) + '"' : "") +
      "><span>" +
      payloadKeys[i] +
      '</span><strong id="word' +
      i +
      '" class="' +
      (i % 2 ? "cm" : "ck") +
      '"></strong><i id="read' +
      i +
      '"></i></button>'
    );
  }
  function timingStrip(k) {
    const ck = k === "ckp";
    return (
      '<div class="history" id="' +
      k +
      'Timing" ' +
      (details ? "" : "hidden") +
      ">" +
      [
        "Edge times",
        "Time per turn",
        ck ? "From index gap" : "From wide tooth",
        "Last edge angle",
      ]
        .map((s, j) => "<span>" + s + '<b id="' + k + "T" + j + '"></b></span>')
        .join("") +
      '<button data-ref="' +
      k +
      '">' +
      (ck ? "Next gap" : "Next wide tooth") +
      " ›</button></div>"
    );
  }
  function referenceEdge(k) {
    const list = capture[k],
      start = k === "ckp" ? capture.indexed : capture.phase;
    if (!Number.isFinite(start)) return;
    for (
      let i = upperTime(list, Math.max(runTime, start - 1e-6));
      i < list.length;
      i++
    )
      if (list[i].slot === 0) return list[i];
  }
  function timingReadings(k, u) {
    const a = u.last,
      b = u.prior,
      ck = k === "ckp";
    text(
      k + "T0",
      b && u.dt != null
        ? (b.t * 10).toFixed(2) + " → " + (a.t * 10).toFixed(2) + " ms"
        : "—",
    );
    text(k + "T1", u.rpm > 0 ? (60000 / u.rpm).toFixed(2) + " ms" : "—");
    text(
      k + "T2",
      !u.locked
        ? "Waiting"
        : "Tooth " +
            (a.slot + 1) +
            " of " +
            (ck ? 11 : toothCount) +
            (a.slot === 0 ? " · index" : ""),
    );
    text(k + "T3", !u.locked ? "—" : deg(wrap(a.angle, 360), 360));
    q('[data-ref="' + k + '"]').disabled = !reviewing || !referenceEdge(k);
  }
  function channelPanel(k) {
    const cam = k === "cmp",
      tag = k.toUpperCase();
    return (
      '<section class="chan ' +
      (cam ? "cam" : "") +
      '">' +
      '<div class="headWheel"><strong>' +
      tag +
      " · " +
      nameFor(k) +
      '</strong><canvas class="wheel" width="400" height="300" id="' +
      k +
      'Wheel" role="img" aria-label="' +
      nameFor(k) +
      ' trigger wheel"></canvas><div class="micro">' +
      (cam ? toothCount + " teeth · wide marker" : "12−1 · index gap") +
      "</div></div>" +
      '<div class="edgeBody"><div class="edgeTop">' +
      sensorPick(k, "edge") +
      '<span class="micro" id="' +
      k +
      'Method"></span></div>' +
      '<canvas class="edgePlot cursor-interaction" id="' +
      k +
      'Edge" data-plot="' +
      k +
      '" role="img" aria-label="' +
      tag +
      ' sensor input above the conditioned ECU signal"></canvas></div>' +
      '<div class="timing"><span class="micro" id="' +
      k +
      'Interval"></span><b id="' +
      k +
      'RPM"></b><span id="' +
      k +
      'Angle"></span>' +
      '<button id="next' +
      tag +
      '" data-next="' +
      k +
      '">Next ' +
      tag +
      " edge ›</button></div>" +
      timingStrip(k) +
      "</section>"
    );
  }
  function chipArt(rx) {
    const pins = Array.from({ length: 9 }, (_, j) =>
      [1, 41]
        .map(
          (y) =>
            '<rect x="' +
            (10 + j * 5.7) +
            '" y="' +
            y +
            '" width="3" height="6" rx="1" fill="#b5c7d3"/>',
        )
        .join(""),
    ).join("");
    const gpio = Array.from({ length: 10 }, (_, j) =>
      [6, 56]
        .map(
          (x) =>
            '<circle cx="' +
            (x + j * 0.25) +
            '" cy="' +
            (8 + j * 3.5) +
            '" r="1.1" fill="#efc575"/>',
        )
        .join(""),
    ).join("");
    const pcb =
      '<rect x="2" y="3" width="65" height="42" rx="4" fill="#174b53" stroke="#62b5b2"/>' +
      gpio +
      '<path fill="none" stroke="#63b4ae" d="M10 12H20L23 16H32M13 19V32H28M52 39V27L42 18M40 9H55"/><rect x="23" y="10" width="27" height="28" rx="2" fill="#a8bfce" stroke="#daeaf0"/><rect x="10" y="10" width="13" height="28" rx="2" fill="#244053"/><path d="M13 33V30H19V26H13V22H19V18H13V14H19" stroke="#e2c581" stroke-width="2" fill="none"/><rect x="59" y="17" width="10" height="14" rx="1" fill="#b1c0d0"/><path fill="#445e75" d="M28 15h17v3H28zM28 22h12v2H28zm0 5h15v2H28z"/>';
    const ecu =
      pins +
      '<rect x="4" y="7" width="62" height="34" rx="5" fill="#304860" stroke="#99b6ce"/><rect x="8" y="10" width="54" height="28" rx="3" fill="#162e45" stroke="#668aa9"/><path d="M12 30h7v-6h10V17h13v12h13v-6h3" fill="none" stroke="#66ddff" stroke-width="2.3"/><circle cx="12" cy="14" r="1.7" fill="#96b0c3"/>';
    return (
      '<div class="node ' +
      (rx ? "rx" : "") +
      '"><div><svg viewBox="0 0 70 48" aria-hidden="true">' +
      (rx ? pcb : ecu) +
      '<circle id="led' +
      (rx ? 1 : 0) +
      '" cx="' +
      (rx ? 53 : 58) +
      '" cy="' +
      (rx ? 13 : 14) +
      '" r="2.6" fill="#65e9bf"/></svg>' +
      (rx ? "ESP32" : "uaEFI") +
      "</div>" +
      '<svg class="bridge" aria-hidden="true" fill="none"><path d="M0 9H300 M0 17H300" stroke="#4e778d" stroke-width="1.5"/><circle id="pkt' +
      (rx ? 1 : 0) +
      '" cx="50%" cy="9" r="3" fill="#74def8"/><circle id="pktB' +
      (rx ? 1 : 0) +
      '" cx="50%" cy="17" r="3" fill="#dfaeff"/><svg x="100%" overflow="visible"><path d="M-10 5L-2 13L-10 21" stroke="#8bbbdc" stroke-width="1.7"/></svg></svg></div>'
    );
  }
  function wordsHTML() {
    return (
      '<div class="words">' + [0, 1, 2, 3].map(pressWord).join("") + "</div>"
    );
  }
  function busTitle() {
    return '<div class="busTitle"><div class="arrange"><strong id="phaseState"></strong><span class="micro" id="frameRate"></span></div><div class="arrange"><span class="micro" id="wireAge"></span><button data-next="frame" id="nextFrame">Next frame ›</button></div></div>';
  }
  function pathPanel() {
    return (
      '<div class="chain"><div class="toolbar chainTop">' +
      toothOptions() +
      btn(
        details ? "Hide timing" : "Timing details",
        "details",
        "timing",
        details,
      ) +
      '<div class="toolbar" role="group" aria-label="Trace duration"><span class="micro">Window</span>' +
      [90, 180, 360]
        .map((ms) => btn(ms + " ms", "span", ms, ms === spanMS))
        .join("") +
      "</div></div>" +
      channelPanel("ckp") +
      channelPanel("cmp") +
      '<div class="transport">' +
      busTitle() +
      '<div class="canRoute">' +
      chipArt(false) +
      wordsHTML() +
      chipArt(true) +
      "</div></div></div>"
    );
  }
  function modeTabs() {
    return (
      '<div class="frameMode" role="group" aria-label="CAN frame">' +
      btn("0x180 · Sensor data", "pane", "decoder", canPane === "decoder") +
      btn("0x100 · Start control", "pane", "original", canPane === "original") +
      "</div>"
    );
  }
  function detailPanel() {
    return (
      '<div class="sheet decode">' +
      busTitle() +
      "<div>" +
      cap("CAN payload · low byte first") +
      "</div>" +
      wordsHTML() +
      '<div class="grid2"><div>' +
      cap("uaEFI · selected field") +
      '<strong id="fieldName"></strong><div class="binary" id="fieldBits"></div><span class="micro" id="fieldPair"></span></div><div>' +
      cap("ESP32 · decoded value") +
      '<strong class="bigtext" id="fieldValue"></strong><span class="micro" id="decodeWord"></span><span class="micro" id="decodeScale"></span></div></div>' +
      '<div class="quick"><span id="whenSent" class="micro"></span>' +
      go("ECU signals", "condition") +
      "</div></div>"
    );
  }
  function plotEdges(k, z, d) {
    const el = $(k + "Edge"),
      g = pen(el),
      W = el.clientWidth,
      H = el.clientHeight;
    if (!W || !H) return;
    const density = 2;
    if (el.width !== W * density || el.height !== H * density) {
      el.width = W * density;
      el.height = H * density;
    }
    g.setTransform(density, 0, 0, density, 0, 0);
    g.clearRect(0, 0, W, H);
    const L = 47,
      R = W - 9,
      T = runTime - spanMS / 10,
      X = (t) => L + ((t - T) * (R - L) * 10) / spanMS;
    const rawMid = H * 0.275,
      amp = H * 0.202,
      h = H * 0.57,
      l = H * 0.79,
      isVR = pickups[k] === "vr",
      signal = z.s[k],
      hue = signal ? (k === "ckp" ? blue : violet) : red;
    const line = (x, y, u, v, c, w = 1) =>
      shape(
        g,
        [
          [x, y],
          [u, v],
        ],
        null,
        c,
        w,
        false,
      );
    const timeline = capture[k],
      last = d.last;
    if (last && d.dt != null) {
      const left = Math.max(L, X(d.prior.t)),
        right = Math.min(R, X(last.t));
      g.fillStyle = hue + "12";
      g.fillRect(left, h - 6, Math.max(0, right - left), l - h + 10);
    }
    const base = isVR ? rawMid : rawMid + amp;
    line(L, base, R, base, "#42637e");
    line(L, l, R, l, "#37536e");
    label(g, "Raw", 0, rawMid, 12, hue, "left", 600);
    label(g, "ECU", 0, (h + l) / 2, 12, signal ? mint : red, "left", 600);
    if (isVR) {
      label(g, "+", L - 7, rawMid - amp, 11, muted, "right");
      label(g, "0", L - 7, rawMid, 11, muted, "right");
      label(g, "−", L - 7, rawMid + amp, 11, muted, "right");
    } else {
      label(g, "H", L - 7, rawMid - amp, 11, muted, "right");
      label(g, "L", L - 7, rawMid + amp, 11, muted, "right");
    }
    label(g, "H", L - 7, h, 11, muted, "right");
    label(g, "L", L - 7, l, 11, muted, "right");
    g.lineJoin = "round";
    g.lineCap = "round";
    const rp = (v) => (isVR ? rawMid - amp * v : rawMid + amp - v * 2 * amp);
    const edges = timeline.slice(
      Math.max(0, upperTime(timeline, T) - 1),
      d.idx + 1,
    );
    function digital(up, down, tone) {
      let x = L;
      g.beginPath();
      g.moveTo(L, down);
      for (const e of edges) {
        const end = isVR ? e.t + pulseTicks : (e.end ?? Infinity);
        if (end < T) continue;
        const a = X(e.t),
          b = X(end);
        if (a >= L) {
          g.lineTo(a, down);
          g.lineTo(a, up);
        } else g.moveTo(L, up);
        g.lineTo(Math.min(R, b), up);
        if (b <= R) g.lineTo(b, down);
        x = b;
      }
      if (x < R) g.lineTo(R, down);
      g.strokeStyle = tone;
      g.lineWidth = 1.7;
      g.stroke();
    }
    if (isVR) {
      g.beginPath();
      const N = Math.max(440, Math.ceil((R - L) * 2.35));
      for (let j = 0; j <= N; j++) {
        const u = j / N,
          p = Math.max(0, T + (u * spanMS) / 10),
          v = rotorSignal(k, signalAt(p));
        if (j) g.lineTo(L + (R - L) * u, rp(v));
        else g.moveTo(L, rp(v));
      }
      g.lineWidth = 1.8;
      g.strokeStyle = hue;
      g.stroke();
    } else digital(rawMid - amp, rawMid + amp, hue);
    digital(h, l, signal ? mint : red);
    for (const e of edges) {
      const x = X(e.t);
      if (x < L) continue;
      const focus = last === e || d.prior === e;
      if (focus) {
        line(x, rawMid + 4, x, h - 3, "#f7c16e8f", 1);
        disc(g, x, rawMid, 2.7, gold);
        disc(g, x, h, 2.65, gold);
      } else if (R - L > 220 && spanMS <= 180) disc(g, x, rawMid, 1.65, hue);
    }
    const tickCount = W < 365 ? 2 : 4;
    for (let j = 0; j <= tickCount; j++) {
      const u = j / tickCount,
        x = L + u * (R - L);
      label(
        g,
        j === tickCount ? "Now" : num((u - 1) * spanMS, 1) + " ms",
        x,
        H - 7,
        11,
        muted,
        j === 0 ? "left" : j === tickCount ? "right" : "center",
      );
    }
    disc(g, R, rp(rotorSignal(k, z.s)), 3.5, hue, "#0c2136", 1);
    disc(g, R, d.high ? h : l, 3.5, signal ? mint : red, "#0c2136", 1);
  }
  function deg(v, period) {
    return (
      ((Math.round(v * 10) % Math.round(period * 10)) / 10).toFixed(1) + "°"
    );
  }
  function showPath(z) {
    ensureDecoder();
    const d = measurements(runTime);
    for (const k of ["ckp", "cmp"]) {
      const u = d[k],
        v = k === "ckp" ? d.crank : d.cam,
        disconnected = !z.s[k];
      wheel($(k + "Wheel"), z.s, k === "cmp");
      plotEdges(k, z, u);
      if (details) timingReadings(k, u);
      text(k + "Method", disconnected ? "Signal disconnected" : edgeTag(k));
      text(
        k + "Interval",
        disconnected
          ? "No input"
          : !d.moving
            ? "At rest"
            : u.dt == null
              ? "Timing edges…"
              : num(u.arc, 2) + "° in " + u.dt.toFixed(2) + " ms",
      );
      const speed = u.rpm === null ? "— rpm" : u.rpm.toFixed(1) + " rpm";
      text(k + "RPM", speed);
      $(k + "RPM").classList.toggle("compact", speed.length > 10);
      text(
        k + "Angle",
        disconnected
          ? "No reference"
          : v == null
            ? d.moving
              ? "Seeking reference"
              : "No position"
            : deg(v, 360) + " " + nameFor(k).toLowerCase(),
      );
      $("next" + k.toUpperCase()).disabled =
        !reviewing || !capture[k][u.idx + 1];
    }
    showPacket(d);
  }
  const wordValue = (j, v) =>
    v == null ? "Unavailable" : j < 2 ? v + " rpm" : v.toFixed(1) + "°";
  function showPacket(d) {
    const p = messageAt(runTime),
      msg = p.sent ?? { t: 0, id: 0x180, bytes: Array(8).fill(255) },
      data = msg.bytes;
    const on = p.valid && !p.dropped,
      stamp = (msg.t / 100).toFixed(3) + " s",
      age = Math.floor(p.age + 1e-7);
    const state =
      d.cycle != null
        ? "Cycle locked · " + deg(d.cycle, 720) + " / 720°"
        : !d.moving
          ? "Stationary"
          : fault === "cmp"
            ? "Crank only · no phase"
            : fault === "ckp"
              ? "No crank reference"
              : "Seeking cycle reference";
    note("phaseState", state, d.cycle != null ? "yes" : d.moving ? "warn" : "");
    text(
      "frameRate",
      (p.dropped ? "Last CAN " : "CAN ") +
        "0x" +
        msg.id.toString(16).toUpperCase() +
        " · 8 bytes · 20 ms",
    );
    note(
      "wireAge",
      !p.sent
        ? "No frame"
        : msg.id !== 0x180
          ? "ID rejected"
          : p.dropped
            ? (p.valid ? "Held · " : "Stale · ") + age + " ms"
            : "Received · " + age + " ms ago",
      on ? "micro" : p.valid ? "warn" : "no",
    );
    $("nextFrame").disabled =
      (Math.floor((runTime + 1e-8) / wirePeriod) + 1) * wirePeriod >=
        frames.length || !reviewing;
    for (let j = 0; j < 4; j++) {
      const k = "word" + j,
        val = p.valid ? p.received.values[j] : null;
      text(k, hex8(data[j * 2]) + " " + hex8(data[j * 2 + 1]));
      text(
        "read" + j,
        !p.valid ? "Invalid" : val == null ? "—" : wordValue(j, val),
      );
      $(k).parentElement.classList.toggle("off", !p.valid);
      $(k).parentElement.setAttribute(
        "aria-label",
        payloadKeys[j] +
          ", " +
          $(k).textContent +
          ", " +
          $("read" + j).textContent +
          ". Inspect field",
      );
    }
    if (tab === "condition") {
      const u = wrap(runTime, wirePeriod) / wirePeriod;
      for (const j of [0, 1]) {
        $("led" + j).setAttribute("fill", on ? mint : red);
        for (const side of ["", "B"]) {
          const packet = $("pkt" + side + j);
          packet.setAttribute("cx", 6 + 86 * u + "%");
          packet.setAttribute("opacity", on ? "1" : "0");
        }
      }
    } else {
      const lo = data[field * 2],
        hi = data[field * 2 + 1],
        raw = lo + hi * 256,
        binary = (b) => b.toString(2).padStart(8, "0");
      text(
        "fieldName",
        payloadKeys[field] +
          " · bytes " +
          field * 2 +
          " and " +
          (field * 2 + 1),
      );
      text("fieldBits", binary(lo) + " " + binary(hi));
      text("fieldPair", "Low " + lo + " · high " + hi + " · little-endian");
      note(
        "fieldValue",
        p.valid ? wordValue(field, p.received.values[field]) : "Invalid",
        "bigtext " + (!p.valid ? "no" : field % 2 ? "cm" : "ck"),
      );
      text(
        "decodeWord",
        raw === 65535
          ? "FF FF · field unavailable"
          : "High byte " + hi + " × 256 + " + lo + " → " + raw + " counts",
      );
      text("decodeScale", field < 2 ? "1 rpm per count" : "0.1° per count");
      text(
        "whenSent",
        !p.sent
          ? "No transmission"
          : (p.dropped ? "Last transmission · " : "Transmission · ") +
              stamp +
              " · " +
              (p.valid
                ? "ESP32 accepted"
                : p.dropped
                  ? "Expired at ESP32"
                  : "ESP32 rejected"),
      );
    }
  }
  function inspectEdge(ev) {
    const k = ev.target.dataset.plot;
    if (!k) return;
    const r = ev.target.getBoundingClientRect(),
      u = Math.min(1, Math.max(0, (ev.clientX - r.left - 47) / (r.width - 56)));
    const t = runTime + ((u - 1) * spanMS) / 10;
    const list = capture[k],
      n = upperTime(list, t);
    const closest = [list[n - 1], list[n]]
      .filter((e) => e && e.t <= runTime + 1e-8)
      .sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    seek(closest && Math.abs(closest.t - t) < spanMS * 0.003 ? closest.t : t);
  }
  function nextCapture(target) {
    ensureDecoder();
    const at =
      target === "frame"
        ? (Math.floor((runTime + 1e-8) / wirePeriod) + 1) * wirePeriod
        : capture[target][upperTime(capture[target], runTime)]?.t;
    if (at !== undefined) seek(at);
  }
  const partList = {
    ECU: [
      "uaEFI · 121-pin ECU",
      "CKP and CMP → engine management",
      "Uses crank position and cam phase to identify engine motion. Frame 0x100 carries start speed. The teaching frame 0x180 adds speeds and shaft angles.",
    ],
    ESP: [
      "ESP32-WROOM-32",
      "Inputs → start supervisor",
      "Checks identity, permission and speed before commanding the starter and run relays.",
    ],
    CKP: [
      "Crankshaft sensor",
      "Trigger wheel → ECU",
      "A missing tooth gives a reference once per turn. The inductive signal changes polarity as each tooth passes. Hall mode reports a logic level.",
    ],
    CMP: [
      "Camshaft sensor",
      "Cam target → ECU",
      "The wide tooth marks one cam revolution. Its longer Hall pulse or broader inductive waveform distinguishes the two crankshaft turns.",
    ],
    CAN: [
      "SN65HVD230",
      "CAN bus ↔ ESP32",
      "Converts between differential bus levels and controller logic. The controller decodes the payload bytes.",
    ],
    Pad: [
      "R503 fingerprint reader",
      "Identity and contact → ESP32",
      "Practice identity models a match. A short release grants voice permission and a long hold requests a direct start.",
    ],
    Voice: [
      "DFRobot voice module",
      "Recognised phrase → ESP32",
      "A final matching phrase can request a start during a valid permission window. This replay uses a scripted event.",
    ],
    K1: [
      "Starter relay",
      "Driver → solenoid S terminal",
      "Closing the contact operates the solenoid. Its high-current path feeds the starter motor.",
    ],
    K2: [
      "Run relay",
      "Driver → run supply",
      "Remains energised after K1 opens so the model can sustain running.",
    ],
    Motor: [
      "Starter motor",
      "Battery → crankshaft",
      "Electrical energy produces shaft torque while the starter is engaged.",
    ],
    Supply: [
      "Battery and fuse",
      "12.6 V source → protected feed",
      "The fuse interrupts excessive current. Cable resistance reduces the available voltage under load.",
    ],
    IoT: [
      "IoT monitor",
      "Controller → remote record",
      "Reports the model state. The local controller has a separate speed feedback path.",
    ],
  };
  const btn = (s, k, v, active) =>
    "<button data-" +
    k +
    '="' +
    v +
    '" aria-pressed="' +
    (active ? "true" : "false") +
    '">' +
    s +
    "</button>";
  const split = (l, r) =>
    '<div class="split"><div>' +
    l +
    '</div><div class="side">' +
    r +
    "</div></div>";
  const sheet = (x) => '<div class="sheet">' + x + "</div>";
  const cap = (s) => '<div class="sub">' + s + "</div>";
  const go = (label, target) =>
    '<button data-view="' + target + '">' + label + " ↗</button>";

  const unitTitle = (s) => "<h3>" + s + "</h3>";
  let ch1 = "ckp",
    ch2 = "cmp",
    scaleForWheels = 180;
  function sensorPick(k, where = "wheel") {
    if (!["ckp", "cmp"].includes(k)) return "";
    const id = where + "-" + k;
    return (
      '<div class="pickups" role="group" aria-label="' +
      (k === "ckp" ? "Crankshaft" : "Camshaft") +
      ' pickup" data-channel="' +
      k +
      '">' +
      [
        ["vr", "Inductive (VR)"],
        ["hall", "Hall"],
      ]
        .map(
          ([v, label]) =>
            '<button type="button" data-sensor="' +
            k +
            '" data-type="' +
            v +
            '" id="' +
            id +
            "-" +
            v +
            '" aria-pressed="' +
            (pickups[k] === v) +
            '">' +
            label +
            "</button>",
        )
        .join("") +
      "</div>"
    );
  }
  function wheelRow(k) {
    const title = k === "ckp" ? "CKP · Crankshaft" : "CMP · Camshaft";
    return (
      '<div class="senseRow ' +
      (zoom === "both" ? "" : "single") +
      '"><canvas width="400" height="300" class="wheel" id="' +
      k +
      'Wheel" role="img" aria-label="' +
      title +
      ' wheel"></canvas><div class="pulseBox"><div class="sensorHead"><b class="' +
      (k === "ckp" ? "ck" : "cm") +
      '">' +
      title +
      "</b>" +
      sensorPick(k) +
      '</div><canvas class="plot" id="' +
      k +
      'Line" role="img" aria-label="' +
      title +
      ' waveform"></canvas><div class="senseFoot"><span id="' +
      k +
      'Reading"></span><span id="' +
      (k === "ckp" ? "crankCount" : "pulseCount") +
      '"></span></div></div></div>'
    );
  }
  function scopeRow(id, k) {
    const letter = id === 1 ? "A" : "B";
    return (
      '<div><div class="scopeChannel"><b class="' +
      (letter === "A" ? "ck" : "cm") +
      '">' +
      letter +
      "</b>" +
      probe("probe" + id, k) +
      sensorPick(k, "scope" + id) +
      '<span id="ch' +
      letter +
      '" class="micro"></span></div><canvas class="scopeTrace" role="img" id="trace' +
      letter +
      '" aria-label="Channel ' +
      letter +
      ' history"></canvas></div>'
    );
  }
  function hzAt(k, s) {
    if (!s[k]) return "Disconnected";
    const n = k === "cmp" ? toothCount : 11,
      r = k === "cmp" ? s.camRpm : s.crankRpm;
    return n + " teeth · " + ((n * r) / 60).toFixed(1) + " Hz";
  }
  function toothOptions() {
    return (
      '<div class="toolbar" role="group" aria-label="Cam tooth count"><span class="micro">Cam teeth</span>' +
      toothCounts
        .map((n) => btn(String(n), "teeth", n, n === toothCount))
        .join("") +
      "</div>"
    );
  }
  const probe = (id, a) =>
    '<select aria-label="Scope channel ' +
    id +
    '" id="' +
    id +
    '">' +
    Object.entries({
      ckp: "CKP",
      cmp: "CMP",
      starter: "K1 command",
      run: "K2 command",
      valid: "CAN valid",
    })
      .map(
        ([k, v]) =>
          '<option value="' +
          k +
          '" ' +
          (a === k ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("") +
    "</select>";
  function mount() {
    root.dataset.screen = tab;
    text("title", pageNames[tab]);
    root.querySelectorAll(".tabs button").forEach((b) => {
      const active = tab === b.dataset.view;
      b.classList.toggle("sel", active);
      b.setAttribute("aria-pressed", String(active));
    });
    const advanced = ["scope", "components", "fault"].includes(tab);
    if(advanced)$("more").value=tab;else $("more").selectedIndex=-1;
    $("more").classList.toggle("sel", advanced);
    $("powertrain").hidden = tab !== "engine";
    $("network").hidden = tab !== "circuit";
    $("ckContent").hidden = tab === "engine" || tab === "circuit";
    let body = "";
    $("engSide").replaceChildren();
    if (tab === "condition") body = pathPanel();
    if (tab === "engine")
      $("engSide").innerHTML =
        cap("Starting system") +
        rowVal("K1 · starter", "k1") +
        rowVal("K2 · run", "k2") +
        rowVal("0x100 · speed", "bus") +
        rowVal("Combustion", "burn") +
        rowVal("Cycle angle", "liveCycle") +
        go("ECU signals", "condition") +
        go("Trigger wheels", "wheels");
    $("inspectDrive").hidden = tab !== "engine";
    if (tab === "wheels") {
      body =
        '<div class="board"><div class="toolbar sensorTop">' +
        [
          ["both", "Both wheels"],
          ["ckp", "Crank close-up"],
          ["cmp", "Cam close-up"],
        ]
          .map(([k, v]) => btn(v, "zoom", k, zoom === k))
          .join("") +
        '<span class="stretch"></span>' +
        (zoom === "ckp" ? "" : toothOptions()) +
        "</div>" +
        ["ckp", "cmp"]
          .filter((k) => zoom === "both" || zoom === k)
          .map(wheelRow)
          .join("") +
        '<div class="toolbar axisBar"><div class="pickups" role="group" aria-label="Horizontal axis">' +
        btn("Time · 180 ms", "sweep", "time", sweepView === "time") +
        btn("Angle · 720°", "sweep", "angle", sweepView === "angle") +
        '</div><span class="micro"><span class="warn">●</span> Current sample</span>' +
        go("ECU signals", "condition") +
        go("Oscilloscope", "scope") +
        "</div></div>";
    }
    if (tab === "can")
      body =
        modeTabs() +
        (canPane === "decoder"
          ? detailPanel()
          : sheet(
              '<div class="convert"><div class="school">' +
                cap("CKP · regular pitch") +
                '<b id="tooth" class="ck"></b></div><div class="school">' +
                cap("CMP · cycle phase") +
                '<b id="cycle" class="cm"></b></div><div class="school">' +
                cap("ECU → CAN → ESP32") +
                '<b id="publish"></b></div></div><div class="grid2"><div class="side">' +
                cap("01 · ECU speed bytes in hex") +
                '<div id="messageID" class="bigtext"></div><div class="chips" id="octets"></div><p>Low byte first. The first pair carries the raw speed count.</p></div><div class="side">' +
                cap("02 · ESP32 decoder") +
                '<div class="binary" id="bits"></div><div class="micro">High byte first in this binary reading</div><div class="bigtext ck" id="math"></div></div></div><div class="grid2"><div class="side">' +
                rowVal("Last valid frame age", "age") +
                rowVal("Bus status", "canOK") +
                '</div><div class="side">' +
                cap("03 · In plain language") +
                '<p id="meaning"></p></div></div>',
            ));
    if (tab === "scope")
      body =
        '<div class="sheet traces"><div class="toolbar">' +
        toothOptions() +
        '<span class="stretch"></span>' +
        [70, 140, 350]
          .map((ms) => btn(ms + " ms", "scale", ms, ms === scale))
          .join("") +
        "</div>" +
        scopeRow(1, ch1) +
        scopeRow(2, ch2) +
        '<div class="path micro"><span class="warn">● Current sample</span>' +
        go("ECU signals", "condition") +
        go("Trigger wheels", "wheels") +
        "</div></div>";

    if (tab === "components")
      body = split(
        '<div class="parts">' +
          Object.entries(partList)
            .map(([k, v]) =>
              btn(
                k === "ESP" ? "ESP32" : k === "ECU" ? "uaEFI" : k,
                "comp",
                k,
                component === k,
              ),
            )
            .join("") +
          "</div>",
        cap("Component function") +
          unitTitle(partList[component][0]) +
          '<b class="ck">' +
          partList[component][1] +
          "</b><p>" +
          partList[component][2] +
          "</p>" +
          rowVal("This sample", "partStatus") +
          go("View circuit", "circuit"),
      );
    if (tab === "fault")
      body = sheet(
        '<div class="grid2"><div class="side">' +
          cap("Observed evidence") +
          "<div>" +
          rowVal("Crank signal", "fk") +
          rowVal("Cam signal", "fm") +
          rowVal("CAN speed", "bus") +
          rowVal("Combustion", "burn") +
          '</div></div><div class="side">' +
          cap("Trace the fault") +
          unitTitle("Where does the signal stop?") +
          '<p id="faultCue"></p><select id="prediction" aria-label="Select diagnosis"><option value="">Select a diagnosis</option><option value="normal">Healthy start</option><option value="cmp">CMP disconnected</option><option value="ckp">CKP disconnected</option><option value="ign">No ignition</option><option value="can">CAN interrupted</option><option value="bad">Wrong frame ID</option><option value="mic">Phrase mismatch</option></select><div class="quick"><button id="reveal">Check</button><button id="mystery">New mystery</button></div><p id="diagnosis" aria-live="polite"></p></div></div><div class="toolbar">' +
          go("View signals", "wheels") +
          go("View CAN", "can") +
          "</div>",
      );
    $("ckContent").innerHTML = body;
    if ($("prediction")) $("prediction").value = guess;
    $("ckContent")
      .querySelectorAll("button,select")
      .forEach((n) => n.classList.add("cursor-interaction"));
    const decoderCaption =
      "Teaching frame 0x180 · Gold dots mark timed edges. Speeds are interval averages. Select a byte pair to see the ESP32 reading.";
    const captions = {
      condition: decoderCaption,
      wheels:
        "Inductive amplitude uses a relative scale. Hall shows High and Low. The 12−1 crank and cam profiles are illustrative.",
      scope:
        "Inductive amplitude is relative. Hall and controller outputs show High and Low. Time runs up to the current sample.",
      can:
        canPane === "decoder"
          ? "Teaching frame 0x180 · 720° crank cycle, 360° cam rotation. Frame 0x100 supplies speed to the start controller."
          : "Illustrative pitch time = 5,000 ÷ rpm at steady speed. Use the selected control calibration to scale the count.",
    };

    $("fault").hidden = tab !== "fault";
    text(
      "note",
      captions[tab] || "Simulated teaching system · no physical actuators",
    );
  }
  let reviewing = false,
    override = false,
    liveSettings = null;
  function profile() {
    return { teeth: toothCount, pickups: { ...pickups } };
  }
  function restoreProfile(recorded) {
    if (!recorded) return;
    if (
      recorded.teeth === toothCount &&
      ["ckp", "cmp"].every((k) => recorded.pickups[k] === pickups[k])
    )
      return;
    Object.assign(pickups, recorded.pickups);
    setCamTeeth(recorded.teeth);
    mount();
  }
  function update() {
    if (!frames.length) return;
    ensureDecoder();
    const z = sample(runTime),
      r = z.r,
      S = z.s;
    const valid = !!r[5],
      active = r[1];
    fault = z.exercise || "normal";
    $("fault").value = !reviewing && mystery ? "mystery" : fault;
    const reason = {
      ckp: "Crank input is missing. Firing stops and speed reports expire.",
      cmp: "The missing cam reference inhibits firing while crank speed remains valid.",
      can: "Both sensors can be present while the bus stops delivering speed.",
      ign: "Shaft sensors and CAN work, but ignition is unavailable.",
      bad: "A different CAN identifier prevents the controller accepting speed.",
      mic: "The wrong final phrase never requests a start.",
      normal: "No fault applied. K1 opens after the speed is qualified.",
    }[fault];
    const state = z.stopStatus?.message ?? [
      "Locked",
      (reviewing?z.permitted:window.YanksonPractical.readiness().permissionSecondsRemaining>0) ? "Authorised" : "Permission closed",
      "Cranking",
      "Running",
      "Fault",
    ][active];

    text("speed", num(z.rpm));
    text("camSpeed", num(z.rpm / 2));
    text(
      "clock",
      (runTime / 100).toFixed(Number.isInteger(runTime) ? 3 : 5) + " s",
    );
    note(
      "status",
      (reviewing ? "Replay · " : !window.YanksonLab.playing && active===1?"Paused · historical · ":"") +
        state +
        (active===3 && z.extra.remainingTicks!=null ? " · "+formatDuration(Math.ceil(z.extra.remainingTicks/100))+" left":""),
      active === 4 ? "no" : active === 3 ? "yes" : "warn",
    );
    text(
      "explain",
      (override ? "Display settings changed · " : "") + hooks.status(),
    );
    $("fault").disabled = reviewing || hooks.busy();
    if ($("mystery")) $("mystery").disabled = $("fault").disabled;
    const k1 = r[3] ? "Closed" : "Open",
      k2 = r[7] ? "Closed" : "Open",
      bus = valid ? r[4] + " rpm" : "Invalid";
    const sensor = (b) =>
      !b ? "Disconnected" : S.turning ? "Pulsing" : "At rest";
    function gates() {
      note("k1", k1, r[3] ? "yes" : "");
      note("k2", k2, r[7] ? "yes" : "");
      note("bus", bus, valid ? "ck" : "no");
      note("burn", r[21] ? "Active" : "Off", r[21] ? "yes" : "");
    }
    if (tab === "engine") {
      if (!hooks.reduced() || !playing) drive.update(z.rad, z.rpm);
      dial(z);
      gates();
      ensureDecoder();
      let a = measurements(runTime).cycle;
      text("liveCycle", a == null ? "—" : deg(a, 720));
    }
    if (tab === "condition") showPath(z);
    if (tab === "circuit") {
      diagram(z);
      root.style.setProperty("--dash", -runTime * 0.65);
      $("compactNet").innerHTML = [
        ["Battery → K1 → starter", k1],
        ["Battery → K2 → ECU", k2],
        ["Crank → ECU", sensor(S.ckp)],
        ["Cam → ECU", sensor(S.cmp)],
        ["ECU → CAN → ESP32", bus],
        ["ESP32 → relays", state],
      ]
        .map(
          ([k, v]) =>
            '<div class="pair"><span>' + k + "</span><b>" + v + "</b></div>",
        )
        .join("");
    }
    if (tab === "wheels") {
      text("pulseCount", hzAt("cmp", S));
      text("crankCount", hzAt("ckp", S));
    }
    if (tab === "wheels") {
      for (const k of ["ckp", "cmp"])
        if ($(k + "Wheel")) {
          const cam = k === "cmp";
          wheel($(k + "Wheel"), S, cam);
          trace($(k + "Line"), z, k, sweepView === "time" ? scaleForWheels : 0);
          text(
            k + "Reading",
            num(cam ? S.camAngle : S.angle % 360) +
              "° " +
              (cam ? "cam" : "crank") +
              " · " +
              instantText(k, S),
          );
        }
    }
    if (tab === "can" && canPane === "decoder") {
      ensureDecoder();
      showPacket(measurements(runTime));
    }
    if (tab === "can" && canPane === "original") {
      text(
        "tooth",
        !S.ckp
          ? "No sensor input"
          : S.turning
            ? num(5000 / z.rpm, 2) + " ms per 30°"
            : "Stationary",
      );
      text(
        "cycle",
        !S.cmp
          ? "No cam input"
          : S.turning && S.ckp
            ? S.tooth < 0
              ? "Between teeth"
              : S.tooth === 0
                ? "Wide reference tooth"
                : "Tooth " + (S.tooth + 1)
            : "No phase reference",
      );
      text(
        "publish",
        z.lost
          ? "Speed reports interrupted"
          : z.bad
            ? "Identifier mismatch"
            : "Control rate · " + z.period + " ms",
      );
      const rx = z.extra.can.received,
        raw = rx?.rawRPM ?? 0,
        lo = raw % 256,
        hi = raw >> 8,
        h = (b) => b.toString(16).toUpperCase().padStart(2, "0"),
        bits = (b) => b.toString(2).padStart(8, "0");
      text(
        "messageID",
        rx
          ? (z.lost ? "Last frame · " : "") +
              "ID 0x" +
              rx.identifier.toString(16) +
              " · DLC " +
              rx.dlc +
              (rx.accepted ? "" : " · rejected")
          : "No received frame",
      );
      const bytes = rx ? rx.payload.map(h) : [];
      if ($("octets").dataset.v !== bytes.join()) {
        $("octets").dataset.v = bytes.join();
        $("octets").innerHTML = bytes
          .map(
            (s, j) =>
              '<span class="chip ' +
              (j < 2 ? "word" : "") +
              '">' +
              s +
              "</span>",
          )
          .join("");
      }
      text("bits", rx ? bits(hi) + " " + bits(lo) : "—");
      text(
        "math",
        !rx
          ? "Unavailable"
          : hi +
              " × 256 + " +
              lo +
              " = " +
              raw +
              " → " +
              rx.decodedRPM +
              " rpm",
      );
      text(
        "age",
        r[18] >= 1000 ? "No valid frame" : Math.round(r[18] * 1000) + " ms",
      );
      note(
        "canOK",
        !valid ? "Invalid" : z.lost ? "Last frame still fresh" : "Valid",
        valid ? "yes" : "no",
      );
      text(
        "meaning",
        !valid
          ? "The controller cannot use this reading. " +
              (z.bad ? "It expects ID 0x100." : "The last speed is stale.")
          : "The ECU reports " +
              r[4] +
              " rpm. " +
              (r[4] === 0
                ? "No rotation was reported."
                : active === 3
                  ? "The starter has released."
                  : r[4] >= 600
                    ? "The controller checks how long it stays at or above 600 rpm."
                    : "Speed is below the 600 rpm release threshold."),
      );
    }

    if (tab === "scope") {
      for (const [id, k] of [
        ["chA", ch1],
        ["chB", ch2],
      ])
        text(
          id,
          k === "ckp" || k === "cmp"
            ? instantText(k, S) + " · " + hzAt(k, S)
            : r[k === "valid" ? 5 : k === "run" ? 7 : 3]
              ? "HIGH"
              : "LOW",
        );
      trace($("traceA"), z, ch1, scale, blue);
      trace($("traceB"), z, ch2, scale, violet);
    }
    if (tab === "components")
      text(
        "partStatus",
        {
          ECU: r[21] ? "Firing" : r[7] ? "Run supply on" : "Standby",
          ESP: state,
          CKP: sensor(S.ckp),
          CMP: sensor(S.cmp),
          CAN: bus,
          Pad: z.pressed ? "Contact" : "Released",
          Voice: r[14]
            ? "Accepted"
            : r[15]
              ? "Rejected"
              : r[2]
                ? "Permitted"
                : "Standby",
          K1: k1,
          K2: k2,
          Motor: r[3] ? "Engaged" : "Off",
          Supply: z.c.fuse ? z.c.v.toFixed(1) + " V" : "Open",
          IoT: r[22] ? "Connected" : "Offline",
        }[component],
      );
    if (tab === "fault") {
      gates();
      text("fk", sensor(S.ckp));
      text("fm", sensor(S.cmp));
      text(
        "faultCue",
        fault === "normal"
          ? "Pause the model and select a fault above to begin a fresh trial."
          : "Compare the shaft signals, received speed and firing state during cranking.",
      );
      text(
        "diagnosis",
        answerShown
          ? !guess
            ? "Choose a diagnosis first."
            : guess === fault
              ? "Correct. " + reason
              : "Try again. Check the two sensor paths and the age of the last valid frame."
          : "",
      );
    }
  }

  function applyFault(value) {
    if (reviewing || hooks.busy()) return;
    mystery = value === "mystery";
    const options = ["cmp", "can", "ckp", "ign", "bad"].filter(
      (k) => k !== fault,
    );
    fault = mystery
      ? options[Math.floor(Math.random() * options.length)]
      : value;
    guess = "";
    answerShown = false;
    $("fault").value = value;
    hooks.fresh(fault);
    mount();
    update();
  }
  function seek(t) {
    if (!reviewing) return;
    hooks.seek(t);
  }
  $("zoomNet").onclick = (e) => {
    const active = e.target.getAttribute("aria-pressed") !== "true";
    $("wires").style.width = active ? "1400px" : "100%";
    e.target.setAttribute("aria-pressed", String(active));
  };
  $("drive").querySelector("img").onerror = () =>
    text("note", "Engine image unavailable. Reload or select Circuit.");
  root.addEventListener("keydown", (e) => {
    if (e.target.matches(".unit") && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  root.addEventListener("click", (ev) => {
    if (ev.target.getRootNode() !== shadow) return;
    const b = ev.target.closest("button");
    if (!b) {
      if (ev.target.dataset.plot) {
        inspectEdge(ev);
        return;
      }
      const item = ev.target.closest("[data-key]");
      if (!item) return;
      component =
        {
          battery: "Supply",
          fuse: "Supply",
          K1: "K1",
          K2: "K2",
          sol: "K1",
          finger: "Pad",
          voice: "Voice",
          esp: "ESP",
          can: "CAN",
          ecu: "ECU",
          engine: "CKP",
          monitor: "IoT",
          starter: "Motor",
        }[item.dataset.key] || "ECU";
      tab = "components";
      mount();
      update();
      return;
    }
    const d = b.dataset;
    if (d.view) {
      tab = d.view;
      if (tab === "wheels") zoom = "both";
      mount();
    }
    if (d.details) {
      details = !details;
      b.setAttribute("aria-pressed", String(details));
      b.textContent = details ? "Hide timing" : "Timing details";
      for (const k of ["ckp", "cmp"]) $(k + "Timing").hidden = !details;
    }
    if (d.ref) {
      const next = referenceEdge(d.ref);
      if (next) seek(next.t);
    }
    if (d.span) {
      spanMS = +d.span;
      root
        .querySelectorAll("button[data-span]")
        .forEach((el) =>
          el.setAttribute("aria-pressed", String(+el.dataset.span === spanMS)),
        );
    }
    if (d.next) nextCapture(d.next);
    if (d.pane) {
      canPane = d.pane;
      mount();
      q('[data-pane="' + canPane + '"]').focus({ preventScroll: true });
    }
    if (d.field !== undefined) {
      const leaving = tab !== "can";
      field = +d.field;
      tab = "can";
      canPane = "decoder";
      if (leaving) {
        if (reviewing) hooks.pause();
        mount();
        q('[data-field="' + field + '"]').focus({ preventScroll: true });
      } else
        root
          .querySelectorAll("[data-field]")
          .forEach((el) =>
            el.setAttribute(
              "aria-pressed",
              String(+el.dataset.field === field),
            ),
          );
    }
    if (reviewing && (d.sensor || d.teeth)) override = true;
    if (d.sensor) {
      pickups[d.sensor] = d.type;
      root
        .querySelectorAll("button[data-sensor]")
        .forEach((el) =>
          el.setAttribute(
            "aria-pressed",
            String(pickups[el.dataset.sensor] === el.dataset.type),
          ),
        );
    }
    if (d.sweep) {
      sweepView = d.sweep;
      root
        .querySelectorAll("[data-sweep]")
        .forEach((el) =>
          el.setAttribute(
            "aria-pressed",
            String(sweepView === el.dataset.sweep),
          ),
        );
    }
    if (d.teeth) {
      setCamTeeth(+d.teeth);
      mount();
      q('[data-teeth="' + toothCount + '"]').focus({ preventScroll: true });
    }
    if (d.zoom) {
      zoom = d.zoom;
      mount();
      q("[data-zoom=" + zoom + "]").focus({ preventScroll: true });
    }
    if (d.comp) {
      component = d.comp;
      mount();
      q("[data-comp=" + component + "]").focus({ preventScroll: true });
    }
    if (d.scale) {
      scale = +d.scale;
      mount();
      q('[data-scale="' + scale + '"]').focus({ preventScroll: true });
    }

    if (b.id === "inspectDrive")
      b.setAttribute(
        "aria-pressed",
        String($("motor").classList.toggle("inspect")),
      );
    if (b.id === "reveal") answerShown = true;
    if (b.id === "mystery") applyFault("mystery");
    update();
  });
  root.addEventListener("change", (e) => {
    if (e.target.getRootNode() !== shadow) return;
    const id = e.target.id;
    if (id === "fault") applyFault(e.target.value);
    if (id === "more") {
      if ($("more").selectedIndex<0)return;
      tab = $("more").value;
      mount();
    }
    if (id === "prediction") {
      guess = $("prediction").value;
      answerShown = false;
    }
    if (id === "probe1") ch1 = $("probe1").value;
    if (id === "probe2") ch2 = $("probe2").value;
    if (id === "probe1" || id === "probe2") {
      mount();
      $(id).focus({ preventScroll: true });
    }

    update();
  });
  function select(name) {
    tab = Object.hasOwn(pageNames, name) ? name : "engine";
    mount();
    update();
  }
  mount();
  const observer = new ResizeObserver(() => update());
  observer.observe(root);
  observer.observe(q(".area"));
  window.addEventListener("pagehide", (ev) => {
    if (!ev.persisted) observer.disconnect();
  });
  return {
    select,
    render(rows, t, replay, moving) {
      // A display override in review must not alter the acquisition settings.
      if (replay && !reviewing) liveSettings = profile();
      if (!replay && reviewing) restoreProfile(liveSettings);
      if (frames !== rows || reviewing !== replay) override = false;
      frames = rows;
      runTime = t;
      reviewing = replay;
      playing = moving;
      if (replay && !override)
        restoreProfile(rows[Math.floor(t)].extra.signals);
      update();
    },
    clearFault(value = "normal") {
      mystery = false;
      guess = "";
      answerShown = false;
      $("fault").value = value;
    },
  };
}

function formatDuration(s){return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')}
