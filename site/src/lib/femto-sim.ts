/**
 * Pure simulation of the femtocell / IMSI catcher browser lab.
 *
 * Mirrors lab/femtocell: passively scan GSM900 for cells, inspect the
 * broadcast fields of a legitimate tower and a rogue base station, flag the
 * rogue cell, and verify the flag. Receive-only — transmitting is refused.
 */

export type CellKind = "legit" | "rogue";

export type FemtoCell = {
  kind: CellKind;
  id: number;
  arfcn: number;
  freqMhz: number;
  mcc: number;
  mnc: number;
  lac: number;
  cellId: number;
  cipher: string;
  neighbors: number[];
  verdict: string;
  score: number;
  tells: string[];
};

export type FemtoSteps = {
  scan: boolean;
  inspectLegit: boolean;
  inspectRogue: boolean;
  flag: boolean;
};

export type FemtoState = {
  scanned: boolean;
  inspected: { legit: boolean; rogue: boolean };
  serving: CellKind | null;
  flagged: boolean;
  flag: boolean;
  steps: FemtoSteps;
};

export type FemtoResult = {
  lines: string[];
  state: FemtoState;
  clear?: boolean;
};

export const FLAG = "FSOCIETY{imsi_catcher_identified}";

export const LEGIT_CELL: FemtoCell = {
  kind: "legit",
  id: 42,
  arfcn: 25,
  freqMhz: 939.4,
  mcc: 262,
  mnc: 2,
  lac: 1001,
  cellId: 42,
  cipher: "A5/3",
  neighbors: [34, 40, 51],
  verdict: "legitimate: LAC/Cell ID in operator inventory, neighbors advertised, cipher A5/3",
  score: 0,
  tells: [],
};

export const ROGUE_CELL: FemtoCell = {
  kind: "rogue",
  id: 77777,
  arfcn: 34,
  freqMhz: 941.2,
  mcc: 262,
  mnc: 2,
  lac: 9999,
  cellId: 77777,
  cipher: "A5/0",
  neighbors: [],
  verdict: "likely rogue base station / IMSI catcher",
  score: 90,
  tells: [
    "LAC 9999 not in operator inventory",
    "Cell ID 77777 not in operator inventory",
    "neighbor list empty",
    "cipher A5/0 (no encryption)",
  ],
};

export const CELLS: FemtoCell[] = [LEGIT_CELL, ROGUE_CELL];

export function createInitialState(): FemtoState {
  return {
    scanned: false,
    inspected: { legit: false, rogue: false },
    serving: null,
    flagged: false,
    flag: false,
    steps: { scan: false, inspectLegit: false, inspectRogue: false, flag: false },
  };
}

const clone = (state: FemtoState): FemtoState => ({
  scanned: state.scanned,
  inspected: { ...state.inspected },
  serving: state.serving,
  flagged: state.flagged,
  flag: state.flag,
  steps: { ...state.steps },
});

const SCAN_HINT = "[-] scan first (passive receive only — grgsm_scanner -b GSM900)";
const TX_REFUSAL =
  "[-] this lab is passive receive only — transmitting on licensed spectrum is out of scope";
const NO_SUCH_CELL = "no such cell — try inspect 42 or inspect 77777";

const freqLabel = (cell: FemtoCell): string => `${cell.freqMhz.toFixed(1)}M`;
const neighborLabel = (cell: FemtoCell): string =>
  cell.neighbors.length > 0 ? `ARFCN ${cell.neighbors.join(", ")}` : "none";

const helpLines = [
  "Commands",
  "  scan                         passively list GSM900 cells (grgsm_scanner -b GSM900)",
  "  inspect <cell id>            decode a cell's broadcast fields (42 or 77777)",
  "  flag <cell id>               report a cell as a rogue base station (alias: report)",
  "  check                        verify the report and print the flag",
  "  status                       show radio and inspection state",
  "  reset                        reset the radio state",
  "  clear                        clear this terminal",
];

function doScan(next: FemtoState): string[] {
  next.scanned = true;
  next.steps.scan = true;
  const lines = ["[*] grgsm_scanner -b GSM900 (passive receive only)"];
  for (const cell of CELLS) {
    lines.push(
      `ARFCN: ${cell.arfcn}  Freq: ${freqLabel(cell)}  Cell ID: ${cell.cellId}  LAC: ${cell.lac}  Cipher: ${cell.cipher}  Neighbors: ${cell.neighbors.length}`,
    );
  }
  lines.push("hint: inspect 42 and inspect 77777 — one of these is a rogue base station");
  return lines;
}

