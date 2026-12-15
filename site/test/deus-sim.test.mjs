import { test } from "node:test";
import assert from "node:assert/strict";

import {
  BENEFICIARY_ID,
  OTP_BY_ACCOUNT,
  TRANSFER_TS,
  beneficiary,
  checkState,
  createInitialState,
  deusAccounts,
  money,
  runCommand,
  totalDrained,
} from "../src/lib/deus-sim.ts";

test("initial ledger matches the lab ledger.json", () => {
  const state = createInitialState();
  assert.equal(deusAccounts(state).length, 5);
  assert.equal(totalDrained(state), 795000000);
  assert.equal(beneficiary(state)?.balance, 0);
  assert.equal(state.flag, false);
  assert.equal(money(275000000), "$275,000,000");
});

test("enumerate lists accounts and phone numbers", () => {
  const res = runCommand("enumerate", createInitialState());
  assert.equal(res.state.steps.enumerate, true);
  assert.ok(res.lines.some((l) => l.includes("deus_zhang") && l.includes("+1-212-555-0101")));
  assert.ok(res.lines.some((l) => l.includes("fsociety_escrow") && l.includes("new beneficiary")));
});

test("transfer sends a 2FA code to the owner's inbox; wrong code is rejected", () => {
  const t = runCommand("transfer deus_zhang fsociety_escrow 275000000", createInitialState());
  assert.equal(t.state.steps.transfer, true);
  assert.equal(t.state.pending?.otp, OTP_BY_ACCOUNT.deus_zhang);
  assert.equal(t.state.inbox.length, 1);
  assert.ok(t.state.inbox[0].text.includes("transfer auth code is 482913"));
  assert.ok(t.lines.some((l) => l.includes("2FA code sent to +1-212-555-0101")));

  const inbox = runCommand("inbox", t.state);
  assert.ok(inbox.lines[0].includes("+1-212-555-0101"));
  assert.ok(inbox.lines[0].includes("482913"));

  const bad = runCommand("confirm 000000", t.state);
  assert.equal(bad.state.pending !== null, true);
  assert.ok(bad.lines.includes("[bank] invalid 2FA code"));
  assert.equal(beneficiary(bad.state)?.balance, 0);
});

test("replaying the intercepted code clears the transfer and writes the audit log", () => {
  let state = runCommand("transfer deus_zhang fsociety_escrow 275000000", createInitialState()).state;
  state = runCommand(`confirm ${OTP_BY_ACCOUNT.deus_zhang}`, state).state;
  assert.equal(state.pending, null);
  assert.equal(state.steps.otp, true);
  assert.equal(deusAccounts(state).find((a) => a.id === "deus_zhang")?.balance, 0);
  assert.equal(beneficiary(state)?.balance, 275000000);
  assert.equal(state.audit.length, 1);
  assert.equal(state.audit[0].ts, TRANSFER_TS);
  assert.equal(state.audit[0].new_beneficiary, true);
  assert.equal(state.inbox.length, 1);
});

test("invalid transfers are rejected", () => {
  const tooMuch = runCommand("transfer deus_zhang fsociety_escrow 999999999", createInitialState());
  assert.ok(tooMuch.lines[0].includes("insufficient funds"));
  assert.equal(tooMuch.state.pending, null);

  const unknown = runCommand("transfer nobody fsociety_escrow 10", createInitialState());
  assert.ok(unknown.lines[0].startsWith("usage:"));

  const fromBeneficiary = runCommand("transfer fsociety_escrow deus_zhang 10", createInitialState());
  assert.ok(fromBeneficiary.lines[0].includes("cannot originate"));
});

test("solve drains every account, locks owners, and check prints the flag", () => {
  let state = runCommand("solve", createInitialState()).state;
  assert.equal(totalDrained(state), 0);
  assert.equal(beneficiary(state)?.balance, 795000000);
  assert.ok(checkState(state).ok);

  const chk = runCommand("check", state);
  assert.equal(chk.state.flag, true);
  assert.equal(chk.state.steps.flag, true);
  assert.ok(chk.lines.includes("[+] FSOCIETY{deus_funds_diverted}"));
  assert.ok(chk.lines.includes("[*] Deus Group drained:  true"));
  assert.ok(!runCommand("check", state).lines.some((l) => l.includes("incomplete")));
});

test("check requires drained, locked, and moved — not just one", () => {
  let state = runCommand("transfer deus_zhang fsociety_escrow 275000000", createInitialState()).state;
  state = runCommand(`confirm ${OTP_BY_ACCOUNT.deus_zhang}`, state).state;
  const chk = runCommand("check", state);
  assert.equal(chk.state.flag, false);
  assert.ok(chk.lines.some((l) => l.includes("incomplete")));
});

test("lock disables access and reset restores the pristine ledger", () => {
  const locked = runCommand("lock deus_price", createInitialState());
  assert.equal(locked.state.steps.lock, true);
  assert.equal(locked.state.accounts.find((a) => a.id === "deus_price")?.accessEnabled, false);

  const solved = runCommand("solve", createInitialState()).state;
  const reset = runCommand("reset", solved);
  assert.equal(reset.state.flag, false);
  assert.equal(totalDrained(reset.state), 795000000);
  assert.equal(beneficiary(reset.state)?.balance, 0);
  assert.equal(reset.state.inbox.length, 0);
  assert.equal(reset.state.audit.length, 0);
});

test("unknown commands are reported", () => {
  const res = runCommand("rm -rf /", createInitialState());
  assert.ok(res.lines[0].startsWith("command not found"));
  assert.equal(BENEFICIARY_ID, "fsociety_escrow");
});
