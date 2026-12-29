import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createSignals } from "../../static/js/yankson/signals.mjs";

const engine = createRequire(import.meta.url)(
  "../../static/js/yankson/engine.js",
);

function append(rows, r, profile = "normal", lost = false, bad = false) {
  const prev = rows.at(-1);
  const rad = prev ? prev.rad + ((prev.r[8] + r[8]) * 0.005 * Math.PI) / 30 : 0;
  rows.push({ r, rad, profile, lost, bad });
}

test("T02 data has no lookahead and replays at the recorded sub-tick cursor", () => {
  const rows = [],
    reader = createSignals(),
    controller = engine.createEngine(),
    packets = [];
  for (let i = 0; i <= 650; i++) {
    const u = engine.defaultInput();
    u[0] = +(i >= 50 && i < 90);
    u[1] = +(i === 50);
    if (i >= 120) {
      u[2] = 1;
      u[3] = 1.2;
      u[4] = 1;
    }
    append(rows, controller.step(u));
    const sample = reader.snapshot(rows);
    assert.ok(sample.frame.t <= i);
    if (i % 2 === 0) packets.push(sample.frame.bytes);
    if (i === 306) {
      assert.deepEqual(sample.frame.bytes, [187, 2, 92, 1, 78, 19, 167, 9]);
      assert.deepEqual(sample.received.values, [699, 348, 494.2, 247.1]);
    }
  }
  assert.equal(reader.ensureDecoder().packets.length, 326);
  packets.forEach((bytes, i) =>
    assert.deepEqual(reader.encodeSample(reader.measurements(i * 2)), bytes),
  );
  const { indexed, phase } = reader.ensureDecoder();
  assert.equal(reader.measurements(indexed - 0.0001).crank, null);
  assert.equal(reader.measurements(phase - 0.0001).cycle, null);
  assert.notEqual(reader.measurements(phase + 0.0001).cycle, null);
  assert.ok(rows.every((f) => f.r.length === 28));
});

test("no packets before reception, exact age boundary, rejected ID and recovery", () => {
  const rows = [],
    reader = createSignals();
  for (let i = 0; i <= 20; i++) {
    append(
      rows,
      Array(28).fill(0),
      "normal",
      i < 2 || (i >= 4 && i < 16),
      i === 16,
    );
    reader.snapshot(rows);
  }
  assert.equal(reader.messageAt(0).valid, false);
  assert.equal(reader.messageAt(12).valid, true);
  assert.equal(reader.messageAt(12.01).valid, false);
  assert.equal(reader.messageAt(16).valid, false);
  assert.equal(reader.messageAt(18).valid, true);
});

test("full 300 s stream retains one packet per 20 ms and fixed phase on rewind", () => {
  const rows = [],
    reader = createSignals(),
    r = Array(28).fill(0);
  r[8] = 800;
  for (let i = 0; i <= 30000; i++) {
    append(rows, r);
    reader.snapshot(rows);
  }
  const capture = reader.ensureDecoder();
  assert.equal(capture.packets.length, 15001);
  assert.equal(capture.ckp.length, 44000);
  assert.equal(capture.cmp.length, 8000);
  assert.equal(reader.sample(30000).rpm, 800);
  assert.equal(reader.sample(10.5).s.camRpm, 400);
  assert.equal(reader.messageAt(1000).sent.t, 1000);
  assert.equal(reader.ensureDecoder([]).packets.length, 0);
});

test("22 CKP crossings and selectable CMP count at high speed with either pickup", () => {
  for (const type of ["vr", "hall"])
    for (const teeth of [3, 4, 6, 8]) {
      const rows = [],
        reader = createSignals(),
        r = Array(28).fill(0);
      reader.setCamTeeth(teeth);
      reader.pickups.ckp = reader.pickups.cmp = type;
      r[8] = 10000;
      for (let i = 0; i <= 60; i++) append(rows, r);
      const data = reader.ensureDecoder(rows);
      assert.ok(Math.abs(data.ckp.length - 1100) <= 1);
      assert.equal(data.cmp.length, teeth * 50);
    }
});
