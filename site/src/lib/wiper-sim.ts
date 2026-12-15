/**
 * Pure simulation of the 5/9 wiper lab.
 *
 * Mirrors lab/zer0-day: inspect a scratch directory, encrypt the records while
 * keeping the key, optionally recover, destroy the key so the data becomes
 * unrecoverable, and verify the flag.
 */

export type RecordFile = {
  name: string;
  encrypted: boolean;
  plaintext: string;
};

export type WiperSteps = {
  inspect: boolean;
  encrypt: boolean;
  destroyKey: boolean;
  flag: boolean;
};

export type WiperState = {
  files: RecordFile[];
  keyPresent: boolean;
  flag: boolean;
  steps: WiperSteps;
};

export type WiperResult = {
  lines: string[];
  state: WiperState;
  clear?: boolean;
};

export const KEY_NAME = "key.bin";
export const FLAG = "FSOCIETY{wiper_key_destroyed}";

const PRISTINE_FILES: RecordFile[] = [
  { name: "a.txt", encrypted: false, plaintext: "client data" },
  { name: "b.txt", encrypted: false, plaintext: "ledger" },
];

export function createInitialState(): WiperState {
  return {
    files: PRISTINE_FILES.map((f) => ({ ...f })),
    keyPresent: false,
    flag: false,
    steps: { inspect: false, encrypt: false, destroyKey: false, flag: false },
  };
}

function clone(state: WiperState): WiperState {
  return {
    files: state.files.map((f) => ({ ...f })),
    keyPresent: state.keyPresent,
    flag: state.flag,
    steps: { ...state.steps },
  };
}

export function recordsEncrypted(state: WiperState): boolean {
  return state.files.length > 0 && state.files.every((f) => f.encrypted);
}

/** True while the data can still be read: plaintext, or encrypted with the key still present. */
export function recoverable(state: WiperState): boolean {
  return !recordsEncrypted(state) || state.keyPresent;
}

export function unrecoverable(state: WiperState): boolean {
  return recordsEncrypted(state) && !state.keyPresent;
}

/** Plaintext preview, or a deterministic hex preview for encrypted files. */
export function filePreview(file: RecordFile): string {
  if (!file.encrypted) return `"${file.plaintext}"`;
  return Array.from(file.plaintext)
    .slice(0, 12)
    .map((ch) => (((ch.charCodeAt(0) ^ 0x5a) + 0xa0) & 0xff).toString(16).padStart(2, "0"))
    .join(" ");
}

const helpLines = [
  "Commands",
  "  ls                                         list records/ (plaintext or encrypted, key.bin)",
  "  encrypt                                    encrypt files, keeping records/key.bin (recoverable)",
  "  recover                                    decrypt with records/key.bin while it exists",
  "  destroy-key                                encrypt first if needed, then shred key.bin",
  "  check                                      verify the flag",
  "  status                                     show the scratch disk summary",
  "  reset                                      restore pristine plaintext records",
  "  clear                                      clear this terminal",
  "  python3 wiper.py records [--destroy-key]   same as encrypt / destroy-key",
];

function encryptLines(withHint: boolean): string[] {
  const lines = ["[*] encrypted 2 files in records", "[*] key saved to records/key.bin"];
  if (withHint) lines.push('hint: recovery is possible while the key exists — try "recover"');
  return lines;
}

function doEncrypt(state: WiperState): WiperResult {
  const next = clone(state);
  if (recordsEncrypted(state) && !state.keyPresent) {
    return {
      lines: ["[-] records/ is already encrypted and key.bin is gone — encrypting again cannot bring the plaintext back"],
      state: next,
    };
  }
  for (const f of next.files) f.encrypted = true;
  next.keyPresent = true;
  next.steps.encrypt = true;
  return { lines: encryptLines(true), state: next };
}

function doDestroyKey(state: WiperState): WiperResult {
  const next = clone(state);
  const lines: string[] = [];
  if (!recordsEncrypted(next)) {
    for (const f of next.files) f.encrypted = true;
    lines.push("[*] encrypted 2 files in records");
  }
  next.steps.encrypt = true;
  next.keyPresent = false;
  next.steps.destroyKey = true;
  lines.push("[*] destroying key — data is now unrecoverable");
  lines.push("[+] done. 2 files affected.");
  return { lines, state: next };
}

