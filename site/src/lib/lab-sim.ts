/**
 * Pure simulation of the Steel Mountain Modbus lab.
 *
 * The browser lab (pages/lab/steel-mountain.astro) renders this state and feeds
 * it typed commands; tests exercise the same functions directly.
 */

export type Steps = {
  recon: boolean;
  read: boolean;
  setpoint: boolean;
  fanOff: boolean;
  flag: boolean;
};

export type LabState = {
  /** Holding registers: [0] = setpoint x10, [1] = fan mode. */
  hr: [number, number];
  /** Coils: [0] = fan relay (1 = on). */
  coil: [number];
  /** Room temperature in tenths of a degree Celsius. */
  tempTenths: number;
  /** Flag captured by a successful `check`. */
  flag: boolean;
  steps: Steps;
};

export type CommandResult = {
  lines: string[];
  state: LabState;
  clear?: boolean;
};

export const INITIAL_HR: [number, number] = [220, 1];
export const INITIAL_COIL: [number] = [1];
export const INITIAL_TEMP_TENTHS = 220;

const clone = (state: LabState): LabState => ({
  hr: [state.hr[0], state.hr[1]],
  coil: [state.coil[0]],
  tempTenths: state.tempTenths,
  flag: state.flag,
  steps: { ...state.steps },
});

export function createInitialState(): LabState {
  return {
    hr: [INITIAL_HR[0], INITIAL_HR[1]],
    coil: [INITIAL_COIL[0]],
    tempTenths: INITIAL_TEMP_TENTHS,
    flag: false,
    steps: { recon: false, read: false, setpoint: false, fanOff: false, flag: false },
  };
}

