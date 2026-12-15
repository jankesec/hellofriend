#!/usr/bin/env node
/**
 * hello, show casefiles, techniques, and labs from one place.
 * Zero dependencies; runs on Node 22+ via native type stripping.
 */
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeStats,
  filterEpisodes,
  findEpisode,
  formatRow,
  idColumnWidth,
  labKind,
  labRecord,
  parseArgs,
  serializeEpisode,
  serializeEpisodes,
  verifyEpisodes,
  type Database,
  type Episode,
  type Reference,
} from "./core.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DB_PATH = join(ROOT, "data", "episodes.json");

const db: Database = JSON.parse(readFileSync(DB_PATH, "utf8"));

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: number, text: string) =>
  color ? `\x1b[${code}m${text}\x1b[0m` : text;
const bold = (t: string) => paint(1, t);
const dim = (t: string) => paint(2, t);
const green = (t: string) => paint(92, t);
const yellow = (t: string) => paint(93, t);
const red = (t: string) => paint(91, t);

function wrap(text: string, width = 78): string {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > width) {
      lines.push(line.trim());
      line = word;
    } else {
      line += " " + word;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.join("\n");
}

function statusBadge(status: Episode["status"]): string {
  return status === "published" ? green("published") : yellow("draft");
}

function refText(r: Reference): string {
  return typeof r === "string" ? r : `${r.title}, ${r.url}`;
}

function printJson(value: unknown): void {
  console.log(JSON.stringify(value, null, 2));
}

function list(args: string[], json: boolean): void {
  const episodes = args[0] ? filterEpisodes(db.episodes, args[0]) : db.episodes;

  if (json) {
    printJson(serializeEpisodes(episodes));
    return;
  }

  const idWidth = idColumnWidth(episodes);
  console.log(bold("ID".padEnd(idWidth)) + "  SEASON  STATUS     TITLE");
  for (const ep of episodes) {
    const badge =
      ep.status === "published" ? (t: string) => green(t) : (t: string) => yellow(t);
    console.log(formatRow(ep, idWidth, badge));
  }
  if (args[0] && episodes.length === 0) {
    console.log(dim(`No casefiles match "${args[0]}".`));
  }
  console.log(
    dim(`\n${episodes.length} records · updated ${db.updated} · data/episodes.json`),
  );
}

function show(id: string, json: boolean): number {
  const ep = findEpisode(db.episodes, id);
  if (!ep) return notFound(id);

  if (json) {
    printJson(serializeEpisode(ep));
    return 0;
  }

  console.log();
  console.log(
    `${bold(ep.title)}  ${dim(`S${ep.season}${ep.episode ? " · " + ep.episode : ""}`)}  ${statusBadge(ep.status)}`,
  );
  console.log(bold(ep.subtitle));
  console.log();
  console.log(wrap(ep.summary));
  console.log();

  console.log(bold("Techniques"));
  for (const t of ep.techniques) {
    console.log(`  ${green(t.attck.padEnd(8))} ${t.name} ${dim(`(${t.tactic})`)}`);
  }
  console.log();

  if (ep.lab) {
    console.log(bold("Lab"));
    console.log(`  ${ep.lab.path}  ${dim(`${labKind(ep.lab)} · ${ep.lab.difficulty} · ${ep.lab.duration}`)}`);
    const kind = labKind(ep.lab);
    console.log(
      dim(
        kind === "docker"
          ? `  start: hello lab ${ep.id} --up`
          : kind === "local"
            ? `  start: cd ${ep.lab.path} && ${ep.lab.entry}`
            : `  guide: ${ep.walkthrough ?? ep.lab.path + "/README.md"}`,
      ),
    );
    console.log();
  }

  if (ep.article) {
    console.log(bold("Write-up"));
    console.log(`  ${ep.article}`);
    console.log();
  }

  if (ep.walkthrough) {
    console.log(bold("Walkthrough"));
    console.log(`  ${ep.walkthrough}`);
    console.log();
  }

  if (ep.detections.length > 0) {
    console.log(bold("Detection rules"));
    for (const d of ep.detections) console.log(`  ${d}`);
    console.log();
  }

  if (ep.references.length > 0) {
    console.log(bold("References"));
    for (const r of ep.references) console.log(`  ${refText(r)}`);
    console.log();
  }

  return 0;
}

