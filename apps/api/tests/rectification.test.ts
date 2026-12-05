import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import { calculateRectification, type RectificationInput } from "../../../packages/astrology-core/src/rectification";

const example: RectificationInput = {
  natal: { birthDate: "1997-06-20", birthTime: "12:10:00", timezone: "UTC+3",
    latitude: 51.50551, longitude: 31.28487, houseSystem: "koch", zodiac: "tropical" },
  sex: "female",
  event: { date: "2021-05-21", time: "00:00:00", timezone: "UTC+3", latitude: 51.50551, longitude: 31.28487 },
  ephemerisPath: resolve(__dirname, "../../../ephemeris")
};

test("rectification: Chernihiv reference, ten candidates, no natal mutation", () => {
  const input = structuredClone(example), before = structuredClone(input);
  const result = calculateRectification(input);
  assert.deepEqual(input, before);
  assert.equal(result.vronskyPlanet, "sun");
  assert.equal(result.candidates.length, 10);
  assert.equal(new Set(result.candidates.map(item => item.planet)).size, 10);
  for (const [planet, time] of [["sun", "13:05:10"], ["mercury", "12:36:20"], ["venus", "12:24:41"]]) {
    assert.equal(result.candidates.find(item => item.planet === planet)?.birthTime, time);
  }
  // External Altair reference is 12:42:42; the unresolved difference is 3 seconds.
  assert.equal(result.candidates.find(item => item.planet === "moon")?.birthTime, "12:42:45");
  for (const item of result.candidates) {
    assert.match(item.birthTime, /^\d{2}:\d{2}:\d{2}$/);
    assert.ok(Math.abs(item.offsetSeconds) <= 6000);
  }
});

test("rectification rejects invalid dates, zones and unsupported natal input", () => {
  assert.throws(() => calculateRectification({ ...example, event: { ...example.event, date: "2021-02-30" } }));
  assert.throws(() => calculateRectification({ ...example, event: { ...example.event, date: "1990-01-01" } }));
  assert.throws(() => calculateRectification({ ...example, event: { ...example.event, timezone: "Invalid/Zone" } }));
  assert.throws(() => calculateRectification({ ...example, natal: { ...example.natal, birthTimeKnown: false } }));
  assert.throws(() => calculateRectification({ ...example, natal: { ...example.natal, zodiac: "sidereal" } }));
});
