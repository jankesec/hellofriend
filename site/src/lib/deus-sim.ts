/**
 * Pure simulation of the Deus Group payment-fraud lab.
 *
 * Mirrors lab/deus-group: enumerate accounts and phone numbers, forge a
 * transfer, read the 2FA code from the owner's SMS inbox, replay it, lock the
 * owners out, and verify the flag.
 */

export type Account = {
  id: string;
  owner: string;
  phone: string;
  balance: number;
  accessEnabled: boolean;
  newBeneficiary: boolean;
};

export type SmsMessage = {
  phone: string;
  account: string;
  text: string;
};

export type AuditEntry = {
  ts: string;
  origin: string;
  beneficiary: string;
  amount: number;
  currency: string;
  reference: string;
  new_beneficiary: boolean;
};

export type Pending = {
  origin: string;
  beneficiary: string;
  amount: number;
  otp: string;
  reference: string;
};

export type DeusSteps = {
  enumerate: boolean;
  transfer: boolean;
  otp: boolean;
  lock: boolean;
  flag: boolean;
};

export type DeusState = {
  accounts: Account[];
  pending: Pending | null;
  inbox: SmsMessage[];
  audit: AuditEntry[];
  steps: DeusSteps;
  flag: boolean;
};

export type DeusResult = {
  lines: string[];
  state: DeusState;
  clear?: boolean;
};

export const TRANSFER_TS = "2026-12-25T03:14:00Z";
export const REFERENCE = "deus-redemption";
export const BENEFICIARY_ID = "fsociety_escrow";
export const OTP_BY_ACCOUNT: Record<string, string> = {
  deus_zhang: "482913",
  deus_price: "731905",
  deus_member_1: "265840",
  deus_member_2: "914277",
  deus_member_3: "580361",
};

const PRISTINE: Account[] = [
  { id: "deus_zhang", owner: "Zhang (Whiterose)", phone: "+1-212-555-0101", balance: 275000000, accessEnabled: true, newBeneficiary: false },
  { id: "deus_price", owner: "Phillip Price", phone: "+1-212-555-0102", balance: 210000000, accessEnabled: true, newBeneficiary: false },
  { id: "deus_member_1", owner: "Deus Member #1", phone: "+1-212-555-0103", balance: 140000000, accessEnabled: true, newBeneficiary: false },
  { id: "deus_member_2", owner: "Deus Member #2", phone: "+1-212-555-0104", balance: 98000000, accessEnabled: true, newBeneficiary: false },
  { id: "deus_member_3", owner: "Deus Member #3", phone: "+1-212-555-0105", balance: 72000000, accessEnabled: true, newBeneficiary: false },
  { id: "fsociety_escrow", owner: "fsociety (attacker beneficiary)", phone: "+1-917-555-9999", balance: 0, accessEnabled: true, newBeneficiary: true },
];

export function createInitialState(): DeusState {
  return {
    accounts: PRISTINE.map((a) => ({ ...a })),
    pending: null,
    inbox: [],
    audit: [],
    steps: { enumerate: false, transfer: false, otp: false, lock: false, flag: false },
    flag: false,
  };
}

const clone = (state: DeusState): DeusState => ({
  accounts: state.accounts.map((a) => ({ ...a })),
  pending: state.pending ? { ...state.pending } : null,
  inbox: state.inbox.map((m) => ({ ...m })),
  audit: state.audit.map((a) => ({ ...a })),
  steps: { ...state.steps },
  flag: state.flag,
});