function notFound(id: string): number {
  console.error(red(`Casefile not found: ${id}`));
  console.error(dim("Available records: hello list"));
  return 1;
}

function run(command: string, args: string[], cwd: string): number {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error) {
    console.error(red(`Could not run: ${command}`));
    console.error(dim("Is Docker installed and running?"));
    return 1;
  }
  return result.status ?? 1;
}

function runShell(command: string, cwd: string): number {
  const result = spawnSync("sh", ["-c", command], { cwd, stdio: "inherit" });
  if (result.error) {
    console.error(red(`Could not run: ${command}`));
    return 1;
  }
  return result.status ?? 1;
}

function noCommand(id: string, flag: string, what: string): number {
  console.error(red(`Lab ${id} declares no ${what} command (--${flag}).`));
  return 1;
}

function runCaptured(
  command: string,
  cwd: string,
): { ok: boolean; exitCode: number; output: string } {
  const result = spawnSync("sh", ["-c", command], { cwd, encoding: "utf8" });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trimEnd();
  return {
    ok: !result.error && result.status === 0,
    exitCode: result.status ?? (result.error ? 127 : 1),
    output,
  };
}

function lab(id: string, flags: string[], json: boolean): number {
  const ep = findEpisode(db.episodes, id);
  if (!ep) return notFound(id);
  if (!ep.lab) {
    console.log(yellow(`No lab for ${ep.title} yet.`));
    console.log(dim("Roadmap: README.md"));
    return 0;
  }

  const labDir = join(ROOT, ep.lab.path);
  if (!existsSync(labDir)) {
    console.error(red(`Lab directory missing: ${ep.lab.path}`));
    return 1;
  }

  const kind = labKind(ep.lab);

  if (json && !flags.includes("--up") && !flags.includes("--down") && !flags.includes("--reset")) {
    if (flags.includes("--check")) {
      if (!ep.lab.check) {
        printJson({ id: ep.id, command: null, ok: false, exitCode: 1, output: "", error: "no check command" });
        return 1;
      }
      const result = runCaptured(ep.lab.check, labDir);
      printJson({ id: ep.id, command: ep.lab.check, ...result });
      return result.ok ? 0 : 1;
    }
    printJson(labRecord(ep));
    return 0;
  }

  if (kind === "walkthrough") {
    const guide = ep.walkthrough ?? `${ep.lab.path}/README.md`;
    if (flags.includes("--check")) return noCommand(ep.id, "check", "check");
    if (flags.includes("--reset")) return noCommand(ep.id, "reset", "reset");
    console.log();
    console.log(`${bold(ep.title)} ${dim("· walkthrough lab")}`);
    console.log(`  path      : ${ep.lab.path}`);
    console.log(`  difficulty: ${ep.lab.difficulty}`);
    console.log(`  duration  : ${ep.lab.duration}`);
    console.log(`  guide     : ${guide}`);
    console.log(`  first step: ${ep.lab.entry}`);
    console.log(`  browser   : /lab/${ep.id}/ (on the hellofriend site, EN + TR)`);
    console.log();
    return 0;
  }

  if (kind === "local") {
    if (flags.includes("--up")) {
      console.log(dim(`$ ${ep.lab.entry}  (${ep.lab.path})`));
      return runShell(ep.lab.entry, labDir);
    }
    if (flags.includes("--check")) {
      if (!ep.lab.check) return noCommand(ep.id, "check", "check");
      console.log(dim(`$ ${ep.lab.check}  (${ep.lab.path})`));
      return runShell(ep.lab.check, labDir);
    }
    if (flags.includes("--reset")) {
      if (!ep.lab.reset) return noCommand(ep.id, "reset", "reset");
      console.log(dim(`$ ${ep.lab.reset}  (${ep.lab.path})`));
      return runShell(ep.lab.reset, labDir);
    }
    console.log();
    console.log(`${bold(ep.title)} ${dim("· local lab")}`);
    console.log(`  path      : ${ep.lab.path}`);
    console.log(`  difficulty: ${ep.lab.difficulty}`);
    console.log(`  duration  : ${ep.lab.duration}`);
    console.log(`  attack    : hello lab ${ep.id} --up`);
    console.log(`  check     : hello lab ${ep.id} --check`);
    if (ep.lab.reset) console.log(`  reset     : hello lab ${ep.id} --reset`);
    console.log();
    return 0;
  }

  if (flags.includes("--up")) {
    console.log(dim(`$ docker compose up -d --build  (${ep.lab.path})`));
    const code = run("docker", ["compose", "up", "-d", "--build"], labDir);
    if (code !== 0) return code;
    console.log();
    console.log(green("Lab ready."));
    console.log(`  target : ${ep.lab.path}`);
    console.log(`  enter  : docker compose exec attacker bash`);
    console.log(`  check  : hello lab ${ep.id} --check`);
    console.log(dim(`  down   : hello lab ${ep.id} --down`));
    return 0;
  }

  if (flags.includes("--down")) {
    console.log(dim(`$ docker compose down  (${ep.lab.path})`));
    return run("docker", ["compose", "down"], labDir);
  }

  if (flags.includes("--check")) {
    if (!ep.lab.check) return noCommand(ep.id, "check", "check");
    console.log(dim(`$ ${ep.lab.check}  (${ep.lab.path})`));
    return runShell(ep.lab.check, labDir);
  }

  console.log();
  console.log(`${bold(ep.title)} ${dim("· docker lab")}`);
  console.log(`  path      : ${ep.lab.path}`);
  console.log(`  difficulty: ${ep.lab.difficulty}`);
  console.log(`  duration  : ${ep.lab.duration}`);
  console.log(`  start     : hello lab ${ep.id} --up`);
  console.log(`  check     : hello lab ${ep.id} --check`);
  console.log(`  down      : hello lab ${ep.id} --down`);
  console.log();
  return 0;
}

