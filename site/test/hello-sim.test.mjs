import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CANDIDATE_INDEX,
  CANDIDATE_TOTAL,
  CAPTURE_FILE,
  FLAG,
  PASSPHRASE,
  TARGET,
  WORDLIST,
  WORDLIST_LINES,
  createInitialState,
  runCommand,
} from "../src/lib/hello-sim.ts";

test("initial state is a pristine, unscanned capture session", () => {
  const state = createInitialState();
  assert.equal(state.scanned, false);
  assert.equal(state.captured, false);
  assert.equal(state.cracked, false);
  assert.equal(state.passphraseFound, null);
  assert.equal(state.attempts, 0);
  assert.equal(state.flag, false);
  assert.deepEqual(state.steps, { scan: false, capture: false, crack: false, flag: false });
  assert.equal(TARGET.ssid, "Playdohs Boys");
  assert.equal(TARGET.bssid, "02:1A:2B:3C:4D:5E");
  assert.equal(TARGET.channel, 6);
  assert.equal(TARGET.security, "WPA2-PSK");
  assert.equal(CAPTURE_FILE, "capture-01.cap");
});

test("capture before scan is rejected", () => {
  const res = runCommand("capture", createInitialState());
  assert.ok(res.lines.includes("[-] scan first to find the target network"));
  assert.equal(res.state.captured, false);
  assert.equal(res.state.steps.capture, false);
});

test("scan discovers Playdohs Boys, then capture grabs the 4-way handshake", () => {
  const scan = runCommand("scan", createInitialState());
  assert.equal(scan.state.scanned, true);
  assert.equal(scan.state.steps.scan, true);
  assert.ok(
    scan.lines.includes('BSSID 02:1A:2B:3C:4D:5E  channel 6  WPA2-PSK  SSID "Playdohs Boys"'),
  );
  assert.ok(scan.lines.some((l) => l.includes('try "capture"')));

  const cap = runCommand("capture", scan.state);
  assert.equal(cap.state.captured, true);
  assert.equal(cap.state.steps.capture, true);
  assert.equal(cap.state.scanned, true);
  assert.ok(cap.lines.includes("[*] sending 5 deauth frames to force a re-handshake"));
  assert.ok(cap.lines.includes("[+] 4-way handshake captured: EAPOL 4 frames → capture-01.cap"));
  // Input state was not mutated.
  assert.equal(scan.state.captured, false);

  // Tool-name aliases map to the same commands.
  const scanAlias = runCommand("airodump-ng wlan0mon", createInitialState());
  assert.equal(scanAlias.state.steps.scan, true);
  const capAlias = runCommand("aireplay-ng -0 5 -a 02:1A:2B:3C:4D:5E wlan0mon", scanAlias.state);
  assert.equal(capAlias.state.captured, true);
  assert.equal(capAlias.state.steps.capture, true);
  const deauthAlias = runCommand("deauth", scanAlias.state);
  assert.equal(deauthAlias.state.captured, true);
});

test("crack before capture is rejected", () => {
  const beforeScan = runCommand("crack", createInitialState());
  assert.ok(beforeScan.lines.includes("[-] no handshake captured — run capture first"));
  assert.equal(beforeScan.state.cracked, false);

  const scannedOnly = runCommand("crack", runCommand("scan", createInitialState()).state);
  assert.ok(scannedOnly.lines.includes("[-] no handshake captured — run capture first"));
  assert.equal(scannedOnly.state.cracked, false);
  assert.equal(scannedOnly.state.attempts, 0);
});

test("offline dictionary attack finds playdohsboys at its wordlist position", () => {
  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("capture", state).state;
  const crack = runCommand("crack", state);

  assert.equal(crack.state.cracked, true);
  assert.equal(crack.state.steps.crack, true);
  assert.equal(crack.state.passphraseFound, PASSPHRASE);
  assert.equal(crack.state.attempts, CANDIDATE_INDEX);
  assert.equal(crack.state.flag, false);

  assert.ok(
    crack.lines.includes(
      "[*] offline dictionary attack: 22 candidates, PBKDF2-SHA1 x4096 (PMK) → PTK → MIC check",
    ),
  );
  assert.ok(crack.lines.includes("[+] KEY FOUND! [ playdohsboys ] (candidate 9/22)"));
  assert.ok(crack.lines.includes("detector: offline — zero packets on the air after the capture"));
  assert.ok(crack.lines.some((l) => l.includes('deriving PMK for SSID "Playdohs Boys"')));

  // Candidate index matches the ordered lab wordlist.
  assert.equal(WORDLIST.indexOf("playdohsboys") + 1, 9);
  assert.equal(CANDIDATE_INDEX, 9);
  assert.equal(CANDIDATE_TOTAL, 22);
  assert.equal(WORDLIST_LINES, 22);
  assert.equal(WORDLIST[0], "password");
  assert.equal(WORDLIST[WORDLIST.length - 1], "trustno1");
  assert.equal(WORDLIST[CANDIDATE_INDEX - 1], "playdohsboys");
  assert.equal(WORDLIST[CANDIDATE_INDEX], "ronscoffee");

  // aircrack-ng alias works the same way.
  const alias = runCommand("aircrack-ng -w wordlist.txt capture-01.cap", state);
  assert.equal(alias.state.cracked, true);
  assert.equal(alias.state.passphraseFound, "playdohsboys");
  assert.equal(alias.state.attempts, 9);
  assert.ok(alias.lines.includes("[+] KEY FOUND! [ playdohsboys ] (candidate 9/22)"));

  // Repeating crack keeps the state and repeats the key-found message.
  const again = runCommand("crack", crack.state);
  assert.equal(again.state.cracked, true);
  assert.equal(again.state.attempts, 9);
  assert.ok(again.lines.includes("[+] KEY FOUND! [ playdohsboys ] (candidate 9/22)"));
  assert.equal(again.lines.filter((l) => l.includes("KEY FOUND")).length, 1);
});

