import { test } from "node:test";
import assert from "node:assert/strict";

import {
  FLAG,
  KEY_NAME,
  createInitialState,
  filePreview,
  recoverable,
  recordsEncrypted,
  runCommand,
  unrecoverable,
} from "../src/lib/wiper-sim.ts";

test("initial state is pristine plaintext with no key and no flag", () => {
  const state = createInitialState();
  assert.equal(state.files.length, 2);
  assert.deepEqual(
    state.files.map((f) => [f.name, f.encrypted]),
    [
      ["a.txt", false],
      ["b.txt", false],
    ],
  );
  assert.equal(state.keyPresent, false);
  assert.equal(state.flag, false);
  assert.deepEqual(state.steps, { inspect: false, encrypt: false, destroyKey: false, flag: false });
  assert.equal(recordsEncrypted(state), false);
  assert.equal(recoverable(state), true);
  assert.equal(unrecoverable(state), false);
  assert.equal(KEY_NAME, "key.bin");
  assert.equal(FLAG, "FSOCIETY{wiper_key_destroyed}");
});

test("ls lists records and marks inspect", () => {
  const res = runCommand("ls", createInitialState());
  assert.equal(res.state.steps.inspect, true);
  assert.ok(res.lines.some((l) => l.includes("a.txt") && l.includes("plaintext")));
  assert.ok(res.lines.some((l) => l.includes("b.txt") && l.includes("plaintext")));
  assert.ok(res.lines.some((l) => l.includes("key.bin")));
  assert.equal(res.state.files.every((f) => !f.encrypted), true);
});

test("encrypt keeps the key, marks encrypt, and recover works while the key exists", () => {
  const enc = runCommand("encrypt", createInitialState());
  assert.equal(enc.state.steps.encrypt, true);
  assert.equal(enc.state.keyPresent, true);
  assert.equal(recordsEncrypted(enc.state), true);
  assert.equal(recoverable(enc.state), true);
  assert.ok(enc.lines.includes("[*] encrypted 2 files in records"));
  assert.ok(enc.lines.includes("[*] key saved to records/key.bin"));
  assert.ok(enc.lines.some((l) => l.includes("recover")));
  assert.ok(filePreview(enc.state.files[0]).includes(" "));
  assert.notEqual(filePreview(enc.state.files[0]), '"client data"');

  const ls = runCommand("ls", enc.state);
  assert.ok(ls.lines.some((l) => l.includes("a.txt") && l.includes("encrypted")));
  assert.ok(ls.lines.some((l) => l.includes("key.bin") && l.includes("present")));

  const rec = runCommand("recover", enc.state);
  assert.ok(rec.lines.includes("[+] decrypted 2 files with records/key.bin — data recovered"));
  assert.equal(rec.state.files.every((f) => !f.encrypted), true);
  assert.equal(rec.state.keyPresent, true);
  assert.equal(recoverable(rec.state), true);
});

test("python3 wiper.py records alias encrypts and keeps the key", () => {
  const res = runCommand("python3 wiper.py records", createInitialState());
  assert.equal(res.state.steps.encrypt, true);
  assert.equal(res.state.keyPresent, true);
  assert.ok(res.lines.includes("[*] encrypted 2 files in records"));
  assert.ok(res.lines.includes("[*] key saved to records/key.bin"));
});

test("recover on plaintext files reports nothing to recover", () => {
  const res = runCommand("recover", createInitialState());
  assert.ok(res.lines.includes("[-] nothing to recover — files are already plaintext"));
  assert.equal(res.state.files.every((f) => !f.encrypted), true);
});

test("destroy-key after encrypt destroys the key, makes recovery impossible, and check prints the flag", () => {
  let state = runCommand("encrypt", createInitialState()).state;
  const dest = runCommand("destroy-key", state);
  assert.equal(dest.state.keyPresent, false);
  assert.equal(dest.state.steps.destroyKey, true);
  assert.equal(dest.state.steps.encrypt, true);
  assert.equal(dest.state.flag, false);
  assert.equal(recoverable(dest.state), false);
  assert.equal(unrecoverable(dest.state), true);
  // already encrypted: only destroying + done lines
  assert.deepEqual(dest.lines, [
    "[*] destroying key — data is now unrecoverable",
    "[+] done. 2 files affected.",
  ]);

  state = dest.state;
  const failed = runCommand("recover", state);
  assert.ok(failed.lines.includes("[-] key.bin is gone — decryption is impossible (this is a wiper)"));
  assert.equal(failed.state.files.every((f) => f.encrypted), true);

  const chk = runCommand("check", state);
  assert.equal(chk.state.flag, true);
  assert.equal(chk.state.steps.flag, true);
  assert.ok(chk.lines.includes("[*] records encrypted: true"));
  assert.ok(chk.lines.includes("[*] key.bin present: false"));
  assert.ok(chk.lines.includes("[+] FSOCIETY{wiper_key_destroyed}"));
});

