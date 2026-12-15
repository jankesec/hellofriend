/**
 * Pure simulation of the "hello, friend" Wi-Fi lab.
 *
 * Mirrors lab/hello-friend (manual walkthrough): find the target network,
 * capture the WPA2 4-way handshake, run an offline dictionary attack with the
 * lab wordlist against the PMK/MIC, and verify the flag. No DOM, no imports.
 */

export const TARGET = {
  ssid: "Playdohs Boys",
  bssid: "02:1A:2B:3C:4D:5E",
  channel: 6,
  security: "WPA2-PSK",
} as const;

export const PASSPHRASE = "playdohsboys";
export const CAPTURE_FILE = "capture-01.cap";
export const FLAG = "FSOCIETY{handshake_cracked}";

/**
 * Passphrases from lab/hello-friend/wordlist.txt, in file order.
 * The file has 22 lines: 2 comment lines plus these 20 candidates.
 */
export const WORDLIST: readonly string[] = [
  "password",
  "password123",
  "12345678",
  "qwerty",
  "letmein",
  "coffee123",
  "coffee",
  "playdohs",
  "playdohsboys",
  "ronscoffee",
  "admin",
  "welcome",
  "monkey",
  "iloveyou",
  "sunshine",
  "dragon",
  "football",
  "princess",
  "111111",
  "trustno1",
];

/** 1-based position of the weak passphrase in the lab wordlist. */
export const CANDIDATE_INDEX = WORDLIST.indexOf(PASSPHRASE) + 1;
/** Line count of lab/hello-friend/wordlist.txt (2 comments + 20 passphrases). */
export const WORDLIST_LINES = 22;
export const CANDIDATE_TOTAL = WORDLIST_LINES;

export type HelloSteps = {
  scan: boolean;
  capture: boolean;
  crack: boolean;
  flag: boolean;
};

export type HelloState = {
  scanned: boolean;
  captured: boolean;
  cracked: boolean;
  passphraseFound: string | null;
  attempts: number;
  flag: boolean;
  steps: HelloSteps;
};

export type HelloResult = {
  lines: string[];
  state: HelloState;
  clear?: boolean;
};

export function createInitialState(): HelloState {
  return {
    scanned: false,
    captured: false,
    cracked: false,
    passphraseFound: null,
    attempts: 0,
    flag: false,
    steps: { scan: false, capture: false, crack: false, flag: false },
  };
}

function clone(state: HelloState): HelloState {
  return {
    scanned: state.scanned,
    captured: state.captured,
    cracked: state.cracked,
    passphraseFound: state.passphraseFound,
    attempts: state.attempts,
    flag: state.flag,
    steps: { ...state.steps },
  };
}

const helpLines = [
  "Commands",
  "  scan       discover nearby networks (airodump-ng)",
  "  capture    deauth a client to force a 4-way handshake (aireplay-ng)",
  "  crack      offline dictionary attack on capture-01.cap (aircrack-ng)",
  "  defend     show the controls that stop this attack",
  "  check      verify the captured handshake and recovered passphrase",
  "  status     show the Wi-Fi capture state",
  "  reset      reset the Wi-Fi capture state",
  "  clear      clear this terminal",
];

const defendLines = [
  "[+] WPA3-SAE removes the offline-checkable handshake; 802.11w blocks deauth; disable WPS.",
  "    - WPA3-SAE derives a fresh key per session (Dragonfly), so a captured handshake cannot be tested offline",
  "    - PMF (802.11w) authenticates deauthentication frames, so spoofed deauth churn is rejected",
  "    - disable WPS: PIN and PSK attacks can bypass the passphrase entirely",
  "    - a long, random passphrase (or per-device credentials) makes dictionary attacks useless",
  "    - keep guest Wi-Fi on an isolated VLAN, away from internal devices and data",
];

function keyFoundLines(): string[] {
  return [
    `[+] KEY FOUND! [ ${PASSPHRASE} ] (candidate ${CANDIDATE_INDEX}/${CANDIDATE_TOTAL})`,
    "detector: offline — zero packets on the air after the capture",
  ];
}

