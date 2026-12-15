import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CELLS,
  FLAG,
  LEGIT_CELL,
  ROGUE_CELL,
  createInitialState,
  runCommand,
} from "../src/lib/femto-sim.ts";

test("initial state is unscanned, uninspected, unflagged, and cells match the lab", () => {
  const state = createInitialState();
  assert.equal(state.scanned, false);
  assert.deepEqual(state.inspected, { legit: false, rogue: false });
  assert.equal(state.serving, null);
  assert.equal(state.flagged, false);
  assert.equal(state.flag, false);
  assert.deepEqual(state.steps, { scan: false, inspectLegit: false, inspectRogue: false, flag: false });

  assert.equal(CELLS.length, 2);
  assert.equal(LEGIT_CELL.arfcn, 25);
  assert.equal(LEGIT_CELL.freqMhz, 939.4);
  assert.equal(LEGIT_CELL.cellId, 42);
  assert.equal(LEGIT_CELL.lac, 1001);
  assert.equal(LEGIT_CELL.cipher, "A5/3");
  assert.deepEqual(LEGIT_CELL.neighbors, [34, 40, 51]);
  assert.equal(LEGIT_CELL.score, 0);

  assert.equal(ROGUE_CELL.arfcn, 34);
  assert.equal(ROGUE_CELL.freqMhz, 941.2);
  assert.equal(ROGUE_CELL.cellId, 77777);
  assert.equal(ROGUE_CELL.lac, 9999);
  assert.equal(ROGUE_CELL.cipher, "A5/0");
  assert.deepEqual(ROGUE_CELL.neighbors, []);
  assert.equal(ROGUE_CELL.score, 90);
  assert.equal(ROGUE_CELL.tells.length, 4);
});

test("scan lists both GSM900 cells and the hint", () => {
  const res = runCommand("scan", createInitialState());
  assert.equal(res.state.scanned, true);
  assert.equal(res.state.steps.scan, true);
  assert.ok(
    res.lines.includes(
      "ARFCN: 25  Freq: 939.4M  Cell ID: 42  LAC: 1001  Cipher: A5/3  Neighbors: 3",
    ),
  );
  assert.ok(
    res.lines.includes(
      "ARFCN: 34  Freq: 941.2M  Cell ID: 77777  LAC: 9999  Cipher: A5/0  Neighbors: 0",
    ),
  );
  assert.ok(
    res.lines.some((l) => l.includes("inspect 42 and inspect 77777 — one of these is a rogue base station")),
  );

  const raw = runCommand("grgsm_scanner -b GSM900", createInitialState());
  assert.equal(raw.state.scanned, true);
  assert.ok(raw.lines.some((l) => l.includes("ARFCN: 34") && l.includes("Cell ID: 77777")));
});

test("inspect and flag before scan are rejected", () => {
  const initial = createInitialState();
  const inspect = runCommand("inspect 42", initial);
  assert.ok(
    inspect.lines[0].includes("scan first (passive receive only — grgsm_scanner -b GSM900)"),
  );
  assert.equal(inspect.state.inspected.legit, false);
  assert.equal(inspect.state.serving, null);

  const flag = runCommand("flag 77777", initial);
  assert.ok(flag.lines[0].includes("scan first"));
  assert.equal(flag.state.flagged, false);
});

test("inspect 42 prints legitimate cell fields and verdict", () => {
  let state = runCommand("scan", createInitialState()).state;
  const res = runCommand("inspect 42", state);
  state = res.state;
  assert.equal(state.inspected.legit, true);
  assert.equal(state.inspected.rogue, false);
  assert.equal(state.steps.inspectLegit, true);
  assert.equal(state.serving, "legit");
  const text = res.lines.join("\n");
  assert.ok(text.includes("ARFCN: 25") && text.includes("939.4M"));
  assert.ok(text.includes("MCC: 262") && text.includes("MNC: 02") && text.includes("LAC: 1001"));
  assert.ok(text.includes("A5/3") && text.includes("ARFCN 34, 40, 51"));
  assert.ok(
    text.includes("legitimate: LAC/Cell ID in operator inventory, neighbors advertised, cipher A5/3"),
  );
  assert.ok(text.includes("0/100"));
});

