import assert from "node:assert/strict";
import { test } from "node:test";
import { formatMs, timingNotes, timingSteps } from "../src/timing.ts";
import type { TimingSummary } from "../src/types.ts";

const summary: TimingSummary = {
  total_ms: 1240,
  ha_ms: 10,
  send_ms: 230,
  delivery_ms: 960,
  phone_ms: 40,
  open_ms: null,
  load_ms: null,
  sync_error_ms: 20,
  push_result: "ok",
};

test("steps keep the known durations in order", () => {
  assert.deepEqual(
    timingSteps({ ...summary, ha_ms: -2 }).map((s) => [s.key, s.ms]),
    [
      ["ha_ms", 0],
      ["send_ms", 230],
      ["delivery_ms", 960],
      ["phone_ms", 40],
    ],
  );
});

test("durations are formatted in ms or s", () => {
  assert.equal(formatMs(null), "—");
  assert.equal(formatMs(950), "950 ms");
  assert.equal(formatMs(1240), "1.24 s");
  assert.equal(formatMs(65000), "65.0 s");
});

test("notes explain the delay", () => {
  const notes = timingNotes(summary, { idle: true, interactive: false, battery_optimized: true, network: "cellular" });
  assert.ok(notes.includes("téléphone en veille profonde"));
  assert.ok(notes.includes("écran éteint"));
  assert.ok(notes.includes("réseau cellular"));
  assert.ok(notes.includes("optimisation de batterie active"));
  assert.ok(timingNotes(summary, undefined).includes("pas encore de mesure du téléphone"));
});
