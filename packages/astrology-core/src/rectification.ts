import { DateTime } from "luxon";
import { calc_ut, constants, houses_ex2, julday, set_ephe_path } from "sweph";
import { calculateNatalChart } from "./swiss-ephemeris";
import type { NatalCalculationInput } from "./types";

export type RectificationInput = {
  natal: NatalCalculationInput;
  sex: "female" | "male";
  event: { date: string; time: string; timezone: string; latitude: number; longitude: number };
  ephemerisPath?: string;
};
export type RectificationCandidate = {
  planet: string; birthDate: string; birthTime: string; offsetSeconds: number;
};
export type RectificationResult = {
  candidates: RectificationCandidate[];
  vronskyPlanet: string;
  eventDateTime: string;
  method: "annual-mc-365-v1";
};

const planets = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const signed = (value: number) => ((value + 180) % 360 + 360) % 360 - 180;
const jd = (date: DateTime) => {
  const utc = date.toUTC();
  return julday(utc.year, utc.month, utc.day, utc.hour + utc.minute / 60 + utc.second / 3600, constants.SE_GREG_CAL);
};

export function calculateRectification(input: RectificationInput): RectificationResult {
  const { natal, event } = input;
  if (natal.birthTimeKnown === false) throw new Error("Потрібен приблизний час народження.");
  if (natal.zodiac === "sidereal") throw new Error("Ректифікація поки підтримує лише тропічний зодіак.");
  const birth = DateTime.fromISO(`${natal.birthDate}T${natal.birthTime}`, { zone: natal.timezone });
  const occurrence = DateTime.fromISO(`${event.date}T${event.time}`, { zone: event.timezone });
  if (!birth.isValid || !occurrence.isValid || birth.year < 1900 || occurrence.year > 2100 || occurrence <= birth) {
    throw new Error("Перевірте дати й часові пояси: подія має бути після народження, у межах 1900–2100 років.");
  }
  // Reject local times silently shifted by a daylight-saving gap.
  if (birth.toFormat("HH:mm") !== natal.birthTime.slice(0, 5) || occurrence.toFormat("HH:mm") !== event.time.slice(0, 5)) {
    throw new Error("Цей місцевий час не існує через перехід на літній час.");
  }
  const localized = calculateNatalChart({ ...natal, houseSystem: "koch", latitude: event.latitude, longitude: event.longitude,
    ephemerisPath: input.ephemerisPath });
  const sun = localized.bodies.find(point => point.key === "sun");
  if (!sun?.house) throw new Error("Не вдалося визначити денне або нічне народження для місця події.");
  const daytime = sun.house >= 7;
  const vronskyPlanet = input.sex === "female" ? (daytime ? "sun" : "mars") : (daytime ? "venus" : "moon");
  if (input.ephemerisPath) set_ephe_path(input.ephemerisPath);
  const birthJd = jd(birth), eventJd = jd(occurrence);
  const mc = (time: number) => {
    const result = houses_ex2(time, 0, event.latitude, event.longitude, "K");
    if (result.flag < 0 || !Number.isFinite(result.data.points[1])) throw new Error("Не вдалося розрахувати МС місця події.");
    return result.data.points[1]!;
  };
  const originalMc = mc(birthJd);
  const candidates = planets.map((planet, id): RectificationCandidate => {
    const longitude = (time: number) => {
      const result = calc_ut(time, id, constants.SEFLG_SWIEPH | constants.SEFLG_SPEED);
      if (result.flag < 0 || !Number.isFinite(result.data[0])) throw new Error(`Не вдалося розрахувати ${planet}.`);
      if (!(result.flag & constants.SEFLG_SWIEPH)) throw new Error("Для ректифікації потрібні файли Swiss Ephemeris.");
      return result.data[0]!;
    };
    // Fix the nearest 30-degree branch, then refine both MC and planet position.
    const originalTarget = longitude(birthJd) - (eventJd - birthJd) * 30 / 365;
    const branch = Math.round((originalMc - originalTarget) / 30);
    const residual = (time: number) => signed(mc(time) - (longitude(time) - (eventJd - time) * 30 / 365 + branch * 30));
    let low = birthJd - 100 / 1440, high = birthJd + 100 / 1440;
    if (residual(low) >= 0 || residual(high) <= 0) throw new Error(`Не знайдено близького кандидата для ${planet}.`);
    for (let step = 0; step < 40; step++) {
      const middle = (low + high) / 2;
      if (residual(middle) > 0) high = middle; else low = middle;
    }
    const offsetSeconds = Math.round(((low + high) / 2 - birthJd) * 86400);
    const candidate = birth.plus({ seconds: offsetSeconds });
    return { planet, birthDate: candidate.toISODate()!, birthTime: candidate.toFormat("HH:mm:ss"), offsetSeconds };
  });
  return { method: "annual-mc-365-v1", candidates, vronskyPlanet, eventDateTime: occurrence.toISO()! };
}