export function formatTemp(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

const hex = (value: number, width: number) =>
  value.toString(16).toUpperCase().padStart(width, "0");

function mbap(txId: number, pdu: number[]): string {
  const length = 1 + pdu.length;
  return [hex(txId, 4), "0000", hex(length, 4), "01", ...pdu.map((b) => hex(b, 2))].join(" ");
}

const helpLines = [
  "Commands",
  "  nmap plc                     discover 502/tcp on the lab network",
  "  modbus read hr <addr> [n]    read holding registers (0 = setpoint, 1 = fan mode)",
  "  modbus read coil <addr>      read a coil (0 = fan relay)",
  "  modbus write hr <addr> <v>   write one holding register (function 0x06)",
  "  modbus write coil <addr> <v> write one coil: 1/on or 0/off (function 0x05)",
  "  check                        run the scenario check and print the flag",
  "  solve                        run the reference solution",
  "  status                       show registers and room state",
  "  reset                        restart the PLC and room simulation",
  "  clear                        clear this terminal",
];

function exception(txId: number, fc: number, code: number): string[] {
  return [`RX  ${mbap(txId, [fc | 0x80, code])}`, `EXCEPTION 0x${hex(code, 2)}: ${code === 2 ? "illegal data address" : "illegal data value"}`];
}

function solveReference(state: LabState): CommandResult {
  const next = clone(state);
  const lines = [`[*] before: setpoint=${formatTemp(next.hr[0])}C fan_mode=${next.hr[1]}`];
  next.hr[0] = 320;
  next.coil[0] = 0;
  next.steps.setpoint = true;
  next.steps.fanOff = true;
  lines.push(`[*] after:  setpoint=${formatTemp(next.hr[0])}C fan=${next.coil[0] ? "on" : "off"}`);
  lines.push("[+] write complete");
  lines.push('next: run "check" to verify the flag');
  return { lines, state: next };
}

function runCheck(state: LabState): CommandResult {
  const next = clone(state);
  const fan = next.coil[0] ? "on" : "off";
  const ok = next.hr[0] === 320 && next.coil[0] === 0;
  const lines = [`[*] setpoint=${formatTemp(next.hr[0])}C fan=${fan}`];
  if (ok) {
    next.flag = true;
    next.steps.flag = true;
    lines.push("[+] FSOCIETY{setpoint_32_fan_off}");
  } else {
    lines.push("[-] target not reached: need setpoint 32.0 C and fan off");
  }
  return { lines, state: next };
}

function describeStatus(state: LabState): string[] {
  const tape = tapeStatus(state.tempTenths);
  return [
    `setpoint   ${formatTemp(state.hr[0])} C   (HR[0] = ${state.hr[0]})`,
    `fan mode   ${state.hr[1]} ${state.hr[1] === 1 ? "(auto)" : ""}   (HR[1] = ${state.hr[1]})`,
    `fan relay  ${state.coil[0] ? "on" : "off"}   (COIL[0] = ${state.coil[0]})`,
    `room temp  ${formatTemp(state.tempTenths)} C`,
    `tapes      ${tape}`,
    `flag       ${state.flag ? "captured" : "not captured"}`,
  ];
}

export function tapeStatus(tempTenths: number): "intact" | "at risk" | "destroyed" {
  if (tempTenths >= 318) return "destroyed";
  if (tempTenths >= 300) return "at risk";
  return "intact";
}

/** Advance the room temperature by one simulation tick (call every 400 ms). */
export function tick(state: LabState): LabState {
  const next = clone(state);
  const target = next.hr[0];
  if (next.tempTenths === target) return next;
  if (next.tempTenths < target) {
    // Fan on: slow movement toward the setpoint. Fan off: the room heats fast.
    const step = next.coil[0] ? 1 : 4;
    next.tempTenths = Math.min(target, next.tempTenths + step);
  } else {
    next.tempTenths = Math.max(target, next.tempTenths - 2);
  }
  return next;
}

export function runCommand(raw: string, state: LabState): CommandResult {
  const input = raw.trim();
  const unchanged: CommandResult = { lines: [], state: clone(state) };
  if (!input) return unchanged;

  const [cmd, ...args] = input.split(/\s+/);
  const verb = cmd.toLowerCase();

  if (verb === "help" || verb === "?") return { lines: helpLines, state: clone(state) };
  if (verb === "clear") return { lines: [], state: clone(state), clear: true };
  if (verb === "status") return { lines: describeStatus(state), state: clone(state) };

  if (verb === "reset" || (verb === "restart" && args[0]?.toLowerCase() === "plc") ||
      (verb === "docker" && args[0] === "compose" && args[1] === "restart" && args[2] === "plc")) {
    const fresh = createInitialState();
    return {
      lines: [
        "[plc] listening on Modbus TCP 0.0.0.0:502 (unit 1)",
        "[plc] setpoint=22.0C fan=on",
        "[+] controller and room reset",
      ],
      state: fresh,
    };
  }

  if (verb === "solve") return solveReference(state);
  if (verb === "check") return runCheck(state);

  const isScan =
    verb === "scan" ||
    (verb === "nmap" && (args.length === 0 || args.some((a) => /plc|502/i.test(a))));
  if (isScan) {
    const next = clone(state);
    next.steps.recon = true;
    return {
      lines: [
        "Nmap scan report for plc (172.18.0.2)",
        "PORT    STATE SERVICE",
        "502/tcp open  modbus",
        "hint: read the registers before you write — modbus read hr 0 2",
      ],
      state: next,
    };
  }

  if (verb === "modbus") return runModbus(args, state, clone(state));

  return {
    lines: [`command not found: ${cmd}`, 'type "help" to list commands'],
    state: clone(state),
  };
}

function runModbus(
  args: string[],
  state: LabState,
  next: LabState,
): CommandResult {
  const [op, rawKind, rawAddr, ...rest] = args;
  const kind = (rawKind ?? "").toLowerCase();
  const addr = Number(rawAddr);

  if (op === "read") {
    if (kind === "hr" || kind === "holding" || kind === "register") {
      if (!Number.isInteger(addr) || addr < 0 || addr > 1) {
        return { lines: exception(1, 3, 2), state: next };
      }
      const count = rest[0] !== undefined ? Number(rest[0]) : 1;
      if (!Number.isInteger(count) || count < 1 || count > 2 || addr + count > 2) {
        return { lines: exception(1, 3, 2), state: next };
      }
      next.steps.read = true;
      const lines = [`TX  ${mbap(1, [0x03, addr >> 8, addr & 0xff, 0, count])}`];
      for (let i = 0; i < count; i++) {
        const value = next.hr[addr + i];
        const note = addr + i === 0 ? ` (${formatTemp(value)} C)` : ` (fan mode: ${value === 1 ? "auto" : "value"})`;
        lines.push(`HR[${addr + i}] = ${value}${note}`);
      }
      return { lines, state: next };
    }
    if (kind === "coil") {
      if (addr !== 0) return { lines: exception(1, 1, 2), state: next };
      next.steps.read = true;
      return {
        lines: [
          `TX  ${mbap(1, [0x01, 0, 0, 0, 1])}`,
          `COIL[0] = ${next.coil[0]} (fan relay: ${next.coil[0] ? "on" : "off"})`,
        ],
        state: next,
      };
    }
    return {
      lines: ["usage: modbus read hr <addr> [count]  |  modbus read coil <addr>"],
      state: next,
    };
  }

  if (op === "write") {
    if (kind === "hr" || kind === "holding" || kind === "register") {
      if (!Number.isInteger(addr) || addr < 0 || addr > 1) {
        return { lines: exception(2, 6, 2), state: next };
      }
      const value = rest[0] !== undefined ? Number(rest[0]) : NaN;
      if (!Number.isInteger(value) || value < 0 || value > 65535) {
        return {
          lines: [`usage: modbus write hr <addr> <0-65535>`, ...exception(2, 6, 3)],
          state: next,
        };
      }
      const valueHi = (value >> 8) & 0xff;
      const valueLo = value & 0xff;
      const frame = mbap(0x0002, [0x06, addr >> 8, addr & 0xff, valueHi, valueLo]);
      next.hr[addr] = value;
      if (addr === 0) next.steps.setpoint = value === 320;
      const note = addr === 0 ? ` (${formatTemp(value)} C)` : ` (fan mode)`;
      return {
        lines: [
          `TX  ${frame}`,
          `RX  ${frame}`,
          `OK  HR[${addr}] = ${value}${note}`,
          "detector: Modbus write single register (function 6) logged",
        ],
        state: next,
      };
    }
    if (kind === "coil") {
      if (addr !== 0) return { lines: exception(2, 5, 2), state: next };
      const raw = (rest[0] ?? "").toLowerCase();
      const on = raw === "1" || raw === "on" || raw === "true";
      const off = raw === "0" || raw === "off" || raw === "false";
      if (!on && !off) {
        return {
          lines: ["usage: modbus write coil <addr> <1|on|0|off>"],
          state: next,
        };
      }
      const value = on ? 1 : 0;
      const frame = mbap(0x0003, [0x05, 0, 0, on ? 0xff : 0x00, 0x00]);
      next.coil[0] = value;
      next.steps.fanOff = value === 0;
      return {
        lines: [
          `TX  ${frame}`,
          `RX  ${frame}`,
          `OK  COIL[0] = ${value} (fan relay: ${value ? "on" : "off"})`,
          "detector: Modbus write single coil (function 5) logged",
        ],
        state: next,
      };
    }
    return {
      lines: [
        "usage: modbus write hr <addr> <0-65535>  |  modbus write coil <addr> <1|on|0|off>",
      ],
      state: next,
    };
  }

  return {
    lines: ["usage: modbus <read|write> <hr|coil> ...  (try: help)"],
    state: next,
  };
}