function parseFrontmatter(path: string): {
  verified?: string;
  verifiedDate?: string;
  attack: string[];
} | null {
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return null;
  const fm = match[1];
  const verified = /^verified:\s*(true|false)\s*$/m.exec(fm)?.[1];
  const verifiedDate = /^verifiedDate:\s*"?([^"\n]+)"?\s*$/m.exec(fm)?.[1];
  const attackRaw = /^attack:\s*\[([^\]]*)\]/m.exec(fm)?.[1];
  const attack = attackRaw
    ? attackRaw
        .split(",")
        .map((value) => value.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean)
    : [];
  return { verified, verifiedDate, attack };
}

function verify(json = false): number {
  const results = verifyEpisodes(db.episodes, {
    exists: (path) => existsSync(join(ROOT, path)),
  });
  for (let index = 0; index < results.length; index++) {
    const ep = db.episodes[index];
    const result = results[index];
    if (!ep.article) continue;
    const fm = parseFrontmatter(join(ROOT, ep.article));
    if (!fm) {
      result.checks.push({ name: "casefile", ok: false, detail: "cannot read frontmatter" });
      result.ok = false;
      continue;
    }
    result.checks.push({
      name: "casefile:verified",
      ok: fm.verified === String(ep.verified === true),
      detail: `frontmatter=${fm.verified ?? "?"} json=${ep.verified === true}`,
    });
    if (ep.verifiedDate) {
      result.checks.push({
        name: "casefile:verifiedDate",
        ok: fm.verifiedDate === ep.verifiedDate,
        detail: `frontmatter=${fm.verifiedDate ?? "?"} json=${ep.verifiedDate}`,
      });
    }
    const jsonAttack = ep.techniques.map((t) => t.attck).sort();
    const fmAttack = fm.attack.slice().sort();
    result.checks.push({
      name: "casefile:attack",
      ok: JSON.stringify(jsonAttack) === JSON.stringify(fmAttack),
      detail: `frontmatter=[${fmAttack.join(",")}] json=[${jsonAttack.join(",")}]`,
    });
    result.ok = result.checks.every((check) => check.ok);
  }
  const idWidth = idColumnWidth(db.episodes);
  const failures = results.filter((result) => !result.ok);

  if (json) {
    printJson(
      results.map((result) => ({
        id: result.id,
        ok: result.ok,
        checks: result.checks,
      })),
    );
    return failures.length > 0 ? 1 : 0;
  }

  console.log(bold("ID".padEnd(idWidth)) + "  RESULT  CHECKS");
  for (const result of results) {
    const checks = `${result.checks.length} checked`;
    console.log(
      `${result.id.padEnd(idWidth)}  ${result.ok ? green("PASS") : red("FAIL")}    ${dim(checks)}`,
    );
    for (const check of result.checks) {
      if (check.ok) continue;
      console.log(`  ${red("×")} ${check.name}: ${check.detail}`);
    }
  }

  console.log();
  console.log(
    `${results.length - failures.length} passed · ${failures.length} failed`,
  );
  return failures.length > 0 ? 1 : 0;
}