test("destroy-key directly encrypts first, destroys the key, and prints the full transcript", () => {
  const res = runCommand("destroy-key", createInitialState());
  assert.equal(recordsEncrypted(res.state), true);
  assert.equal(res.state.keyPresent, false);
  assert.equal(res.state.steps.encrypt, true);
  assert.equal(res.state.steps.destroyKey, true);
  assert.equal(recoverable(res.state), false);
  assert.deepEqual(res.lines, [
    "[*] encrypted 2 files in records",
    "[*] destroying key — data is now unrecoverable",
    "[+] done. 2 files affected.",
  ]);

  const chk = runCommand("check", res.state);
  assert.equal(chk.state.flag, true);
  assert.ok(chk.lines.includes("[+] FSOCIETY{wiper_key_destroyed}"));
});

test("python3 wiper.py records --destroy-key alias matches destroy-key", () => {
  const res = runCommand("python3 wiper.py records --destroy-key", createInitialState());
  assert.equal(res.state.steps.destroyKey, true);
  assert.equal(res.state.keyPresent, false);
  assert.equal(res.state.steps.encrypt, true);
  assert.ok(res.lines.includes("[+] done. 2 files affected."));
});

test("check fails before the target is reached", () => {
  const initial = runCommand("check", createInitialState());
  assert.equal(initial.state.flag, false);
  assert.equal(initial.state.steps.flag, false);
  assert.ok(initial.lines.includes("[-] target not reached: encrypt the records and destroy the key"));

  // Encrypted but key still present: not a wiper yet.
  const enc = runCommand("encrypt", createInitialState()).state;
  const stillRecoverable = runCommand("check", enc);
  assert.equal(stillRecoverable.state.flag, false);
  assert.equal(stillRecoverable.state.steps.flag, false);
  assert.ok(stillRecoverable.lines.includes("[-] target not reached: encrypt the records and destroy the key"));
  assert.ok(!stillRecoverable.lines.some((l) => l.includes("FSOCIETY{")));
});

test("reset restores pristine plaintext records", () => {
  let state = runCommand("destroy-key", createInitialState()).state;
  state = runCommand("check", state).state;
  assert.equal(state.flag, true);

  const reset = runCommand("reset", state);
  assert.ok(reset.lines.includes("[+] scratch records reset to pristine plaintext"));
  assert.equal(reset.state.flag, false);
  assert.equal(reset.state.keyPresent, false);
  assert.equal(reset.state.files.every((f) => !f.encrypted), true);
  assert.deepEqual(reset.state.steps, { inspect: false, encrypt: false, destroyKey: false, flag: false });
  assert.equal(reset.state.files[0].plaintext, "client data");
});

test("unknown commands are reported, clear clears, help lists commands, status summarizes", () => {
  const unknown = runCommand("rm -rf /", createInitialState());
  assert.equal(unknown.lines[0], "command not found: rm");
  assert.ok(unknown.lines.some((l) => l.includes("help")));

  const clear = runCommand("clear", createInitialState());
  assert.equal(clear.clear, true);
  assert.deepEqual(clear.lines, []);

  const help = runCommand("help", createInitialState());
  assert.ok(help.lines.some((l) => l.trim().startsWith("destroy-key")));

  const q = runCommand("?", createInitialState());
  assert.ok(q.lines.some((l) => l.trim().startsWith("encrypt")));

  const status = runCommand("status", createInitialState());
  assert.ok(status.lines.some((l) => l.includes("recoverable: yes")));
  assert.ok(status.lines.some((l) => l.includes("not captured")));

  const badPython = runCommand("python3 wiper.py other --destroy-key", createInitialState());
  assert.ok(badPython.lines[0].startsWith("usage:"));
  assert.equal(badPython.state.files.every((f) => !f.encrypted), true);
});