export function money(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

const find = (state: DeusState, id: string) => state.accounts.find((a) => a.id === id);

export function deusAccounts(state: DeusState): Account[] {
  return state.accounts.filter((a) => !a.newBeneficiary);
}

export function beneficiary(state: DeusState): Account | undefined {
  return find(state, BENEFICIARY_ID);
}

export function totalDrained(state: DeusState): number {
  return deusAccounts(state).reduce((sum, a) => sum + a.balance, 0);
}

export function checkState(state: DeusState): { drained: boolean; lockedOut: boolean; moved: boolean; ok: boolean } {
  const owners = deusAccounts(state);
  const ben = beneficiary(state);
  const drained = owners.every((a) => a.balance === 0);
  const lockedOut = owners.every((a) => !a.accessEnabled);
  const moved = Boolean(ben && ben.balance > 0);
  return { drained, lockedOut, moved, ok: drained && lockedOut && moved };
}

const helpLines = [
  "Commands",
  "  enumerate                        list accounts and phone numbers (T1078)",
  "  transfer <from> <to> <amount>    forge a payment instruction (T1565); bank sends a 2FA code",
  "  inbox                            read the owner's intercepted SMS inbox (T1111)",
  "  confirm <code>                   replay the intercepted code to clear the transfer (CWE-294)",
  "  lock <account>                   remove the owner's access (T1531)",
  "  audit                            show payments.log entries",
  "  check                            verify the heist and print the flag",
  "  solve                            run the reference solution for every account",
  "  reset                            restore the pristine ledger",
  "  clear                            clear this terminal",
];

function doEnumerate(state: DeusState): string[] {
  const lines = ["[*] Cyprus National Bank accounts and phone numbers"];
  for (const a of state.accounts) {
    const tag = a.newBeneficiary
      ? "new beneficiary"
      : a.accessEnabled
        ? "open"
        : "locked";
    lines.push(`    ${a.id.padEnd(15)} ${a.phone.padEnd(16)} ${money(a.balance).padStart(13)}  ${tag}`);
  }
  return lines;
}

function executeTransfer(
  next: DeusState,
  origin: Account,
  beneficiaryId: string,
  amount: number,
  otp: string,
): AuditEntry {
  const ben = find(next, beneficiaryId)!;
  origin.balance -= amount;
  ben.balance += amount;
  const entry: AuditEntry = {
    ts: TRANSFER_TS,
    origin: origin.id,
    beneficiary: beneficiaryId,
    amount,
    currency: "USD",
    reference: REFERENCE,
    new_beneficiary: ben.newBeneficiary,
  };
  next.audit.push(entry);
  next.inbox.push({
    phone: origin.phone,
    account: origin.id,
    text: `Cyprus National Bank: transfer auth code is ${otp} (ref ${REFERENCE}). Do not share this code.`,
  });
  return entry;
}

function doSolve(state: DeusState): DeusResult {
  const next = clone(state);
  const lines = ["[*] enumerating Cyprus National Bank accounts and phone numbers"];
  const owners = deusAccounts(next);
  const ben = beneficiary(next)!;
  for (const a of owners) {
    lines.push(`    ${a.id.padEnd(15)} ${a.phone.padEnd(16)} ${money(a.balance).padStart(13)}`);
  }
  lines.push(`[*] initiating transfers at ${TRANSFER_TS} (off-hours) ...`);
  let total = 0;
  for (const a of owners) {
    if (a.balance > 0 && a.accessEnabled) {
      const amount = a.balance;
      const otp = OTP_BY_ACCOUNT[a.id] ?? "000000";
      executeTransfer(next, a, ben.id, amount, otp);
      total += amount;
      lines.push(`    moved ${money(amount).padStart(13)}  ${a.id} -> ${ben.id}`);
    }
  }
  lines.push("[*] removing access for the Deus Group owners");
  for (const a of owners) a.accessEnabled = false;
  next.pending = null;
  next.steps.enumerate = true;
  next.steps.transfer = true;
  next.steps.otp = true;
  next.steps.lock = true;
  lines.push(`[+] diverted ${money(total)} to ${ben.id}`);
  lines.push("[+] attack complete — run check to verify");
  return { lines, state: next };
}

export function runCommand(raw: string, state: DeusState): DeusResult {
  const input = raw.trim();
  if (!input) return { lines: [], state: clone(state) };
  const [cmd, ...args] = input.split(/\s+/);
  const verb = cmd.toLowerCase();
  const next = clone(state);

  if (verb === "help" || verb === "?") return { lines: helpLines, state: next };
  if (verb === "clear") return { lines: [], state: next, clear: true };

  if (verb === "status") {
    const chk = checkState(state);
    return {
      lines: [
        `beneficiary  ${money(beneficiary(state)?.balance ?? 0)}`,
        `Deus Group   ${money(totalDrained(state))} remaining across ${deusAccounts(state).length} accounts`,
        `drained=${chk.drained} locked=${chk.lockedOut}`,
        `pending 2FA  ${state.pending ? "yes — read it with inbox" : "none"}`,
        `flag         ${state.flag ? "captured" : "not captured"}`,
      ],
      state: next,
    };
  }

  if (verb === "reset") {
    return {
      lines: ["[+] ledger, sms/ and payments.log reset to pristine state"],
      state: createInitialState(),
    };
  }

  if (verb === "enumerate" || verb === "recon" || verb === "ls") {
    next.steps.enumerate = true;
    return { lines: doEnumerate(next), state: next };
  }

  if (verb === "inbox" || verb === "sms") {
    if (state.inbox.length === 0) {
      return { lines: ["(SMS inbox is empty — forge a transfer first with: transfer deus_zhang fsociety_escrow 275000000)"], state: next };
    }
    return {
      lines: state.inbox.map(
        (m) => `to ${m.phone} (${m.account}): ${m.text}`,
      ),
      state: next,
    };
  }

  if (verb === "transfer") {
    if (state.pending) {
      return {
        lines: ["a transfer is already awaiting its 2FA code — read it with inbox, then confirm <code>"],
        state: next,
      };
    }
    const [from, to, rawAmount] = args;
    const origin = from ? find(next, from) : undefined;
    const ben = to ? find(next, to) : undefined;
    const amount = Number((rawAmount ?? "").replace(/[$,]/g, ""));
    if (!origin || !ben || !Number.isInteger(amount) || amount <= 0) {
      return {
        lines: [
          "usage: transfer <from> <to> <amount>",
          "example: transfer deus_zhang fsociety_escrow 275000000",
        ],
        state: next,
      };
    }
    if (!origin.accessEnabled) {
      return { lines: [`[bank] rejected: origin account disabled (${origin.id})`], state: next };
    }
    if (origin.newBeneficiary) {
      return { lines: [`[bank] rejected: ${origin.id} cannot originate a transfer`], state: next };
    }
    if (amount > origin.balance) {
      return { lines: [`[bank] rejected: insufficient funds (balance ${money(origin.balance)})`], state: next };
    }
    const otp = OTP_BY_ACCOUNT[origin.id] ?? "000000";
    next.pending = { origin: origin.id, beneficiary: ben.id, amount, otp, reference: REFERENCE };
    next.inbox.push({
      phone: origin.phone,
      account: origin.id,
      text: `Cyprus National Bank: transfer auth code is ${otp} (ref ${REFERENCE}). Do not share this code.`,
    });
    next.steps.transfer = true;
    return {
      lines: [
        `[bank] transfer request: ${origin.id} -> ${ben.id} ${money(amount)} (${TRANSFER_TS}, off-hours)`,
        `[bank] 2FA code sent to ${origin.phone}`,
        'hint: read the owner\'s SMS inbox with "inbox", then "confirm <code>"',
      ],
      state: next,
    };
  }

  if (verb === "confirm" || verb === "otp") {
    const code = args[0] ?? "";
    const pending = state.pending;
    if (!pending) {
      return { lines: ["no transfer is awaiting a 2FA code — start one with: transfer deus_zhang fsociety_escrow 275000000"], state: next };
    }
    if (code !== pending.otp) {
      return { lines: ["[bank] invalid 2FA code"], state: next };
    }
    const origin = find(next, pending.origin)!;
    const ben = find(next, pending.beneficiary)!;
    origin.balance -= pending.amount;
    ben.balance += pending.amount;
    const entry: AuditEntry = {
      ts: TRANSFER_TS,
      origin: origin.id,
      beneficiary: pending.beneficiary,
      amount: pending.amount,
      currency: "USD",
      reference: REFERENCE,
      new_beneficiary: ben.newBeneficiary,
    };
    next.audit.push(entry);
    next.pending = null;
    next.steps.otp = true;
    return {
      lines: [
        `[bank] code accepted — transferred ${money(pending.amount)} to ${pending.beneficiary}`,
        `audit: ${JSON.stringify(entry)}`,
        "detector: new beneficiary · high value · off-hours (03:14 UTC)",
      ],
      state: next,
    };
  }

  if (verb === "lock" || verb === "disable") {
    const target = args[0] ? find(next, args[0]) : undefined;
    if (!target) {
      return { lines: ["usage: lock <account>   (try: enumerate)"], state: next };
    }
    target.accessEnabled = false;
    next.steps.lock = true;
    return { lines: [`[bank] access removed for ${target.id}`], state: next };
  }

  if (verb === "audit" || verb === "payments.log" || verb === "log") {
    if (state.audit.length === 0) {
      return { lines: ["(payments.log is empty)"], state: next };
    }
    return { lines: state.audit.map((a) => JSON.stringify(a)), state: next };
  }

  if (verb === "check") {
    const chk = checkState(next);
    const lines = [
      `[*] beneficiary balance: ${money(beneficiary(next)?.balance ?? 0)}`,
      `[*] Deus Group drained:  ${chk.drained}`,
      `[*] owners locked out:   ${chk.lockedOut}`,
    ];
    if (chk.ok) {
      next.flag = true;
      next.steps.flag = true;
      lines.push("[+] FSOCIETY{deus_funds_diverted}");
    } else {
      lines.push("[-] heist incomplete — drain every account with a valid 2FA code and lock the owners");
    }
    return { lines, state: next };
  }

  if (verb === "solve") return doSolve(state);

  return {
    lines: [`command not found: ${cmd}`, 'type "help" to list commands'],
    state: next,
  };
}
