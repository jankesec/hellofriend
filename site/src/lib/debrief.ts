export type DebriefInput = {
  lab: string;
  elapsedMs: number;
  commands: number;
  stepsDone: number;
  stepsTotal: number;
  signal: string;
  lang: "en" | "tr";
};

export function formatDuration(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function buildDebriefText(input: DebriefInput): string {
  const time = formatDuration(input.elapsedMs);
  if (input.lang === "tr") {
    return [
      `hellofriend lab: ${input.lab}`,
      "Flag: alındı",
      `Süre: ${time}`,
      `Komut: ${input.commands}`,
      `Adım: ${input.stepsDone}/${input.stepsTotal}`,
      `Savunmacı sinyali: ${input.signal}`,
    ].join("\n");
  }
  return [
    `hellofriend lab: ${input.lab}`,
    "Flag: captured",
    `Time: ${time}`,
    `Commands: ${input.commands}`,
    `Steps: ${input.stepsDone}/${input.stepsTotal}`,
    `Defender signal: ${input.signal}`,
  ].join("\n");
}
