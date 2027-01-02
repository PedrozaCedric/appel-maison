import assert from "node:assert/strict";
import { test } from "node:test";
import type { CheckSettings, Device } from "../src/types.ts";
import { addReply, checkedDevices, newShortcut, shortcutProblem } from "../src/views/settings-model.ts";

const phones = [{ id: "a" }, { id: "b" }] as Device[];

test("the silent test concerns every phone, or the chosen ones", () => {
  const check = { all: true, device_ids: ["b", "gone"] } as CheckSettings;
  assert.equal(checkedDevices(check, phones).length, 2);
  assert.deepEqual(checkedDevices({ ...check, all: false }, phones).map((d) => d.id), ["b"]);
});

test("a quick button needs a name and an action", () => {
  const button = newShortcut();
  assert.ok(shortcutProblem([button]));
  const named = { ...button, label: "Garage" };
  assert.match(shortcutProblem([named]) ?? "", /Garage/);
  assert.equal(shortcutProblem([{ ...named, perform: { perform_action: "cover.toggle" } }]), undefined);
});

test("ready-made replies are trimmed, unique and at most six", () => {
  assert.deepEqual(addReply(["a"], " b "), ["a", "b"]);
  assert.deepEqual(addReply(["a"], "a"), ["a"]);
  assert.equal(addReply(["1", "2", "3", "4", "5", "6"], "7").length, 6);
});