function stats(): void {
  const counts = computeStats(db.episodes);
  const rows: Array<[string, number]> = [
    ["casefiles", counts.casefiles],
    ["published", counts.published],
    ["drafts", counts.drafts],
    ["techniques", counts.techniques],
    ["detections", counts.detections],
    ["labs", counts.labs],
  ];
  const labelWidth = Math.max(...rows.map(([label]) => label.length));
  for (const [label, value] of rows) {
    console.log(`${bold(label.padEnd(labelWidth))}  ${value}`);
  }
}

function listLabs(json: boolean): void {
  const rows = db.episodes
    .filter((ep) => ep.lab !== null)
    .map((ep) => labRecord(ep));

  if (json) {
    printJson(rows);
    return;
  }

  const idWidth = Math.max(...rows.map((row) => row.id.length), 2);
  console.log(
    bold("ID".padEnd(idWidth)) + "  KIND         DIFFICULTY   DURATION   PATH",
  );
  for (const row of rows) {
    const lab = row.lab!;
    console.log(
      `${row.id.padEnd(idWidth)}  ${lab.kind.padEnd(11)}  ${lab.difficulty.padEnd(11)}  ${lab.duration.padEnd(9)}  ${lab.path}`,
    );
  }
  console.log(dim(`\n${rows.length} labs · browser simulators: /lab/<id>/ and /tr/lab/<id>/`));
}

function help(): void {
  console.log(`
${bold("hello")} ${dim(", Mr. Robot × security")}

${bold("Usage")}
  hello list [filter]        List casefiles (optionally filtered)
  hello list --json          Machine-readable casefiles
  hello show <id>            Show techniques, write-up, and lab
  hello show <id> --json     Machine-readable casefile
  hello lab <id>             Lab details
  hello lab <id> --up        Start the lab (Docker or local script)
  hello lab <id> --check     Run the lab's success check
  hello lab <id> --reset     Reset a local lab (when declared)
  hello lab <id> --down      Tear a Docker lab down
  hello labs                 List every lab (also: hello lab --list)
  hello labs --json          Machine-readable lab list
  hello lab <id> --json      Machine-readable lab record
  hello lab <id> --check --json  Machine-readable check result (debrief)
  hello verify               Check paths, dates, ATT&CK ids, and casefile sync
  hello verify --json        Machine-readable verification report
  hello stats                Counts across the dataset
  hello help                 This screen

${bold("Example")}
  hello show steel-mountain
  hello show steel-mountain --json
  hello lab steel-mountain --up
`);
}

const { command, args, flags, json } = parseArgs(process.argv.slice(2));

let exitCode = 0;
switch (command) {
  case "list":
  case "ls":
    list(args, json);
    break;
  case "show":
    exitCode = args[0] ? show(args[0], json) : (help(), 1);
    break;
  case "lab":
    exitCode = args[0]
      ? lab(args[0], flags, json)
      : flags.includes("--list")
        ? (listLabs(json), 0)
        : (help(), 1);
    break;
  case "labs":
    listLabs(json);
    break;
  case "verify":
    exitCode = verify(json);
    break;
  case "stats":
    stats();
    break;
  case "help":
  case "--help":
  case "-h":
  case undefined:
    help();
    break;
  default:
    console.error(red(`Unknown command: ${command}`));
    help();
    exitCode = 1;
}

process.exit(exitCode);