export function runCommand(raw: string, state: HelloState): HelloResult {
  const input = raw.trim();
  const next = clone(state);
  if (!input) return { lines: [], state: next };

  const [cmd] = input.split(/\s+/);
  const verb = cmd.toLowerCase();

  if (verb === "help" || verb === "?") return { lines: helpLines, state: next };
  if (verb === "clear") return { lines: [], state: next, clear: true };

  if (verb === "reset") {
    return {
      lines: ["[+] Wi-Fi capture state reset"],
      state: createInitialState(),
    };
  }

  if (verb === "status") {
    const network = state.scanned
      ? `${TARGET.ssid} (${TARGET.bssid}, ch ${TARGET.channel}, ${TARGET.security})`
      : "not scanned";
    const handshake = state.captured ? `captured · EAPOL 4 frames → ${CAPTURE_FILE}` : "not captured";
    const passphrase = state.cracked
      ? `${state.passphraseFound} (candidate ${CANDIDATE_INDEX}/${CANDIDATE_TOTAL})`
      : "unknown";
    const attack = state.cracked
      ? `offline dictionary · wordlist ${CANDIDATE_TOTAL}`
      : state.captured
        ? "handshake ready · offline dictionary not started"
        : "not started";
    return {
      lines: [
        `network     ${network}`,
        `handshake   ${handshake}`,
        `passphrase  ${passphrase}`,
        `attack      ${attack}`,
        `attempts    ${state.attempts}`,
        `flag        ${state.flag ? "captured" : "locked"}`,
      ],
      state: next,
    };
  }

  if (verb === "scan" || verb === "airodump-ng") {
    next.scanned = true;
    next.steps.scan = true;
    return {
      lines: [
        "[*] enabling monitor mode on wlan0 → wlan0mon",
        "[*] scanning 2.4 GHz (channels 1-13) for beacon frames",
        `BSSID ${TARGET.bssid}  channel ${TARGET.channel}  ${TARGET.security}  SSID "${TARGET.ssid}"`,
        'hint: capture the 4-way handshake next — try "capture"',
      ],
      state: next,
    };
  }

  if (verb === "capture" || verb === "aireplay-ng" || verb === "deauth") {
    if (!state.scanned) {
      return { lines: ["[-] scan first to find the target network"], state: next };
    }
    next.captured = true;
    next.steps.capture = true;
    return {
      lines: [
        "[*] sending 5 deauth frames to force a re-handshake",
        `[+] 4-way handshake captured: EAPOL 4 frames → ${CAPTURE_FILE}`,
        'hint: crack the passphrase offline next — try "crack"',
      ],
      state: next,
    };
  }

  if (verb === "crack" || verb === "aircrack-ng") {
    if (!state.captured) {
      return { lines: ["[-] no handshake captured — run capture first"], state: next };
    }
    if (state.cracked) {
      return {
        lines: [
          `[*] ${CAPTURE_FILE} already processed — ${CANDIDATE_TOTAL} candidates`,
          ...keyFoundLines(),
        ],
        state: next,
      };
    }
    next.cracked = true;
    next.passphraseFound = PASSPHRASE;
    next.attempts = CANDIDATE_INDEX;
    next.steps.crack = true;
    return {
      lines: [
        `[*] offline dictionary attack: ${CANDIDATE_TOTAL} candidates, PBKDF2-SHA1 x4096 (PMK) → PTK → MIC check`,
        `[*] deriving PMK for SSID "${TARGET.ssid}" and verifying the EAPOL MIC per candidate`,
        ...keyFoundLines(),
        'hint: run "check" to verify the flag, or "defend" to see what would have stopped this',
      ],
      state: next,
    };
  }

  if (verb === "defend" || verb === "defense") {
    return { lines: defendLines, state: next };
  }

  if (verb === "check") {
    if (state.captured && state.cracked) {
      next.flag = true;
      next.steps.flag = true;
      return {
        lines: [
          `[*] handshake: EAPOL 4 frames from ${CAPTURE_FILE}`,
          `[*] passphrase: ${state.passphraseFound} (candidate ${CANDIDATE_INDEX}/${CANDIDATE_TOTAL})`,
          `[+] ${FLAG}`,
        ],
        state: next,
      };
    }
    return {
      lines: ["[-] target not reached: capture the handshake and crack the passphrase"],
      state: next,
    };
  }

  return {
    lines: [`command not found: ${cmd}`, 'type "help" to list commands'],
    state: next,
  };
}