test("inspect 77777 prints rogue cell fields, four tells, and verdict; unknown cell rejected", () => {
  let state = runCommand("scan", createInitialState()).state;
  const res = runCommand("inspect 77777", state);
  state = res.state;
  assert.equal(state.inspected.rogue, true);
  assert.equal(state.inspected.legit, false);
  assert.equal(state.steps.inspectRogue, true);
  assert.equal(state.serving, "rogue");

  const text = res.lines.join("\n");
  assert.ok(text.includes("MCC: 262") && text.includes("MNC: 02") && text.includes("LAC: 9999"));
  assert.ok(text.includes("Cell ID: 77777"));
  assert.ok(text.includes("Cipher: A5/0") && text.includes("Neighbors: none"));
  assert.ok(text.includes("LAC 9999 not in operator inventory"));
  assert.ok(text.includes("Cell ID 77777 not in operator inventory"));
  assert.ok(text.includes("neighbor list empty"));
  assert.ok(text.includes("cipher A5/0 (no encryption)"));
  assert.ok(text.includes("likely IMSI catcher / rogue base station (score 90/100)"));
  assert.ok(text.includes("likely rogue base station / IMSI catcher"));

  const unknown = runCommand("inspect 99", state);
  assert.ok(unknown.lines[0].includes("no such cell — try inspect 42 or inspect 77777"));
  assert.equal(unknown.state.serving, "rogue");
});

test("flag 42 is rejected as legitimate; flag 77777 needs inspection first", () => {
  let state = runCommand("scan", createInitialState()).state;

  const early = runCommand("flag 77777", state);
  assert.ok(early.lines[0].includes("inspect the cells first"));
  assert.equal(early.state.flagged, false);

  const legit = runCommand("flag 42", state);
  assert.ok(
    legit.lines[0].includes("Cell ID 42 looks legitimate (in inventory, neighbors present, A5/3)"),
  );
  assert.equal(legit.state.flagged, false);

  state = runCommand("inspect 77777", state).state;
  const rogue = runCommand("flag 77777", state);
  assert.ok(
    rogue.lines[0].includes("rogue cell flagged: Cell ID 77777 (LAC 9999, A5/0, no neighbors)"),
  );
  assert.equal(rogue.state.flagged, true);
  assert.equal(rogue.state.steps.flag, true);

  const report = runCommand("report rogue", state);
  assert.equal(report.state.flagged, true);
  assert.ok(report.lines[0].startsWith("[+]"));
});

test("check prints the flag only after the rogue cell is flagged", () => {
  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("inspect 77777", state).state;

  const early = runCommand("check", state);
  assert.equal(early.state.flag, false);
  assert.ok(early.lines[0].includes("target not reached: find and flag the rogue cell"));

  state = runCommand("flag 77777", state).state;
  const res = runCommand("check", state);
  assert.equal(res.state.flag, true);
  assert.ok(res.lines.includes("[*] rogue cell identified: 77777"));
  assert.ok(res.lines.includes(`[+] ${FLAG}`));
  assert.equal(FLAG, "FSOCIETY{imsi_catcher_identified}");
});

test("tx and transmit are refused in the passive lab", () => {
  for (const cmd of ["tx", "transmit"]) {
    const res = runCommand(cmd, createInitialState());
    assert.ok(
      res.lines[0].includes(
        "this lab is passive receive only — transmitting on licensed spectrum is out of scope",
      ),
    );
    assert.equal(res.state.scanned, false);
  }
});

test("status summarizes state and reset restores the fresh initial state", () => {
  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("inspect 42", state).state;
  state = runCommand("inspect 77777", state).state;
  state = runCommand("flag 77777", state).state;
  state = runCommand("check", state).state;

  const status = runCommand("status", state);
  const text = status.lines.join("\n");
  assert.ok(text.includes("scanned: yes"));
  assert.ok(text.includes("serving: Cell ID 77777"));
  assert.ok(text.includes("inspected: 42=yes 77777=yes"));
  assert.ok(text.includes("flagged: yes"));
  assert.ok(text.includes("flag: captured"));

  const reset = runCommand("reset", state);
  assert.ok(reset.lines[0].includes("radio state reset"));
  assert.deepEqual(reset.state, createInitialState());
});

test("help lists commands, clear requests clearing, and unknown commands are reported", () => {
  const help = runCommand("help", createInitialState());
  const text = help.lines.join("\n");
  for (const word of ["scan", "inspect <cell id>", "flag <cell id>", "status", "reset", "clear"]) {
    assert.ok(text.includes(word));
  }
  assert.ok(runCommand("?", createInitialState()).lines.join("\n").includes("inspect <cell id>"));

  const cleared = runCommand("clear", createInitialState());
  assert.equal(cleared.clear, true);
  assert.deepEqual(cleared.lines, []);

  const unknown = runCommand("bogus arg", createInitialState());
  assert.equal(unknown.lines[0], "command not found: bogus");
});
