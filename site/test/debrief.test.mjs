import { test } from "node:test";
import assert from "node:assert/strict";

import { buildDebriefText, formatDuration } from "../src/lib/debrief.ts";

test("formatDuration renders m:ss including zero and over a minute", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(999), "0:00");
  assert.equal(formatDuration(1000), "0:01");
  assert.equal(formatDuration(42000), "0:42");
  assert.equal(formatDuration(60000), "1:00");
  assert.equal(formatDuration(125000), "2:05");
  assert.equal(formatDuration(3661000), "61:01");
});

test("formatDuration clamps negative and invalid input to zero", () => {
  assert.equal(formatDuration(-5000), "0:00");
  assert.equal(formatDuration(Number.NaN), "0:00");
});

test("buildDebriefText renders the English summary", () => {
  const text = buildDebriefText({
    lab: "steel-mountain",
    elapsedMs: 42000,
    commands: 7,
    stepsDone: 5,
    stepsTotal: 5,
    signal: "A Modbus write on 502/tcp from an unexpected host and a setpoint outside 18 to 26 C.",
    lang: "en",
  });
  assert.equal(
    text,
    [
      "hellofriend lab: steel-mountain",
      "Flag: captured",
      "Time: 0:42",
      "Commands: 7",
      "Steps: 5/5",
      "Defender signal: A Modbus write on 502/tcp from an unexpected host and a setpoint outside 18 to 26 C.",
    ].join("\n"),
  );
});

test("buildDebriefText renders the Turkish summary with seconds over a minute", () => {
  const text = buildDebriefText({
    lab: "hello-friend",
    elapsedMs: 125000,
    commands: 4,
    stepsDone: 4,
    stepsTotal: 4,
    signal: "Deauthentication patlaması ve ardından havada hiç paket bırakmayan çevrimdışı kırma.",
    lang: "tr",
  });
  assert.equal(
    text,
    [
      "hellofriend lab: hello-friend",
      "Flag: alındı",
      "Süre: 2:05",
      "Komut: 4",
      "Adım: 4/4",
      "Savunmacı sinyali: Deauthentication patlaması ve ardından havada hiç paket bırakmayan çevrimdışı kırma.",
    ].join("\n"),
  );
});

test("buildDebriefText handles 0ms elapsed time", () => {
  const text = buildDebriefText({
    lab: "femtocell",
    elapsedMs: 0,
    commands: 0,
    stepsDone: 0,
    stepsTotal: 4,
    signal: "An unknown cell ID and LAC, no advertised neighbors, and a forced A5/0 cipher.",
    lang: "en",
  });
  assert.ok(text.includes("Time: 0:00"));
  assert.ok(text.includes("Steps: 0/4"));
});