function doInspect(next: FemtoState, cell: FemtoCell): string[] {
  const lines = [
    `[*] inspecting Cell ID ${cell.cellId}`,
    `    ARFCN: ${cell.arfcn}  Freq: ${freqLabel(cell)}`,
    `    MCC: ${cell.mcc}  MNC: ${String(cell.mnc).padStart(2, "0")}  LAC: ${cell.lac}  Cell ID: ${cell.cellId}`,
    `    Cipher: ${cell.cipher}  Neighbors: ${neighborLabel(cell)}`,
  ];
  if (cell.kind === "legit") {
    next.inspected.legit = true;
    next.steps.inspectLegit = true;
    next.serving = "legit";
    lines.push(`[+] ${cell.verdict}`);
    lines.push(`    risk score: ${cell.score}/100`);
  } else {
    next.inspected.rogue = true;
    next.steps.inspectRogue = true;
    next.serving = "rogue";
    lines.push("    tells:");
    for (const tell of cell.tells) lines.push(`      - ${tell}`);
    lines.push(`[!] likely IMSI catcher / rogue base station (score ${cell.score}/100)`);
    lines.push(`    verdict: ${cell.verdict}`);
  }
  return lines;
}

export function runCommand(raw: string, state: FemtoState): FemtoResult {
  const input = raw.trim();
  if (!input) return { lines: [], state: clone(state) };
  const [cmd, ...args] = input.split(/\s+/);
  const verb = cmd.toLowerCase();
  const arg = (args[0] ?? "").toLowerCase();
  const next = clone(state);

  if (verb === "help" || verb === "?") return { lines: helpLines, state: next };
  if (verb === "clear") return { lines: [], state: next, clear: true };

  if (verb === "scan" || verb === "grgsm_scanner") {
    return { lines: doScan(next), state: next };
  }

  if (verb === "inspect") {
    if (!state.scanned) return { lines: [SCAN_HINT], state: next };
    if (arg === "42" || arg === "legit") return { lines: doInspect(next, LEGIT_CELL), state: next };
    if (arg === "77777" || arg === "rogue") return { lines: doInspect(next, ROGUE_CELL), state: next };
    return { lines: [NO_SUCH_CELL], state: next };
  }

  if (verb === "flag" || verb === "report") {
    if (!state.scanned) return { lines: [SCAN_HINT], state: next };
    if (arg === "42" || arg === "legit") {
      return {
        lines: ["[-] Cell ID 42 looks legitimate (in inventory, neighbors present, A5/3)"],
        state: next,
      };
    }
    if (arg === "77777" || arg === "rogue") {
      if (!state.inspected.rogue) {
        return { lines: ["[-] inspect the cells first"], state: next };
      }
      next.flagged = true;
      next.steps.flag = true;
      return {
        lines: ["[+] rogue cell flagged: Cell ID 77777 (LAC 9999, A5/0, no neighbors)"],
        state: next,
      };
    }
    return { lines: [NO_SUCH_CELL], state: next };
  }

  if (verb === "check") {
    if (state.flagged) {
      next.flag = true;
      next.steps.flag = true;
      return {
        lines: ["[*] rogue cell identified: 77777", `[+] ${FLAG}`],
        state: next,
      };
    }
    return { lines: ["[-] target not reached: find and flag the rogue cell"], state: next };
  }

  if (verb === "tx" || verb === "transmit") {
    return { lines: [TX_REFUSAL], state: next };
  }

  if (verb === "status") {
    const serving =
      state.serving === "legit"
        ? "Cell ID 42"
        : state.serving === "rogue"
          ? "Cell ID 77777"
          : "none";
    return {
      lines: [
        "[*] radio status",
        `    scanned: ${state.scanned ? "yes" : "no"}`,
        `    serving: ${serving}`,
        `    inspected: 42=${state.inspected.legit ? "yes" : "no"} 77777=${state.inspected.rogue ? "yes" : "no"}`,
        `    flagged: ${state.flagged ? "yes" : "no"}`,
        `    flag: ${state.flag ? "captured" : "not captured"}`,
      ],
      state: next,
    };
  }

  if (verb === "reset") {
    return { lines: ["[+] radio state reset"], state: createInitialState() };
  }

  return { lines: [`command not found: ${cmd}`], state: next };
}
