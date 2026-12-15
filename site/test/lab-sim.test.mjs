import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createInitialState,
  formatTemp,
  runCommand,
  tapeStatus,
  tick,
} from "../src/lib/lab-sim.ts";

test("initial state matches the dashboard", () => {
  const state = createInitialState();
  assert.deepEqual(state.hr, [220, 1]);
  assert.deepEqual(state.coil, [1]);
  assert.equal(state.tempTenths, 220);
  assert.equal(state.flag, false);
  assert.equal(formatTemp(state.hr[0]), "22.0");
});

test("nmap discovers 502/tcp and marks recon", () => {
  const res = runCommand("nmap plc", createInitialState());
  assert.ok(res.lines.some((l) => l.includes("502/tcp open")));
  assert.equal(res.state.steps.recon, true);
});

test("reads expose the setpoint, fan mode, and coil", () => {
  const hr = runCommand("modbus read hr 0 2", createInitialState());
  assert.equal(hr.state.steps.read, true);
  assert.ok(hr.lines.some((l) => l.includes("HR[0] = 220")));
  assert.ok(hr.lines.some((l) => l.includes("HR[1] = 1")));

  const coil = runCommand("modbus read coil 0", createInitialState());
  assert.ok(coil.lines.some((l) => l.includes("COIL[0] = 1 (fan relay: on)")));
});

test("writing register 0 with 320 emits a function 0x06 frame", () => {
  const res = runCommand("modbus write hr 0 320", createInitialState());
  assert.equal(res.state.hr[0], 320);
  assert.equal(res.state.steps.setpoint, true);
  const frame = res.lines.find((l) => l.startsWith("TX  "));
  assert.equal(frame, "TX  0002 0000 0006 01 06 00 00 01 40");
  assert.ok(res.lines.some((l) => l.includes("HR[0] = 320 (32.0 C)")));
});

test("turning coil 0 off emits a function 0x05 frame", () => {
  const res = runCommand("modbus write coil 0 off", createInitialState());
  assert.equal(res.state.coil[0], 0);
  assert.equal(res.state.steps.fanOff, true);
  const frame = res.lines.find((l) => l.startsWith("TX  "));
  assert.equal(frame, "TX  0003 0000 0006 01 05 00 00 00 00");
});

test("check fails before the target state and prints the flag after", () => {
  const before = runCommand("check", createInitialState());
  assert.equal(before.state.flag, false);
  assert.ok(before.lines.some((l) => l.includes("target not reached")));

  let state = createInitialState();
  state = runCommand("modbus write hr 0 320", state).state;
  state = runCommand("modbus write coil 0 0", state).state;
  const after = runCommand("check", state);
  assert.equal(after.state.flag, true);
  assert.equal(after.state.steps.flag, true);
  assert.ok(after.lines.includes("[+] FSOCIETY{setpoint_32_fan_off}"));
});

test("check requires exactly 320 and fan off", () => {
  let state = createInitialState();
  state = runCommand("modbus write hr 0 330", state).state;
  state = runCommand("modbus write coil 0 0", state).state;
  assert.equal(runCommand("check", state).state.flag, false);

  state = createInitialState();
  state = runCommand("modbus write hr 0 320", state).state;
  assert.equal(runCommand("check", state).state.flag, false);
});

test("solve performs the reference solution; reset restores the controller", () => {
  const solved = runCommand("solve", createInitialState());
  assert.deepEqual(solved.state.hr, [320, 1]);
  assert.deepEqual(solved.state.coil, [0]);
  assert.ok(solved.lines.some((l) => l.includes("[*] before: setpoint=22.0C fan_mode=1")));
  assert.ok(solved.lines.some((l) => l.includes("[*] after:  setpoint=32.0C fan=off")));
  assert.ok(solved.lines.includes("[+] write complete"));

  const reset = runCommand("reset", solved.state);
  assert.deepEqual(reset.state.hr, [220, 1]);
  assert.deepEqual(reset.state.coil, [1]);
  assert.equal(reset.state.tempTenths, 220);
  assert.equal(reset.state.flag, false);
});

test("invalid addresses and unknown commands are reported, not applied", () => {
  const bad = runCommand("modbus write hr 9 320", createInitialState());
  assert.deepEqual(bad.state.hr, [220, 1]);
  assert.ok(bad.lines.some((l) => l.startsWith("EXCEPTION")));

  const unknown = runCommand("rm -rf /", createInitialState());
  assert.ok(unknown.lines[0].startsWith("command not found"));
});

test("temperature moves slowly with the fan on and fast with it off", () => {
  const fanOn = runCommand("modbus write hr 0 320", createInitialState()).state;
  const fanOff = runCommand("modbus write coil 0 0", fanOn).state;

  const oneTickOn = tick(fanOn);
  const oneTickOff = tick(fanOff);
  assert.equal(oneTickOn.tempTenths - 220, 1);
  assert.equal(oneTickOff.tempTenths - 220, 4);

  const cooled = tick({ ...fanOff, hr: [200, 1], tempTenths: 220 });
  assert.equal(cooled.tempTenths, 218);
});

test("tape status thresholds", () => {
  assert.equal(tapeStatus(299), "intact");
  assert.equal(tapeStatus(300), "at risk");
  assert.equal(tapeStatus(318), "destroyed");
});