test("check needs both the handshake and the cracked passphrase, then prints the flag", () => {
  const early = runCommand("check", createInitialState());
  assert.equal(early.state.flag, false);
  assert.equal(early.state.steps.flag, false);
  assert.ok(early.lines.includes("[-] target not reached: capture the handshake and crack the passphrase"));

  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("capture", state).state;
  const afterCapture = runCommand("check", state);
  assert.equal(afterCapture.state.flag, false);
  assert.ok(afterCapture.lines.some((l) => l.startsWith("[-] target not reached")));

  const cracked = runCommand("crack", state).state;
  const chk = runCommand("check", cracked);
  assert.equal(chk.state.flag, true);
  assert.equal(chk.state.steps.flag, true);
  assert.deepEqual(chk.state.steps, { scan: true, capture: true, crack: true, flag: true });
  assert.ok(chk.lines.includes(`[+] ${FLAG}`));
  assert.equal(FLAG, "FSOCIETY{handshake_cracked}");
});

test("defend explains the mitigations without changing the flag", () => {
  const res = runCommand("defend", createInitialState());
  assert.equal(res.state.flag, false);
  assert.equal(res.state.cracked, false);
  assert.equal(
    res.lines[0],
    "[+] WPA3-SAE removes the offline-checkable handshake; 802.11w blocks deauth; disable WPS.",
  );
  assert.ok(res.lines.some((l) => l.includes("PMF (802.11w)")));
  assert.ok(res.lines.some((l) => l.includes("WPS")));
});

test("status summarizes the capture state; clear returns the clear flag", () => {
  const initial = runCommand("status", createInitialState());
  assert.ok(initial.lines.some((l) => l.startsWith("network") && l.includes("not scanned")));
  assert.ok(initial.lines.some((l) => l.startsWith("flag") && l.includes("locked")));

  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("capture", state).state;
  const mid = runCommand("status", state);
  assert.ok(mid.lines.some((l) => l.includes("Playdohs Boys") && l.includes("ch 6") && l.includes("02:1A:2B:3C:4D:5E")));
  assert.ok(mid.lines.some((l) => l.startsWith("handshake") && l.includes("captured")));
  assert.ok(mid.lines.some((l) => l.startsWith("passphrase") && l.includes("unknown")));

  state = runCommand("crack", state).state;
  state = runCommand("check", state).state;
  const done = runCommand("status", state);
  assert.ok(done.lines.some((l) => l.includes("playdohsboys")));
  assert.ok(done.lines.some((l) => l.startsWith("flag") && l.includes("captured")));

  const cleared = runCommand("clear", state);
  assert.equal(cleared.clear, true);
  assert.deepEqual(cleared.lines, []);
  assert.equal(cleared.state.flag, true);
});

test("help lists the commands and reset restores a fresh state", () => {
  const help = runCommand("help", createInitialState());
  const text = help.lines.join("\n");
  for (const word of ["scan", "capture", "crack", "defend", "check", "status", "reset", "clear"]) {
    assert.ok(text.includes(word), `help should mention ${word}`);
  }
  const q = runCommand("?", createInitialState());
  assert.deepEqual(q.lines, help.lines);

  let state = runCommand("scan", createInitialState()).state;
  state = runCommand("capture", state).state;
  state = runCommand("crack", state).state;
  state = runCommand("check", state).state;
  assert.equal(state.flag, true);

  const reset = runCommand("reset", state);
  assert.deepEqual(reset.lines, ["[+] Wi-Fi capture state reset"]);
  assert.deepEqual(reset.state, createInitialState());
  assert.equal(reset.state.scanned, false);
  assert.equal(reset.state.captured, false);
  assert.equal(reset.state.cracked, false);
  assert.equal(reset.state.passphraseFound, null);
  assert.equal(reset.state.attempts, 0);
  assert.equal(reset.state.flag, false);
});

test("unknown commands are reported; empty input is a no-op", () => {
  const res = runCommand("rm -rf /", createInitialState());
  assert.equal(res.lines[0], "command not found: rm");
  assert.ok(res.lines[1].includes('"help"'));
  assert.equal(res.state.scanned, false);

  const empty = runCommand("   ", createInitialState());
  assert.deepEqual(empty.lines, []);
  assert.deepEqual(empty.state, createInitialState());
});