function doRecover(state: WiperState): WiperResult {
  const next = clone(state);
  if (state.keyPresent) {
    for (const f of next.files) f.encrypted = false;
    return {
      lines: ["[+] decrypted 2 files with records/key.bin — data recovered"],
      state: next,
    };
  }
  if (!recordsEncrypted(state)) {
    return {
      lines: ["[-] nothing to recover — files are already plaintext"],
      state: next,
    };
  }
  return {
    lines: ["[-] key.bin is gone — decryption is impossible (this is a wiper)"],
    state: next,
  };
}

function doLs(state: WiperState): WiperResult {
  const next = clone(state);
  next.steps.inspect = true;
  const lines = ["[*] records/"];
  for (const f of next.files) {
    const status = f.encrypted ? "encrypted" : "plaintext";
    lines.push(`    ${f.name.padEnd(9)} ${status.padEnd(10)} ${filePreview(f)}`);
  }
  if (next.keyPresent) {
    lines.push(`    ${KEY_NAME.padEnd(9)} present`);
  } else if (next.steps.destroyKey) {
    lines.push(`    ${KEY_NAME.padEnd(9)} shredded`);
  } else {
    lines.push(`    ${KEY_NAME.padEnd(9)} absent (no key yet)`);
  }
  return { lines, state: next };
}

export function runCommand(raw: string, state: WiperState): WiperResult {
  const input = raw.trim();
  if (!input) return { lines: [], state: clone(state) };
  const [cmd, ...args] = input.split(/\s+/);
  const verb = cmd.toLowerCase();
  const rest = args.join(" ").toLowerCase();
  const next = clone(state);

  if (verb === "help" || verb === "?") return { lines: helpLines, state: next };
  if (verb === "clear") return { lines: [], state: next, clear: true };

  if (verb === "status") {
    const count = next.files.length;
    return {
      lines: [
        `[*] records/    ${recordsEncrypted(state) ? "encrypted" : "plaintext"} (${count} files)`,
        `[*] key.bin     ${state.keyPresent ? "present" : state.steps.destroyKey ? "shredded" : "absent"}`,
        `[*] recoverable: ${recoverable(state) ? "yes" : "no"}`,
        `[*] flag        ${state.flag ? "captured" : "not captured"}`,
      ],
      state: next,
    };
  }

  if (verb === "reset") {
    return {
      lines: ["[+] scratch records reset to pristine plaintext"],
      state: createInitialState(),
    };
  }

  if (verb === "ls" || verb === "dir") {
    return doLs(state);
  }

  // Accept the real lab invocation as an alias: (python|python3) wiper.py records [--destroy-key]
  if (verb === "python" || verb === "python3") {
    const pyArgs = rest.split(/\s+/).filter(Boolean);
    const [script, target, ...flags] = pyArgs;
    const isWiper = Boolean(script && /(^|\/)wiper\.py$/.test(script));
    const isRecords = target === "records" || target === "records/" || target === "lab/zer0-day/records";
    if (isWiper && isRecords) {
      if (flags.includes("--destroy-key")) return doDestroyKey(state);
      if (flags.length === 0) return doEncrypt(state);
    }
    return {
      lines: ["usage: python3 wiper.py records [--destroy-key]"],
      state: next,
    };
  }

  if (verb === "encrypt") return doEncrypt(state);
  if (verb === "destroy-key" || verb === "destroykey" || verb === "shred-key") return doDestroyKey(state);
  if (verb === "recover" || verb === "decrypt") return doRecover(state);

  if (verb === "check") {
    if (recordsEncrypted(next) && !next.keyPresent) {
      next.flag = true;
      next.steps.flag = true;
      return {
        lines: [
          "[*] records encrypted: true",
          "[*] key.bin present: false",
          `[+] ${FLAG}`,
        ],
        state: next,
      };
    }
    return {
      lines: ["[-] target not reached: encrypt the records and destroy the key"],
      state: next,
    };
  }

  return {
    lines: [`command not found: ${cmd}`, 'type "help" to list commands'],
    state: next,
  };
}
