// Follow-Up 02. One analyser per workspace. All times are fractional 10 ms ticks.
// No control output or synthetic operating inputs originate in this decoder.
export function createSignals() {
  let frames = [];
  const wrap = (a, n) => ((a % n) + n) % n;
  // Idealised digital trigger profiles. One long tooth marks the cam revolution.
  const toothCounts = [3, 4, 6, 8];
  let toothCount = 4,
    camTeeth = [];
  function setCamTeeth(n) {
    toothCount = toothCounts.includes(n) ? n : 4;
    const pitch = 360 / toothCount;
    camTeeth = Array.from({ length: toothCount }, (_, j) => {
      const start = (j + 1 / 6) * pitch;
      return { start, end: start + pitch * (j === 0 ? 0.6 : 0.3) };
    });
  }
  setCamTeeth(4);
  function shaftSignals(rad, rpm, mode = "normal") {
    if (!Number.isFinite(rad) || !Number.isFinite(rpm) || rpm < 0)
      throw Error("Bad shaft sample");
    const angle = ((((rad * 180) / Math.PI) % 720) + 720) % 720,
      camAngle = angle / 2;
    const turning = rpm > 0.0001,
      ckp = mode !== "ckp",
      cmp = mode !== "cmp";
    const slot = Math.floor(angle / 30) % 12;
    const tooth = camTeeth.findIndex(
      ({ start, end }) => camAngle >= start && camAngle < end,
    );
    return {
      angle,
      camAngle,
      crankRpm: rpm,
      camRpm: rpm / 2,
      turning,
      ckp,
      cmp,
      tooth,
      crankHigh: +(turning && ckp && slot !== 11 && angle % 30 < 15),
      camHigh: +(turning && cmp && tooth >= 0),
      phaseAvailable: turning && ckp && cmp,
    };
  }

  const pickups = { ckp: "vr", cmp: "vr" };

  const pickupName = (k) => (pickups[k] === "vr" ? "Inductive" : "Hall");
  function rotorSignal(k, s) {
    const cam = k === "cmp";
    if (!s[k]) return 0;
    if (pickups[k] === "hall") return cam ? s.camHigh : s.crankHigh;
    if (!s.turning) return 0;
    // A positive lobe on approach, a zero at centre and a negative lobe on departure.
    // For an equal tooth and gap this is one sine cycle. The missing sector has no tooth.
    const a = cam ? s.camAngle : s.angle % 360;
    const peak = cam ? s.camRpm / 400 : s.crankRpm / 800;
    if (!cam) {
      const theta = (a + 7.5) % 360;
      if (theta >= 330) return 0;
      return peak * Math.sin((theta * Math.PI) / 15);
    }
    for (let j = 0; j < camTeeth.length; j++) {
      const t = camTeeth[j],
        prev = j ? camTeeth[j - 1].end : camTeeth.at(-1).end - 360;
      const next =
        j + 1 < toothCount ? camTeeth[j + 1].start : camTeeth[0].start + 360;
      const p = (prev + t.start) / 2,
        m = (t.start + t.end) / 2,
        q = (t.end + next) / 2;
      const x = a < p ? a + 360 : a > q ? a - 360 : a;
      if (x < p || x > q) continue;
      const quarter =
        x < t.start
          ? (x - p) / (t.start - p)
          : x < m
            ? 1 + (x - t.start) / (m - t.start)
            : x < t.end
              ? 2 + (x - m) / (t.end - m)
              : 3 + (x - t.end) / (q - t.end);
      return peak * Math.sin((quarter * Math.PI) / 2);
    }
    return 0;
  }
  function instantText(k, s) {
    if (!s[k]) return "Disconnected";
    if (!s.turning) return "At rest";
    const v = rotorSignal(k, s);
    if (pickups[k] === "hall") return v ? "HIGH" : "LOW";
    return (
      (v >= 0.005 ? "+" : v < -0.005 ? "−" : "") +
      Math.abs(v).toFixed(2) +
      " rel."
    );
  }
  function signalAt(pos) {
    const i = Math.min(frames.length - 1, Math.max(0, Math.floor(pos))),
      f = frames[i],
      n = frames[Math.min(frames.length - 1, i + 1)],
      p = pos - i;
    const rpm = f.r[8] + (n.r[8] - f.r[8]) * p,
      rad = f.rad + ((f.r[8] + rpm) * p * 0.005 * Math.PI) / 30;
    const s = shaftSignals(rad, rpm, f.profile);
    s.rad = rad;
    return s;
  }
  function sample(pos) {
    const i = Math.min(frames.length - 1, Math.max(0, Math.floor(pos))),
      s = signalAt(pos);
    return { ...frames[i], i, rad: s.rad, rpm: s.crankRpm, s };
  }
  const pulseTicks = 0.2,
    wirePeriod = 2;
  let capture = null;
  function upperTime(a, t) {
    let l = 0,
      h = a.length;
    while (l < h) {
      const m = (l + h) >> 1;
      if (a[m].t <= t + 1e-8) l = m + 1;
      else h = m;
    }
    return l;
  }

  // Keep the arming latch and peak tracker across completed intervals.
  function detector(k, list) {
    const hall = pickups[k] === "hall";
    let prev = 0,
      prevT = 0,
      armed = false,
      top = 0,
      topT = null,
      trough = 0,
      down = false;

    return (tick) => {
      if (!tick) return;
      if (!prev && !frames[tick - 1].r[8] && !frames[tick].r[8] && !down) {
        prevT = tick;
        return;
      }
      const first = (tick - 1) * 100;
      for (let j = first + 1; j <= first + 100; j++) {
        const t = j / 100,
          s = signalAt(t),
          v = rotorSignal(k, s);
        if (v > top) {
          top = v;
          topT = t;
        }
        if (v > 0.001) armed = true;
        if (!hall && down) {
          if (v < trough) {
            trough = v;
            list.at(-1).end = t;
          } else if (trough < 0) {
            down = false;
            list.at(-1).complete = t;
          }
        }
        const rise = hall
          ? prev === 0 && v === 1
          : armed && prev > 0 && v <= 0 && s.turning;
        const fall = hall && prev === 1 && v === 0;
        if (rise || fall) {
          let lo = prevT,
            hi = t;
          for (let r = 0; r < 16; r++) {
            const m = (lo + hi) / 2,
              vm = rotorSignal(k, signalAt(m));
            if (hall ? vm === prev : vm > 0) lo = m;
            else hi = m;
          }
          const at = hi;
          if (rise) {
            list.push({
              t: at,
              start: hall ? at : topT,
              end: null,
              complete: Infinity,
            });
            top = 0;
            topT = null;
            trough = 0;
            down = !hall;
            armed = false;
          } else if (list.length) {
            list.at(-1).end = at;
            list.at(-1).complete = at;
          }
        }
        prev = v;
        prevT = t;
      }
    };
  }
  function indexEdges() {
    const { ckp: a, cmp: b } = capture,
      zero = pickups.ckp === "vr" ? 7.5 : 0;
    if (capture.gap < 0) {
      for (; capture.search + 1 < a.length; capture.search++) {
        const j = capture.search;
        const dt = a[j].t - a[j - 1].t,
          prior = a[j - 1].t - a[j - 2].t,
          next = a[j + 1].t - a[j].t;
        if (dt > 1.05 * prior && dt > 1.65 * next) {
          capture.gap = j;
          break;
        }
      }
    }
    const gap = capture.gap;
    if (gap < 0) return;
    const indexed = a[gap + 1].t;
    for (let j = capture.crankCount; j < a.length; j++) {
      const ix = j - gap;
      a[j].slot = wrap(ix, 11);
      a[j].angle = zero + Math.floor(ix / 11) * 360 + a[j].slot * 30;
    }
    function crankAt(t) {
      const j = upperTime(a, t) - 1;
      if (j < 0 || !a[j + 1]) return null;
      const p = a[j],
        n = a[j + 1];
      return p.angle + ((n.angle - p.angle) * (t - p.t)) / (n.t - p.t);
    }
    // A wide cam target distinguishes the two crank revolutions. Use its observed
    // flanks (Hall) or positive/negative peaks (VR) in the indexed crank domain.
    const camMap = camTeeth.map((c) =>
      pickups.cmp === "vr" ? (c.start + c.end) / 2 : c.start,
    );

    capture.crankCount = a.length;
    capture.indexed = indexed;
    if (capture.marker < 0)
      for (; capture.camSearch < b.length; capture.camSearch++) {
        const j = capture.camSearch,
          e = b[j];
        if (
          e.end == null ||
          !Number.isFinite(e.complete) ||
          a.at(-1).t <= e.end
        )
          break;
        const x = crankAt(e.start),
          y = crankAt(e.end),
          center = crankAt(e.t);
        if (x == null || y == null || center == null) continue;
        const width = ((y - x) * toothCount) / 720,
          adjust = Math.round((camMap[0] * 2 - center) / 360) * 360;
        if (
          width > 0.44 &&
          width < 0.81 &&
          Math.abs(center + adjust - 2 * camMap[0]) < 14
        ) {
          capture.marker = j;
          capture.offset = adjust;
          capture.phase = Math.max(
            indexed,
            e.complete,
            a[upperTime(a, e.end)].t,
          );
          break;
        }
      }

    if (capture.marker < 0) return;
    const marker = capture.marker;
    for (let j = capture.camCount; j < b.length; j++) {
      const ix = j - marker;
      b[j].slot = wrap(ix, toothCount);
      b[j].angle = 360 * Math.floor(ix / toothCount) + camMap[b[j].slot];
    }

    capture.camCount = b.length;
  }
  function ensureDecoder(rows = frames) {
    frames = rows;
    if (
      !capture ||
      capture.frames !== frames ||
      capture.teeth !== toothCount ||
      capture.types !== pickups.ckp + pickups.cmp
    ) {
      capture = {
        frames,
        teeth: toothCount,
        types: pickups.ckp + pickups.cmp,
        ckp: [],
        cmp: [],
        gap: -1,
        marker: -1,
        indexed: Infinity,
        phase: Infinity,
        offset: 0,
        search: 4,
        camSearch: 0,
        crankCount: 0,
        camCount: 0,
        packets: [],
        count: 0,
      };
      capture.detect = [
        detector("ckp", capture.ckp),
        detector("cmp", capture.cmp),
      ];
    }
    while (capture.count < frames.length) {
      const tick = capture.count++;
      for (const scan of capture.detect) scan(tick);
      indexEdges();
      if (tick % wirePeriod === 0) appendPacket(tick);
    }
    return capture;
  }
  function edgeAt(k, t) {
    const list = capture[k],
      idx = upperTime(list, t) - 1;
    const last = list[idx],
      prior = list[idx - 1],
      ck = k === "ckp";
    const synced = t >= (ck ? capture.indexed : capture.phase) - 1e-8;
    const state = {
      idx,
      last,
      prior,
      rpm: null,
      dt: null,
      arc: null,
      locked: synced,
      high:
        !!last &&
        (pickups[k] === "vr"
          ? t - last.t < pulseTicks
          : last.end === null || t < last.end),
    };
    if (!last || !prior) return state;
    // For a variable-pitch cam before phase acquisition, time a complete revolution.
    let start = prior,
      arc;
    if (synced) arc = last.angle - prior.angle;
    else if (ck) {
      arc = 30;
      if (idx >= 4 && last.t - prior.t > 1.05 * (prior.t - list[idx - 2].t))
        return state;
    } else if (pickups.cmp === "hall") arc = 360 / toothCount;
    else if (idx >= toothCount) {
      start = list[idx - toothCount];
      arc = 360;
    } else return state;
    const dt = (last.t - start.t) * 10;
    if (t - last.t > Math.max(12, dt * 0.32)) return state;
    return { ...state, prior: start, dt, arc, rpm: (arc * 1000) / (6 * dt) };
  }
  function measurements(t) {
    const ck = edgeAt("ckp", t),
      cm = edgeAt("cmp", t);
    const moving = signalAt(t).turning;
    if (!moving) {
      for (const [k, m] of [
        ["ckp", ck],
        ["cmp", cm],
      ]) {
        m.rpm = frames[Math.floor(t)].profile === k ? null : 0;
        m.arc = m.dt = null;
        m.locked = false;
        m.high = false;
      }
    }
    let crank = null,
      cycle = null,
      cam = null;
    if (ck.locked && ck.rpm != null) {
      const travelled = Math.min(
        ck.last.slot === 10 ? 60 : 30,
        (t - ck.last.t) * ck.rpm * 0.06,
      );
      const pos = ck.last.angle + travelled;
      crank = wrap(pos, 360);
      if (cm.locked && cm.rpm != null) {
        cycle = wrap(pos + capture.offset, 720);
        cam = cycle / 2;
      }
    }
    return { ckp: ck, cmp: cm, crank, cam, cycle, moving };
  }
  const hex8 = (x) => x.toString(16).toUpperCase().padStart(2, "0");
  const payloadKeys = ["Crank speed", "Cam speed", "Cycle angle", "Cam angle"];
  function encodeSample(d) {
    const fields = [d.ckp.rpm, d.cmp.rpm, d.cycle, d.cam];
    return fields.flatMap((x, j) => {
      const raw =
        x == null
          ? 65535
          : j < 2
            ? Math.round(x)
            : Math.round(x * 10) % (j === 2 ? 7200 : 3600);
      return [raw & 255, raw >>> 8];
    });
  }
  function unpackPayload(data) {
    return payloadKeys.map((_, j) => {
      const raw = data[2 * j] + 256 * data[2 * j + 1];
      return raw === 65535 ? null : raw / (j < 2 ? 1 : 10);
    });
  }

  function appendPacket(t) {
    const { packets } = capture,
      prior = packets.at(-1);
    let sent = prior?.sent ?? null,
      received = prior?.received ?? null;
    const frame = frames[t],
      d = measurements(t),
      bytes = encodeSample(d);
    if (!frame.lost) {
      sent = { id: frame.bad ? 0x181 : 0x180, t, bytes };
      if (sent.id === 0x180 && sent.bytes.length === 8)
        received = { t, bytes, values: unpackPayload(bytes) };
    }
    packets.push({ sent, received, dropped: frame.lost });
  }
  function messageAt(t) {
    const f = capture.packets[Math.floor((t + 1e-8) / wirePeriod)];
    const age = f.received ? (t - f.received.t) * 10 : Infinity;
    return { ...f, age, valid: age <= 100 + 1e-7 && f.sent?.id === 0x180 };
  }

  function snapshot(rows) {
    ensureDecoder(rows);
    const t = rows.length - 1,
      d = measurements(t),
      packet = messageAt(t);
    const read = (k) => {
      const e = d[k];
      return {
        intervalMs: e.dt,
        rpm: e.rpm,
        edgeMs: e.last ? e.last.t * 10 : null,
        locked: e.locked,
        high: e.high,
      };
    };
    return {
      version: 2,
      teeth: toothCount,
      pickups: { ...pickups },
      ckp: read("ckp"),
      cmp: read("cmp"),
      cycle: d.cycle,
      cam: d.cam,
      frame: packet.sent,
      received: packet.received,
      ageMs: Number.isFinite(packet.age) ? packet.age : null,
      valid: packet.valid,
      dropped: packet.dropped,
    };
  }
  return {
    snapshot,
    sample,
    signalAt,
    shaftSignals,
    ensureDecoder,
    measurements,
    messageAt,
    edgeAt,
    encodeSample,
    rotorSignal,
    pickups,
    setCamTeeth,
    toothCounts,
    instantText,
    pickupName,
    upperTime,
    wirePeriod,
    pulseTicks,
    hex8,
    payloadKeys,
    get teeth() {
      return toothCount;
    },
    get targets() {
      return camTeeth;
    },
  };
}
