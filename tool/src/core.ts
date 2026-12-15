/**
 * Pure helpers for the hello CLI.
 *
 * Nothing in this module touches the filesystem or process state, so every
 * function here can be exercised directly from node:test.
 */

export type Technique = { name: string; attck: string; tactic: string };

export type Lab = {
  path: string;
  /** "docker" (default) runs through Compose; "local" runs scripts in place;
   *  "walkthrough" is a guide-only lab under the same directory. */
  kind?: "docker" | "local" | "walkthrough";
  difficulty: string;
  duration: string;
  entry: string;
  check?: string;
  reset?: string;
};

export function labKind(lab: Lab): "docker" | "local" | "walkthrough" {
  return lab.kind ?? "docker";
}

/** Structured lab record for `hello lab <id> --json`. */
export function labRecord(ep: Episode) {
  return {
    id: ep.id,
    title: ep.title,
    lab: serializeEpisode(ep).lab,
    walkthrough: ep.walkthrough ?? null,
  };
}

export type Reference = string | { title: string; url: string };

export type Episode = {
  id: string;
  season: number;
  episode?: string;
  title: string;
  subtitle: string;
  summary: string;
  status: "published" | "draft";
  verified?: boolean;
  verifiedDate?: string;
  techniques: Technique[];
  article: string | null;
  lab: Lab | null;
  walkthrough?: string;
  detections: string[];
  references: Reference[];
};

export type Database = { version: number; updated: string; episodes: Episode[] };

export type ParsedArgs = {
  command?: string;
  args: string[];
  flags: string[];
  json: boolean;
};

export type VerifyCheck = { name: string; ok: boolean; detail: string };

export type EpisodeVerification = {
  id: string;
  ok: boolean;
  checks: VerifyCheck[];
};

export type Stats = {
  casefiles: number;
  published: number;
  drafts: number;
  techniques: number;
  detections: number;
  labs: number;
};

/** Split argv into a command, positional arguments, and flags. */
export function parseArgs(argv: string[]): ParsedArgs {
  const flags: string[] = [];
  const positionals: string[] = [];
  for (const token of argv) {
    if (token.startsWith("-")) flags.push(token);
    else positionals.push(token);
  }
  const command = positionals.shift();
  return { command, args: positionals, flags, json: flags.includes("--json") };
}

/** Width of the id column, never narrower than the "ID" header. */
export function idColumnWidth(episodes: Episode[]): number {
  return Math.max(...episodes.map((ep) => ep.id.length), 2);
}

/**
 * Render one row of `hello list`. Colors are injected through `badge` so the
 * CLI can paint status while tests compare plain text.
 */
export function formatRow(
  ep: Episode,
  idWidth: number,
  badge: (label: string) => string = (label) => label,
): string {
  const label = ep.status === "published" ? "published" : "draft";
  const pad = " ".repeat(Math.max(0, 9 - label.length));
  return `${ep.id.padEnd(idWidth)}  S${ep.season}      ${badge(label)}${pad}  ${ep.title} — ${ep.subtitle}`;
}

/** Resolve a casefile by id or title, case-insensitively. */
export function findEpisode(
  episodes: Episode[],
  id: string,
): Episode | undefined {
  const needle = id.toLowerCase();
  return episodes.find(
    (ep) => ep.id.toLowerCase() === needle || ep.title.toLowerCase() === needle,
  );
}

/** Text filter shared by the list surface and the tests. */
export function filterEpisodes(episodes: Episode[], query: string): Episode[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return episodes.slice();
  return episodes.filter((ep) => {
    const fields = [
      ep.id,
      ep.title,
      ep.subtitle,
      ep.status,
      String(ep.season),
      `s${ep.season}`,
    ];
    return fields.some((field) => field.toLowerCase().includes(needle));
  });
}

/** Stable JSON shape for one casefile, with keys in a documented order. */
export function serializeEpisode(ep: Episode) {
  return {
    id: ep.id,
    season: ep.season,
    episode: ep.episode ?? null,
    title: ep.title,
    subtitle: ep.subtitle,
    summary: ep.summary,
    status: ep.status,
    verified: ep.verified === true,
    techniques: ep.techniques.map((t) => ({
      name: t.name,
      attck: t.attck,
      tactic: t.tactic,
    })),
    lab: ep.lab
      ? {
          path: ep.lab.path,
          kind: labKind(ep.lab),
          difficulty: ep.lab.difficulty,
          duration: ep.lab.duration,
          entry: ep.lab.entry,
          check: ep.lab.check ?? null,
          reset: ep.lab.reset ?? null,
        }
      : null,
    walkthrough: ep.walkthrough ?? null,
    detections: ep.detections.slice(),
    references: ep.references.map((r) =>
      typeof r === "string" ? r : { title: r.title, url: r.url },
    ),
  };
}

export function serializeEpisodes(episodes: Episode[]) {
  return episodes.map(serializeEpisode);
}

/** True only for a real calendar date in YYYY-MM-DD form. */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Verify one casefile against the filesystem. The caller supplies `exists` so
 * tests can run without fixtures on disk.
 */
export function verifyEpisode(
  ep: Episode,
  options: { exists: (path: string) => boolean },
): EpisodeVerification {
  const checks: VerifyCheck[] = [];
  const checkPath = (name: string, path: string) =>
    checks.push({ name, ok: options.exists(path), detail: path });

  if (ep.article) {
    checkPath("article", ep.article);
  } else {
    checks.push({ name: "article", ok: false, detail: "missing article path" });
  }

  if (ep.verified === true) {
    const date = ep.verifiedDate;
    checks.push({
      name: "verifiedDate",
      ok: isValidDate(date),
      detail: date ?? "missing verifiedDate",
    });
  }

  for (const detection of ep.detections) {
    checkPath("detection", detection);
  }

  if (ep.lab) checkPath("lab", ep.lab.path);
  if (ep.walkthrough) checkPath("walkthrough", ep.walkthrough);

  const badTechniques = ep.techniques.filter((t) => !/^T\d{4}$/.test(t.attck));
  checks.push({
    name: "techniques",
    ok: ep.techniques.length > 0 && badTechniques.length === 0,
    detail:
      badTechniques.length > 0
        ? `bad ATT&CK id: ${badTechniques.map((t) => t.attck).join(", ")}`
        : `${ep.techniques.length} ATT&CK ids`,
  });

  const badRefs = ep.references.filter(
    (r) => typeof r !== "string" && !/^https?:\/\//.test(r.url),
  );
  checks.push({
    name: "references",
    ok: badRefs.length === 0,
    detail:
      badRefs.length > 0
        ? `bad URL: ${badRefs.map((r) => (r as { url: string }).url).join(", ")}`
        : `${ep.references.length} references`,
  });

  return { id: ep.id, ok: checks.every((check) => check.ok), checks };
}

export function verifyEpisodes(
  episodes: Episode[],
  options: { exists: (path: string) => boolean },
): EpisodeVerification[] {
  return episodes.map((ep) => verifyEpisode(ep, options));
}

/** Aggregate counts for `hello stats`. */
export function computeStats(episodes: Episode[]): Stats {
  return {
    casefiles: episodes.length,
    published: episodes.filter((ep) => ep.status === "published").length,
    drafts: episodes.filter((ep) => ep.status === "draft").length,
    techniques: episodes.reduce((sum, ep) => sum + ep.techniques.length, 0),
    detections: episodes.reduce((sum, ep) => sum + ep.detections.length, 0),
    labs: episodes.filter((ep) => ep.lab !== null).length,
  };
}
