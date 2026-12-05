"use client";
import { AccountMenuLinks } from "./account-menu-links";

import { EventSearch } from "@/components/event-search";
import { KnowledgeMatches } from "@/components/knowledge-matches";
import { BetaBadge } from "@/components/ui/beta-badge";
import { BirthDateInput, BirthTimeInput } from "@/components/birth-inputs";
import { parseBirthDateText, parseBirthTimeText } from "@/lib/birth-input";
import { aspectKnowledgeSeed, pointKnowledgeSeed, knowledgeSeedHref, type KnowledgeSourceContext } from "@/lib/knowledge-note-seed";
import { DateTime } from "luxon";
import { birthTimezoneOffsetHours, fixedTimezoneFromHours } from "@/lib/birth-timezone";
import { ReturnPlaceSearch } from "@/components/return-place-search";
import { CitySearchHelp } from "@/components/city-search-help";

import {
  BookOpenText,
  Archive,
  Calculator,
  Check,
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LayoutDashboard,
  FolderOpen,
  LogOut,
  MapPin,
  Maximize,
  Minimize,
  NotebookPen,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Share2,
  Settings2,
  Trash2,
  X
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ForecastSaveControl, SavedForecastsDrawer } from "@/components/forecast-archive";
import { CalculationProfilesEditor } from "@/components/calculation-profiles-editor";
import { ConsultationPanel } from "@/components/consultations";
import { planetLabelsUk, signLabelsUk, aspectLabels } from "@/lib/astrology-labels";
import { legacyCalculationRules, newCalculationRules, rulershipModelLabels } from "@/lib/calculation-profiles";
import { calculateSignatureFields } from "@/lib/signature-fields";
import type { CalculationProfileConfig, CalculationProfileReference, CalculationRules } from "@/lib/calculation-profiles";
import type { ForecastArchiveDraft, ForecastSubject, SavedForecast } from "@/lib/forecast-archive";
import { createForecastRequestId, forecastKindLabels, resolveForecastDateTime, toForecastDateTimeInput } from "@/lib/forecast-archive";
import {
  deleteBirthProfile,
  getBirthProfile,
  getCurrentUser,
  getSavedForecast,
  listBirthProfiles,
  requestForecastPreview,
  requestProgressionCalendar,
  requestNatalInterpretation,
  requestNatalPreview,
  requestSynastryPreview,
  requestTransitPreview,
  saveBirthProfile,
  updateBirthProfileCalculation,
  searchPlaces,
  shareBirthProfile
} from "@/lib/api";
import type {
  Aspect,
  AspectConfiguration,
  AuthUser,
  ChartPoint,
  ChartResult,
  EssentialDignity,
  ExactTransitEvent,
  ForecastTimelineEvent,
  ForecastTimelineSource,
  ForecastPreviewResult,
  ForecastPreviewPayload,
  HouseConnection,
  HouseRuler,
  MoonPhase,
  NatalInterpretationPreview,
  NatalPreviewPayload,
  PlanetRulership,
  PlaceSearchResult,
  ReturnEvent,
  SavedBirthProfile,
  SecondaryProgressionResult,
  SolarArcDirectionResult,
  SynastryPreviewResult,
  SynastryPreviewPayload,
  TransitPreviewResult,
  TransitPreviewPayload
} from "@/lib/chart-types";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-storage";
import { cn } from "@/lib/utils";
import {
  DASHBOARD_CHART_DRAFT_STORAGE_KEY,
  SAVED_PROFILE_OPEN_STORAGE_KEY,
  type DashboardChartDraft
} from "@/lib/workspace-storage";

type FormState = {
  displayName: string;
  birthDate: string;
  birthTime: string;
  birthTimeKnown: boolean;
  birthplaceName: string;
  countryCode: string;
  latitude: string;
  longitude: string;
  timezone: string;
  houseSystem: string;
  zodiac: NatalPreviewPayload["zodiac"];
};

type PointOrbSettings = Record<string, number>;
type VisiblePointSettings = Record<string, boolean>;
type WorkspaceTab = "interpretation" | "forecast" | "transits" | "synastry" | "events";
type ProfessionalDataTab =
  | "signature"
  | "placements"
  | "rulerships"
  | "dignities"
  | "houses"
  | "connections"
  | "aspects"
  | "configurations";

const workspaceTabs: Array<{ key: WorkspaceTab; label: string }> = [
  { key: "interpretation", label: "Базова трактовка" },
  { key: "forecast", label: "Прогностичний модуль" },
  { key: "events", label: "Пошук подій" },
  { key: "synastry", label: "Синастрія" }
];

const professionalDataTabs: Array<{ key: ProfessionalDataTab; label: string }> = [
  { key: "signature", label: "Сигнатура" },
  { key: "placements", label: "Положення" },
  { key: "rulerships", label: "Управителі" },
  { key: "dignities", label: "Диспозитори" },
  { key: "houses", label: "Доми" },
  { key: "connections", label: "Зв'язки" },
  { key: "aspects", label: "Аспекти" },
  { key: "configurations", label: "Конфігурації" }
];

const initialForm: FormState = {
  displayName: "Натальна карта",
  birthDate: "1995-04-12",
  birthTime: "14:30:27",
  birthTimeKnown: true,
  birthplaceName: "Kyiv, Ukraine",
  countryCode: "UA",
  latitude: "50.4501",
  longitude: "30.5234",
  timezone: "Europe/Kyiv",
  houseSystem: "koch",
  zodiac: "tropical"
};

const initialPartnerForm: FormState = {
  displayName: "Партнер",
  birthDate: "1992-09-18",
  birthTime: "09:15:00",
  birthTimeKnown: true,
  birthplaceName: "Lviv, Ukraine",
  countryCode: "UA",
  latitude: "49.8397",
  longitude: "24.0297",
  timezone: "Europe/Kyiv",
  houseSystem: "koch",
  zodiac: "tropical"
};

const houseSystems = [
  ["koch", "Koch"],
  ["placidus", "Placidus"]
] as const;

const planetGlyphs: Record<string, string> = {
  sun: "☉",
  moon: "☽",
  mercury: "☿",
  venus: "♀",
  mars: "♂",
  jupiter: "♃",
  saturn: "♄",
  uranus: "♅",
  neptune: "♆",
  pluto: "♇",
  "north-node": "☊",
  "south-node": "☋",
  chiron: "⚷",
  lilith: "⚸",
  asc: "AC",
  desc: "DC",
  ic: "IC",
  mc: "MC"
};

const defaultPointOrbs: PointOrbSettings = {
  sun: 8.5,
  moon: 8.5,
  mercury: 8.5,
  venus: 8.5,
  mars: 8.5,
  jupiter: 8.5,
  saturn: 9,
  uranus: 8.5,
  neptune: 8.5,
  pluto: 6.5,
  "north-node": 5,
  "south-node": 5,
  chiron: 3,
  lilith: 5,
  asc: 5,
  mc: 5
};

const orbSettingRows = [
  ["sun", "Sun"],
  ["moon", "Moon"],
  ["mercury", "Mercury"],
  ["venus", "Venus"],
  ["mars", "Mars"],
  ["jupiter", "Jupiter"],
  ["saturn", "Saturn"],
  ["uranus", "Uranus"],
  ["neptune", "Neptune"],
  ["pluto", "Pluto"],
  ["north-node", "North Node"],
  ["south-node", "South Node"],
  ["chiron", "Chiron"],
  ["lilith", "Lilith"],
  ["asc", "Ascendant"],
  ["mc", "Midheaven"]
] as const;

const chartObjectRows = [
  ["sun", "Sun"],
  ["moon", "Moon"],
  ["mercury", "Mercury"],
  ["venus", "Venus"],
  ["mars", "Mars"],
  ["jupiter", "Jupiter"],
  ["saturn", "Saturn"],
  ["uranus", "Uranus"],
  ["neptune", "Neptune"],
  ["pluto", "Pluto"],
  ["north-node", "North Node"],
  ["south-node", "South Node"],
  ["chiron", "Chiron"],
  ["lilith", "Lilith"],
  ["asc", "Ascendant"],
  ["desc", "Descendant"],
  ["ic", "Imum Coeli"],
  ["mc", "Midheaven"]
] as const;

const defaultVisiblePointKeys: VisiblePointSettings = Object.fromEntries(
  chartObjectRows.map(([key]) => [key, true])
) as VisiblePointSettings;

const primaryPlanetOrder = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const rulerPlanetOrder = [...primaryPlanetOrder, "lilith"];
const secondaryPointOrder = ["north-node", "south-node", "chiron", "lilith"];
const anglePointOrder = ["asc", "desc", "ic", "mc"];
const placementOrder = [...primaryPlanetOrder, ...secondaryPointOrder, ...anglePointOrder];

const zodiacSigns = [
  { key: "aries", glyph: "♈", label: "Овен", gender: "чоловічий", cross: "кардинальний", element: "вогонь", color: "var(--chart-fire)" },
  { key: "taurus", glyph: "♉", label: "Телець", gender: "жіночий", cross: "фіксований", element: "земля", color: "var(--chart-earth)" },
  { key: "gemini", glyph: "♊", label: "Близнюки", gender: "чоловічий", cross: "мутабельний", element: "повітря", color: "var(--chart-air)" },
  { key: "cancer", glyph: "♋", label: "Рак", gender: "жіночий", cross: "кардинальний", element: "вода", color: "var(--chart-water)" },
  { key: "leo", glyph: "♌", label: "Лев", gender: "чоловічий", cross: "фіксований", element: "вогонь", color: "var(--chart-fire)" },
  { key: "virgo", glyph: "♍", label: "Діва", gender: "жіночий", cross: "мутабельний", element: "земля", color: "var(--chart-earth)" },
  { key: "libra", glyph: "♎", label: "Терези", gender: "чоловічий", cross: "кардинальний", element: "повітря", color: "var(--chart-air)" },
  { key: "scorpio", glyph: "♏", label: "Скорпіон", gender: "жіночий", cross: "фіксований", element: "вода", color: "var(--chart-water)" },
  { key: "sagittarius", glyph: "♐", label: "Стрілець", gender: "чоловічий", cross: "мутабельний", element: "вогонь", color: "var(--chart-fire)" },
  { key: "capricorn", glyph: "♑", label: "Козеріг", gender: "жіночий", cross: "кардинальний", element: "земля", color: "var(--chart-earth)" },
  { key: "aquarius", glyph: "♒", label: "Водолій", gender: "чоловічий", cross: "фіксований", element: "повітря", color: "var(--chart-air)" },
  { key: "pisces", glyph: "♓", label: "Риби", gender: "жіночий", cross: "мутабельний", element: "вода", color: "var(--chart-water)" }
] as const;

const signGlyphs = zodiacSigns.map((sign) => sign.glyph);

const planetLabels: Record<string, string> = {
  sun: "Sun",
  moon: "Moon",
  mercury: "Mercury",
  venus: "Venus",
  mars: "Mars",
  jupiter: "Jupiter",
  saturn: "Saturn",
  uranus: "Uranus",
  neptune: "Neptune",
  pluto: "Pluto",
  lilith: "Lilith"
};

const pointLabelUk = (pointKey: string, fallback?: string): string =>
  planetLabelsUk[pointKey] ?? fallback ?? pointKey;

const planetDirectRulers: Record<string, string[]> = {
  sun: ["leo"],
  moon: ["cancer"],
  mercury: ["virgo", "gemini"],
  venus: ["taurus", "libra"],
  mars: ["scorpio"],
  jupiter: ["sagittarius"],
  saturn: ["capricorn"],
  uranus: ["aquarius"],
  neptune: ["pisces"],
  pluto: ["aries"]
};

const planetRetrogradeRulers: Record<string, string[]> = {
  mars: ["scorpio", "aries"],
  jupiter: ["pisces", "sagittarius"],
  saturn: ["capricorn", "aquarius"],
  uranus: ["aquarius", "capricorn"],
  neptune: ["pisces", "sagittarius"],
  pluto: ["aries", "scorpio"]
};

const signRulers: Record<string, Array<{ key: string; label: string; rulerType: "direct" | "retrograde" }>> = Object.fromEntries(
  zodiacSigns.map((sign) => {
    const directRulers = Object.entries(planetDirectRulers)
      .filter(([, signs]) => signs.includes(sign.key))
      .map(([key]) => ({
        key,
        label: planetLabels[key] ?? key,
        rulerType: "direct" as const
      }));
    const retrogradeRulers = Object.entries(planetRetrogradeRulers)
      .filter(([, signs]) => signs.includes(sign.key))
      .map(([key]) => ({
        key,
        label: planetLabels[key] ?? key,
        rulerType: "retrograde" as const
      }));

    return [sign.key, [...directRulers, ...retrogradeRulers]];
  })
) as Record<string, Array<{ key: string; label: string; rulerType: "direct" | "retrograde" }>>;

const rulerTypeLabelsUk: Record<string, string> = {
  direct: "директний",
  retrograde: "ретроградний"
};

const motionLabelsUk: Record<string, string> = {
  direct: "директний",
  retrograde: "ретроградний",
  stationary: "стаціонарний"
};

const syntheticElementLabelsUk: Record<string, string> = {
  fire: "вогонь",
  earth: "земля",
  air: "повітря",
  water: "вода"
};

const syntheticCrossLabelsUk: Record<string, string> = {
  cardinal: "кардинальний",
  fixed: "фіксований",
  mutable: "мутабельний"
};

const syntheticPolarityLabelsUk: Record<string, string> = {
  masculine: "чоловічий",
  feminine: "жіночий"
};

const signPolarities: Record<string, "masculine" | "feminine"> = {
  aries: "masculine",
  taurus: "feminine",
  gemini: "masculine",
  cancer: "feminine",
  leo: "masculine",
  virgo: "feminine",
  libra: "masculine",
  scorpio: "feminine",
  sagittarius: "masculine",
  capricorn: "feminine",
  aquarius: "masculine",
  pisces: "feminine"
};

const aspectGlyphs: Record<string, string> = {
  conjunction: "☌",
  opposition: "☍",
  trine: "△",
  square: "□",
  sextile: "⚹",
  quincunx: "⚻"
};

const aspectConfigurationLabels: Record<AspectConfiguration["type"], string> = {
  "grand-trine": "Великий трин",
  "t-square": "Тау-квадрат",
  "grand-cross": "Великий хрест",
  yod: "Йод",
  bisextile: "Бісекстиль",
  stellium: "Стеліум"
};

const dignityLabelsUk: Record<string, string> = {
  domicile: "обитель",
  exaltation: "екзальтація",
  affinity: "спорідненість",
  neutral: "нейтралітет",
  enmity: "ворожнеча",
  detriment: "вигнання",
  fall: "падіння",
  peregrine: "нейтралітет"
};

const moonPhaseLabelsUk: Record<string, string> = {
  new: "Новий Місяць",
  "waxing-crescent": "Зростаючий серп",
  "first-quarter": "Перша чверть",
  "waxing-gibbous": "Зростаючий опуклий",
  full: "Повня",
  "waning-gibbous": "Спадний опуклий",
  "last-quarter": "Остання чверть",
  "waning-crescent": "Спадний серп"
};

const houseTopicsUk: Record<number, string> = {
  1: "тіло, образ, старт",
  2: "гроші, ресурси, цінності",
  3: "мислення, навчання, контакти",
  4: "дім, родина, корені",
  5: "творчість, діти, романтика",
  6: "робота, здоров'я, рутина",
  7: "партнерство, домовленості",
  8: "кризи, близькість, спільні ресурси",
  9: "сенс, подорожі, навчання",
  10: "кар'єра, статус, напрям",
  11: "друзі, спільноти, плани",
  12: "підсвідоме, відновлення, тиша"
};

const transitPhaseLabelsUk: Record<string, string> = {
  applying: "сходиться",
  separating: "розходиться",
  exact: "точний",
  stationary: "стаціонарно"
};

const transitStrengthLabelsUk: Record<string, string> = {
  high: "сильний",
  medium: "середній",
  low: "м'який"
};

const forecastTimelineSourceLabelsUk: Record<ForecastTimelineSource, string> = {
  transit: "Транзит",
  "secondary-progression": "Повільні прогресії",
  "solar-arc": "Солярна дуга",
  "solar-return": "Соляр",
  "lunar-return": "Лунар"
};

const toDateTimeLocalValue = (date: Date): string => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);

  return local.toISOString().slice(0, 16);
};

const normalizeDegrees = (degrees: number): number => ((degrees % 360) + 360) % 360;

const angularDistanceDegrees = (longitudeA: number, longitudeB: number): number => {
  const difference = Math.abs(normalizeDegrees(longitudeA) - normalizeDegrees(longitudeB));
  return Math.min(difference, 360 - difference);
};

const formatZodiacDegree = (degree: number, includeSeconds = true): string => {
  const normalized = Math.max(0, degree);
  let wholeDegrees = Math.floor(normalized);
  let minutes = Math.floor((normalized - wholeDegrees) * 60);
  let seconds = Math.round((((normalized - wholeDegrees) * 60) - minutes) * 60);

  if (seconds >= 60) {
    seconds = 0;
    minutes += 1;
  }

  if (minutes >= 60) {
    minutes = 0;
    wholeDegrees += 1;
  }

  const paddedMinutes = String(minutes).padStart(2, "0");
  const paddedSeconds = String(seconds).padStart(2, "0");

  return includeSeconds
    ? `${wholeDegrees}°${paddedMinutes}′${paddedSeconds}″`
    : `${wholeDegrees}°${paddedMinutes}′`;
};

const formatMoonPhase = (phase: MoonPhase | null): string =>
  phase ? `${moonPhaseLabelsUk[phase.name] ?? phase.name} · ${Math.round(phase.illuminatedFraction * 100)}%` : "n/a";

const formatExactAt = (exactAt: string | null): string => {
  if (!exactAt) {
    return "точний час поза вікном прогнозу";
  }

  return new Intl.DateTimeFormat("uk-UA", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(exactAt));
};

const formatDateTimeCompact = (dateTime: string | null): string => {
  if (!dateTime) {
    return "n/a";
  }

  return new Intl.DateTimeFormat("uk-UA", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(dateTime));
};

const formatReturnMoment = (value: string): string => `${new Intl.DateTimeFormat("uk-UA", {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC"
}).format(new Date(value))} UTC`;

const formatActiveWindow = ({
  activeFrom,
  activeUntil,
  durationDays
}: {
  activeFrom: string | null;
  activeUntil: string | null;
  durationDays: number | null;
}): string => {
  if (!activeFrom || !activeUntil || durationDays === null) {
    return "активне вікно поза межами прогнозу";
  }

  return `${formatDateTimeCompact(activeFrom)} - ${formatDateTimeCompact(activeUntil)} · ${durationDays.toFixed(1)} дн.`;
};

const formatHouseList = (houses: number[] | undefined): string => {
  if (!houses || houses.length === 0) {
    return "n/a";
  }

  return houses.join(", ");
};

type WheelChart = Pick<ChartResult, "bodies" | "angles" | "houses" | "aspects" | "houseRulers" | "planetRulerships" | "signRulerships">;

const getRuledHouseNumbers = (chart: WheelChart | null | undefined, pointKey: string): number[] => {
  const rulership = chart?.planetRulerships?.find((item) => item.pointKey === pointKey);

  if (rulership) {
    return rulership.houses;
  }

  return [
    ...new Set(
      chart?.houseRulers
        ?.filter((ruler) => ruler.rulerKey === pointKey)
        .map((ruler) => ruler.house) ?? []
    )
  ].sort((a, b) => a - b);
};

const motionLabelForPoint = (point: ChartPoint | undefined): string => {
  if (!point || point.speed === undefined) {
    return "рух n/a";
  }

  if (Math.abs(point.speed) < 0.0001) {
    return motionLabelsUk.stationary ?? "стаціонарний";
  }

  return point.speed < 0
    ? motionLabelsUk.retrograde ?? "ретроградний"
    : motionLabelsUk.direct ?? "директний";
};

const isRetrogradePoint = (point: ChartPoint): boolean => (point.speed ?? 0) < -0.0001;

const formatPointTooltip = (point: ChartPoint, chart?: WheelChart | null): string => {
  const house = point.house ? `${point.house} дім` : "дім n/a";
  const speed = point.speed === undefined ? "" : `\nШвидкість: ${point.speed.toFixed(4)}°/день`;
  const ruledHouses = formatHouseList(getRuledHouseNumbers(chart, point.key));

  return `${pointLabelUk(point.key, point.label)}\nЗнак: ${signLabelsUk[point.sign] ?? point.sign}\nГрадус знака: ${formatZodiacDegree(
    point.signDegree
  )}\nАбсолютна довгота: ${point.longitude.toFixed(4)}°\n${house}\nПравить домами: ${ruledHouses}${speed}`;
};

const formatSignTooltip = (sign: (typeof zodiacSigns)[number], chart?: WheelChart | null): string => {
  const pointsByKey = new Map(chart?.bodies.map((point) => [point.key, point]) ?? []);
  const rulers = chart?.signRulerships ? chart.signRulerships[sign.key] ?? [] : signRulers[sign.key] ?? [];
  const directRulers = rulers.filter((ruler) => ruler.rulerType === "direct");
  const retrogradeRulers = rulers.filter((ruler) => ruler.rulerType === "retrograde");
  const formatRuler = (ruler: (typeof rulers)[number]): string =>
    `${planetGlyphs[ruler.key] ?? ""} ${pointLabelUk(ruler.key, ruler.label)} (${motionLabelForPoint(pointsByKey.get(ruler.key))})`;

  return [
    sign.label,
    `Стать: ${sign.gender}`,
    `Хрест: ${sign.cross}`,
    `Стихія: ${sign.element}`,
    `Директні правителі: ${directRulers.map(formatRuler).join(", ") || "немає"}`,
    `Ретроградні правителі: ${retrogradeRulers.map(formatRuler).join(", ") || "немає"}`
  ].join("\n");
};

const isPointVisible = (settings: VisiblePointSettings, key: string): boolean => settings[key] !== false;

const formatMotion = (point: ChartPoint): string => {
  if (point.speed === undefined) {
    return "n/a";
  }

  if (Math.abs(point.speed) < 0.0001) {
    return "S";
  }

  return point.speed < 0 ? `R ${Math.abs(point.speed).toFixed(4)}` : `D ${point.speed.toFixed(4)}`;
};

const formatPointPosition = (point: ChartPoint | null): string => {
  if (!point) {
    return "n/a";
  }

  const house = point.house ? ` · ${point.house} дім` : "";

  return `${signLabelsUk[point.sign] ?? point.sign} ${formatZodiacDegree(point.signDegree)}${house}`;
};

const formatSavedProfileCreatedAt = (createdAt: string): string =>
  new Intl.DateTimeFormat("uk-UA", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(createdAt));

const buildFormFromDashboardDraft = (draft: DashboardChartDraft): FormState => ({
  displayName: draft.displayName,
  birthDate: draft.natal.birthDate,
  birthTime: draft.natal.birthTime,
  birthTimeKnown: draft.natal.birthTimeKnown,
  birthplaceName: draft.birthplaceName,
  countryCode: draft.countryCode ?? "",
  latitude: String(draft.natal.latitude),
  longitude: String(draft.natal.longitude),
  timezone: draft.natal.timezone,
  houseSystem: draft.natal.houseSystem,
  zodiac: draft.natal.zodiac
});

const archiveSubject = (source: FormState): ForecastSubject => ({
  displayName: source.displayName,
  birthplaceName: source.birthplaceName,
  countryCode: source.countryCode
});

const formFromArchive = (natal: NatalPreviewPayload, subject: ForecastSubject): FormState => ({
  ...subject,
  birthDate: natal.birthDate,
  birthTime: natal.birthTime,
  birthTimeKnown: natal.birthTimeKnown,
  latitude: String(natal.latitude),
  longitude: String(natal.longitude),
  timezone: natal.timezone,
  houseSystem: natal.houseSystem ?? "koch",
  zodiac: natal.zodiac ?? "tropical"
});

const buildPolarityRowsFromSignScores = (
  signScores: Array<{ key: string; score: number }>
): Array<{ key: "masculine" | "feminine"; score: number }> => {
  const totals: Record<"masculine" | "feminine", number> = {
    masculine: 0,
    feminine: 0
  };

  for (const row of signScores) {
    const polarity = signPolarities[row.key];

    if (polarity) {
      totals[polarity] += row.score;
    }
  }

  const rows: Array<{ key: "masculine" | "feminine"; score: number }> = [
    { key: "masculine", score: Number(totals.masculine.toFixed(3)) },
    { key: "feminine", score: Number(totals.feminine.toFixed(3)) }
  ];

  return rows.sort((a, b) => b.score - a.score);
};

export function AstroWorkbench() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingNatal, setEditingNatal] = useState(false);
  const [partnerForm, setPartnerForm] = useState<FormState>(initialPartnerForm);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSavedChartsDrawerOpen, setIsSavedChartsDrawerOpen] = useState(false);
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [isForecastArchiveOpen, setIsForecastArchiveOpen] = useState(false);
  const [loadedForecast, setLoadedForecast] = useState<SavedForecast | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiveLoadAttempt, setArchiveLoadAttempt] = useState(0);
  const [forecastDrafts, setForecastDrafts] = useState<Partial<Record<WorkspaceTab, ForecastArchiveDraft>>>({});
  const [pointOrbs, setPointOrbs] = useState<PointOrbSettings>(defaultPointOrbs);
  const [calculationRules, setCalculationRules] = useState<CalculationRules>(newCalculationRules);
  const [calculationProfile, setCalculationProfile] = useState<CalculationProfileReference | undefined>();
  const settingsRequestInFlight = useRef(false);
  const [visiblePointKeys, setVisiblePointKeys] = useState<VisiblePointSettings>(defaultVisiblePointKeys);
  const [orbApplyStatus, setOrbApplyStatus] = useState<"idle" | "loading" | "error">("idle");
  const [orbApplyError, setOrbApplyError] = useState<string | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceTab>("interpretation");
  const [rightPanel, setRightPanel] = useState<"tables" | "consultation">("tables");
  const [consultationOpened, setConsultationOpened] = useState(false);
  const [chart, setChart] = useState<ChartResult | null>(null);
  const [interpretation, setInterpretation] = useState<NatalInterpretationPreview | null>(null);
  const [transitDateTime, setTransitDateTime] = useState("");
  const [transitPreview, setTransitPreview] = useState<TransitPreviewResult | null>(null);
  const [forecastFromDateTime, setForecastFromDateTime] = useState("");
  const [forecastTargetYear, setForecastTargetYear] = useState(String(new Date().getFullYear()));
  const [forecastDays, setForecastDays] = useState("90");
  const [solarReturnLatitude, setSolarReturnLatitude] = useState(initialForm.latitude);
  const [solarReturnLongitude, setSolarReturnLongitude] = useState(initialForm.longitude);
  const [solarReturnPlaceName, setSolarReturnPlaceName] = useState(initialForm.birthplaceName);
  const [solarReturnTimezone, setSolarReturnTimezone] = useState(initialForm.timezone);
  const [progressionLocation, setProgressionLocation] = useState<ForecastPreviewPayload["progressionLocation"]>();
  const [forecastPreview, setForecastPreview] = useState<ForecastPreviewResult | null>(null);
  const [forecastParameters, setForecastParameters] = useState<ForecastPreviewPayload | null>(null);
  const forecastRequestSequence = useRef(0);
  const [synastryPreview, setSynastryPreview] = useState<SynastryPreviewResult | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [shareStatus, setShareStatus] = useState<"idle" | "sharing" | "copied" | "error">("idle");
  const [transitStatus, setTransitStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [forecastStatus, setForecastStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [synastryStatus, setSynastryStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [savedProfilesStatus, setSavedProfilesStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [authStatus, setAuthStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [placeSearchStatus, setPlaceSearchStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [partnerPlaceSearchStatus, setPartnerPlaceSearchStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [partnerPlaceResults, setPartnerPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [savedProfiles, setSavedProfiles] = useState<SavedBirthProfile[]>([]);
  const [loadingProfileId, setLoadingProfileId] = useState<string | null>(null);
  const [deletingProfileId, setDeletingProfileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [interpretationError, setInterpretationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [transitError, setTransitError] = useState<string | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [synastryError, setSynastryError] = useState<string | null>(null);
  const [savedProfilesError, setSavedProfilesError] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [partnerPlaceError, setPartnerPlaceError] = useState<string | null>(null);
  const [savedProfileId, setSavedProfileId] = useState<string | null>(null);
  const [isCurrentProfileOwned, setIsCurrentProfileOwned] = useState(false);
  const observationContext: KnowledgeSourceContext | undefined = chart?.chartType === "natal" && chart.engine.status === "swiss-ephemeris" && status === "ready" && orbApplyStatus !== "loading"
    ? { birthTimeKnown: chart.subject.birthTimeKnown, ...(isCurrentProfileOwned && savedProfileId ? { sourceProfileId: savedProfileId } : {}) }
    : undefined;

  const previewInputs = {
    transits: [form, pointOrbs, calculationRules, transitDateTime],
    forecast: [form, pointOrbs, calculationRules, forecastFromDateTime, forecastTargetYear, forecastDays, solarReturnLatitude, solarReturnLongitude, solarReturnPlaceName, solarReturnTimezone, progressionLocation],
    synastry: [form, partnerForm, pointOrbs, calculationRules]
  };
  const latestPreviewInputs = useRef(previewInputs);
  latestPreviewInputs.current = previewInputs;

  const placements = useMemo(() => {
    if (!chart) {
      return [];
    }

    return [...chart.bodies, ...chart.angles].sort((a, b) => {
      const rankA = placementOrder.indexOf(a.key);
      const rankB = placementOrder.indexOf(b.key);
      const normalizedRankA = rankA === -1 ? placementOrder.length : rankA;
      const normalizedRankB = rankB === -1 ? placementOrder.length : rankB;

      return normalizedRankA - normalizedRankB || a.longitude - b.longitude;
    });
  }, [chart]);

  const visiblePlacements = useMemo(
    () => placements.filter((placement) => isPointVisible(visiblePointKeys, placement.key)),
    [placements, visiblePointKeys]
  );

  const visibleAspects = useMemo(() => {
    if (!chart) {
      return [];
    }

    return chart.aspects.filter(
      (aspect) => isPointVisible(visiblePointKeys, aspect.bodyA) && isPointVisible(visiblePointKeys, aspect.bodyB)
    );
  }, [chart, visiblePointKeys]);

  const clearForecastState = (): void => {
    forecastRequestSequence.current += 1;
    setForecastParameters(null);
    setForecastPreview(null);
    setForecastError(null);
    setForecastStatus("idle");
  };

  const updateForm = <Field extends keyof FormState>(field: Field, value: FormState[Field]): void => {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
    setSaveStatus("idle");
    setSaveError(null);
    setSavedProfileId(null);
    setChart(null);
    setInterpretation(null);
    setInterpretationError(null);
    setTransitPreview(null);
    setTransitError(null);
    setTransitStatus("idle");
    clearForecastState();
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");
    setStatus("idle");

    if (field === "birthplaceName") {
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
    }
  };

  const updatePartnerForm = <Field extends keyof FormState>(field: Field, value: FormState[Field]): void => {
    setPartnerForm((current) => ({
      ...current,
      [field]: value
    }));
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");

    if (field === "birthplaceName") {
      setPartnerPlaceResults([]);
      setPartnerPlaceError(null);
      setPartnerPlaceSearchStatus("idle");
    }
  };

  const logout = async (): Promise<void> => {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setAuthToken(null);
    setAuthUser(null);
    setAuthStatus("idle");
    setSavedProfileId(null);
    setSaveStatus("idle");
    setSaveError(null);
    router.replace("/login");
  };

  const applyVisiblePointKeys = (settings: VisiblePointSettings): void => {
    if (orbApplyStatus === "loading") return;
    setVisiblePointKeys(settings);
    setCalculationProfile(undefined);
  };

  const resetForm = (): void => {
    setForm(initialForm);
    setPartnerForm(initialPartnerForm);
    setPointOrbs(defaultPointOrbs);
    setCalculationRules(newCalculationRules());
    setCalculationProfile(undefined);
    setVisiblePointKeys(defaultVisiblePointKeys);
    setChart(null);
    setInterpretation(null);
    setInterpretationError(null);
    setTransitPreview(null);
    setTransitError(null);
    setTransitStatus("idle");
    clearForecastState();
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");
    setStatus("idle");
    setSaveStatus("idle");
    setSaveError(null);
    setSavedProfileId(null);
    setPlaceResults([]);
    setPlaceError(null);
    setPlaceSearchStatus("idle");
    setPartnerPlaceResults([]);
    setPartnerPlaceError(null);
    setPartnerPlaceSearchStatus("idle");
  };

  const searchBirthplace = async (): Promise<void> => {
    if (form.birthplaceName.trim().length < 2) {
      setPlaceError("Введи щонайменше 2 символи для пошуку міста.");
      setPlaceSearchStatus("error");
      return;
    }

    setPlaceSearchStatus("loading");
    setPlaceError(null);

    try {
      const response = await searchPlaces(form.birthplaceName);
      setPlaceResults(response.results);
      setPlaceSearchStatus("ready");
    } catch (requestError) {
      setPlaceSearchStatus("error");
      setPlaceError(requestError instanceof Error ? requestError.message : "Unknown place search error");
    }
  };

  const selectBirthplace = (place: PlaceSearchResult): void => {
    setForm((current) => ({
      ...current,
      birthplaceName: place.displayName,
      countryCode: place.countryCode ?? "",
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      timezone: place.timezone ?? current.timezone
    }));
    setChart(null);
    setInterpretation(null);
    setInterpretationError(null);
    setTransitPreview(null);
    setTransitError(null);
    setTransitStatus("idle");
    clearForecastState();
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");
    setStatus("idle");
    setSaveStatus("idle");
    setSaveError(null);
    setSavedProfileId(null);
    setPlaceResults([]);
    setPlaceError(null);
    setPlaceSearchStatus("idle");
  };

  const searchPartnerBirthplace = async (): Promise<void> => {
    if (partnerForm.birthplaceName.trim().length < 2) {
      setPartnerPlaceError("Введи щонайменше 2 символи для пошуку міста.");
      setPartnerPlaceSearchStatus("error");
      return;
    }

    setPartnerPlaceSearchStatus("loading");
    setPartnerPlaceError(null);

    try {
      const response = await searchPlaces(partnerForm.birthplaceName);
      setPartnerPlaceResults(response.results);
      setPartnerPlaceSearchStatus("ready");
    } catch (requestError) {
      setPartnerPlaceSearchStatus("error");
      setPartnerPlaceError(requestError instanceof Error ? requestError.message : "Unknown place search error");
    }
  };

  const selectPartnerBirthplace = (place: PlaceSearchResult): void => {
    setPartnerForm((current) => ({
      ...current,
      birthplaceName: place.displayName,
      countryCode: place.countryCode ?? "",
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      timezone: place.timezone ?? current.timezone
    }));
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");
    setPartnerPlaceResults([]);
    setPartnerPlaceError(null);
    setPartnerPlaceSearchStatus("idle");
  };

  const buildNatalPayloadFromForm = (
    source: FormState,
    pointOrbSettings: PointOrbSettings = pointOrbs
  ): NatalPreviewPayload => ({
    birthDate: source.birthDate,
    birthTime: source.birthTimeKnown ? source.birthTime : source.birthTime || "12:00:00",
    birthTimeKnown: source.birthTimeKnown,
    timezone: source.timezone,
    latitude: Number(source.latitude),
    longitude: Number(source.longitude),
    houseSystem: source.houseSystem,
    zodiac: source.zodiac,
    pointOrbs: pointOrbSettings,
    calculationRules,
    calculationProfile: source.houseSystem === form.houseSystem && source.zodiac === form.zodiac ? calculationProfile : undefined,
    visiblePointKeys
  });

  const buildNatalPayload = (): NatalPreviewPayload => buildNatalPayloadFromForm(form);

  const refreshSavedProfiles = async (tokenOverride: string | null = authToken): Promise<void> => {
    setSavedProfilesStatus("loading");
    setSavedProfilesError(null);

    try {
      const response = await listBirthProfiles(tokenOverride);
      setSavedProfiles(response.profiles);
      setSavedProfilesStatus("ready");
    } catch (requestError) {
      setSavedProfilesStatus("error");
      setSavedProfilesError(requestError instanceof Error ? requestError.message : "Unknown saved profiles error");
    }
  };

  const openSavedChartsDrawer = async (): Promise<void> => {
    setIsUserMenuOpen(false);
    setIsSavedChartsDrawerOpen(true);
    await refreshSavedProfiles();
  };

  useEffect(() => {
    const now = new Date();
    const storedToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

    setTransitDateTime((current) => current || toDateTimeLocalValue(now));
    setForecastFromDateTime((current) => current || toDateTimeLocalValue(now));
    setForecastTargetYear((current) => current || String(now.getFullYear()));

    if (!storedToken) {
      const nextPath = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
      return;
    }

    setAuthToken(storedToken);
    setAuthStatus("loading");

    void getCurrentUser(storedToken)
      .then((response) => {
        setAuthUser(response.user);
        setAuthStatus("ready");
        void refreshSavedProfiles(storedToken);
      })
      .catch(() => {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        setAuthToken(null);
        setAuthUser(null);
        setAuthStatus("idle");
        const nextPath = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
      });
  }, [router]);

  const loadSavedProfileById = async (profileId: string): Promise<void> => {
    setEditingNatal(false);
    setLoadingProfileId(profileId);
    setSavedProfilesError(null);

    try {
      const response = await getBirthProfile(profileId, authToken);
      const detailedProfile = response.profile;
      const calculation = response.latestCalculation;

      setForm({
        displayName: detailedProfile.displayName,
        birthDate: detailedProfile.birthDate,
        birthTime: detailedProfile.birthTime ?? "12:00:00",
        birthTimeKnown: detailedProfile.birthTimeKnown,
        birthplaceName: detailedProfile.birthplaceName,
        countryCode: detailedProfile.countryCode ?? "",
        latitude: String(detailedProfile.latitude),
        longitude: String(detailedProfile.longitude),
        timezone: detailedProfile.timezone,
        houseSystem: detailedProfile.latestCalculation?.houseSystem ?? "koch",
        zodiac: detailedProfile.latestCalculation?.zodiacType ?? "tropical"
      });
      setSolarReturnLatitude(String(detailedProfile.latitude));
      setSolarReturnLongitude(String(detailedProfile.longitude));
      setSolarReturnPlaceName(detailedProfile.birthplaceName);
      setSolarReturnTimezone(detailedProfile.timezone);
      setProgressionLocation(undefined);
      setPointOrbs(calculation?.result.settings.pointOrbs ?? defaultPointOrbs);
      setCalculationRules(calculation?.result.settings.calculationRules ?? legacyCalculationRules());
      setCalculationProfile(calculation?.result.settings.calculationProfile);
      setVisiblePointKeys({ ...defaultVisiblePointKeys, ...calculation?.result.settings.visiblePointKeys });
      setChart(calculation?.result ?? null);
      setInterpretation(response.interpretation);
      setInterpretationError(null);
      setTransitPreview(null);
      setTransitError(null);
      setTransitStatus("idle");
      clearForecastState();
      setSynastryPreview(null);
      setSynastryError(null);
      setSynastryStatus("idle");
      setStatus(calculation ? "ready" : "idle");
      setSaveStatus("saved");
      setSaveError(null);
      setSavedProfileId(detailedProfile.id);
      setIsCurrentProfileOwned(detailedProfile.canEdit);
      setShareStatus("idle");
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
      setSavedProfilesStatus("ready");
      setActiveWorkspaceTab("interpretation");
      setIsSavedChartsDrawerOpen(false);
      const profilePath = `/workspace?chartId=${encodeURIComponent(detailedProfile.id)}`;

      if (`${window.location.pathname}${window.location.search}` !== profilePath) {
        router.replace(profilePath, { scroll: false });
      }
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unknown saved profile error";
      setSavedProfilesStatus("error");
      setSavedProfilesError(message);
      setStatus("error");
      setError("Не вдалося відкрити карту за посиланням. Вона видалена, приватна або недоступна.");
    } finally {
      setLoadingProfileId(null);
    }
  };

  const loadSavedProfile = async (profile: SavedBirthProfile): Promise<void> => {
    await loadSavedProfileById(profile.id);
  };

  const calculateNatalChartFromPayload = async (payload: NatalPreviewPayload, placeName = form.birthplaceName): Promise<void> => {
    setStatus("loading");
    setError(null);
    setInterpretationError(null);
    setInterpretation(null);
    setSynastryPreview(null);
    setSynastryError(null);
    setSynastryStatus("idle");
    clearForecastState();

    try {
      const [chartResult, interpretationResult] = await Promise.allSettled([
        requestNatalPreview(payload),
        requestNatalInterpretation(payload)
      ]);

      if (chartResult.status === "rejected") {
        throw chartResult.reason;
      }

      setChart(chartResult.value);
      setSolarReturnLatitude(String(payload.latitude));
      setSolarReturnLongitude(String(payload.longitude));
      setSolarReturnPlaceName(placeName);
      setSolarReturnTimezone(payload.timezone);
      setProgressionLocation(undefined);

      if (interpretationResult.status === "fulfilled") {
        setInterpretation(interpretationResult.value);
      } else {
        setInterpretationError(
          interpretationResult.reason instanceof Error
            ? interpretationResult.reason.message
            : "Unable to load interpretation"
        );
      }

      setStatus("ready");
    } catch (requestError) {
      setStatus("error");
      setError(requestError instanceof Error ? requestError.message : "Unknown API error");
    }
  };

  const applyCalculationProfile = async (config: CalculationProfileConfig, reference?: CalculationProfileReference): Promise<boolean> => {
    if (settingsRequestInFlight.current) return false;
    settingsRequestInFlight.current = true;
    setOrbApplyStatus("loading");
    setOrbApplyError(null);
    const profileIdToUpdate = isCurrentProfileOwned ? savedProfileId : null;

    try {
      const nextForm = { ...form, houseSystem: config.houseSystem, zodiac: config.zodiac };
      const payload: NatalPreviewPayload = {
        ...buildNatalPayloadFromForm(nextForm, config.pointOrbs),
        calculationRules: config.calculationRules,
        calculationProfile: reference,
        visiblePointKeys: config.visiblePointKeys
      };
      const [chartResult, interpretationResult] = await Promise.allSettled([
        profileIdToUpdate
          ? updateBirthProfileCalculation(profileIdToUpdate, { ...config, calculationProfile: reference }, authToken)
          : requestNatalPreview(payload),
        requestNatalInterpretation(payload)
      ]);

      if (latestPreviewInputs.current.transits[0] !== form) {
        setOrbApplyStatus("idle");
        return false;
      }

      if (chartResult.status === "rejected") {
        throw chartResult.reason;
      }

      setForm(nextForm);
      setPointOrbs(config.pointOrbs);
      setCalculationRules(config.calculationRules);
      setCalculationProfile(reference);
      setVisiblePointKeys(config.visiblePointKeys);
      setChart(chartResult.value);

      if (interpretationResult.status === "fulfilled") {
        setInterpretation(interpretationResult.value);
        setInterpretationError(null);
      } else {
        setInterpretation(null);
        setInterpretationError(
          interpretationResult.reason instanceof Error
            ? interpretationResult.reason.message
            : "Unable to update interpretation"
        );
      }

      setTransitPreview(null);
      setTransitError(null);
      setTransitStatus("idle");
      clearForecastState();
      setSynastryPreview(null);
      setSynastryError(null);
      setSynastryStatus("idle");
      setSaveStatus(profileIdToUpdate ? "saved" : "idle");
      setSaveError(null);
      setSavedProfileId(profileIdToUpdate);
      setIsCurrentProfileOwned(Boolean(profileIdToUpdate));
      setShareStatus("idle");
      setError(null);
      setStatus("ready");
      setOrbApplyStatus("idle");
      return true;
    } catch (requestError) {
      setOrbApplyStatus("error");
      setOrbApplyError(
        requestError instanceof Error ? requestError.message : "Не вдалося застосувати профіль розрахунку"
      );
      return false;
    } finally {
      settingsRequestInFlight.current = false;
    }
  };

  const applyPointOrbs = async (settings: PointOrbSettings): Promise<void> => {
    const settingKeys = new Set([...Object.keys(pointOrbs), ...Object.keys(settings)]);
    if (![...settingKeys].some((key) => pointOrbs[key] !== settings[key])) {
      if (!settingsRequestInFlight.current) setOrbApplyStatus("idle");
      setOrbApplyError(null);
      return;
    }
    if (!chart) {
      setPointOrbs(settings); setCalculationProfile(undefined); setOrbApplyStatus("idle"); setOrbApplyError(null);
      return;
    }
    await applyCalculationProfile({
      calculationRules, houseSystem: form.houseSystem, zodiac: form.zodiac, pointOrbs: settings, visiblePointKeys
    });
  };

  useEffect(() => {
    if (!authUser) {
      return;
    }

    const workspaceParams = new URLSearchParams(window.location.search);
    if (workspaceParams.has("forecastId") || workspaceParams.has("chartId")) return;

    const draftJson = window.localStorage.getItem(DASHBOARD_CHART_DRAFT_STORAGE_KEY);

    if (!draftJson) {
      return;
    }

    window.localStorage.removeItem(DASHBOARD_CHART_DRAFT_STORAGE_KEY);

    try {
      const draft = JSON.parse(draftJson) as DashboardChartDraft;

      setForm(buildFormFromDashboardDraft(draft));
      setPointOrbs(draft.natal.pointOrbs ?? defaultPointOrbs);
      setCalculationRules(draft.natal.calculationRules ?? legacyCalculationRules());
      setCalculationProfile(draft.natal.calculationProfile);
      setVisiblePointKeys({ ...defaultVisiblePointKeys, ...draft.natal.visiblePointKeys });
      setChart(null);
      setInterpretation(null);
      setInterpretationError(null);
      setTransitPreview(null);
      setTransitError(null);
      setTransitStatus("idle");
      clearForecastState();
      setSynastryPreview(null);
      setSynastryError(null);
      setSynastryStatus("idle");
      setSaveStatus("idle");
      setSaveError(null);
      setSavedProfileId(null);
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
      setActiveWorkspaceTab("interpretation");
      void calculateNatalChartFromPayload(draft.natal, draft.birthplaceName);
    } catch {
      setStatus("error");
      setError("Не вдалося відкрити розрахунок з дешборду.");
    }
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !authToken) {
      return;
    }

    const forecastIdFromUrl = new URLSearchParams(window.location.search).get("forecastId");
    if (forecastIdFromUrl) {
      let active = true;
      setArchiveLoading(true);
      setArchiveError(null);
      void getSavedForecast(forecastIdFromUrl, authToken).then(({ forecast: record }) => {
        if (!active) return;
        setEditingNatal(false);
        if (record.schemaVersion !== 1 || record.input.kind !== record.kind || record.result.chartType !== record.kind) {
          throw new Error("Цю версію збереженого прогнозу поки неможливо відкрити.");
        }
        const natal = record.kind === "synastry" ? record.input.parameters.subjectA : record.input.parameters.natal;
        const natalChart = record.kind === "synastry" ? record.result.subjectA : record.result.natal;
        setForm(formFromArchive(natal, record.input.context.subject));
        setChart(natalChart);
        setInterpretation(record.interpretation);
        setPointOrbs(record.input.parameters.pointOrbs ?? natalChart.settings.pointOrbs ?? defaultPointOrbs);
        setCalculationRules(natalChart.settings.calculationRules ?? legacyCalculationRules());
        setCalculationProfile(natalChart.settings.calculationProfile);
        setVisiblePointKeys({ ...defaultVisiblePointKeys, ...record.input.context.visiblePointKeys });
        setSolarReturnLatitude(String(natal.latitude));
        setSolarReturnLongitude(String(natal.longitude));
        setSolarReturnPlaceName(record.input.context.subject.birthplaceName);
        setSolarReturnTimezone(natal.timezone);
        setProgressionLocation(record.kind === "forecast" ? record.input.parameters.progressionLocation : undefined);
        setStatus("ready");
        setLoadedForecast(record);
        setForecastDrafts({});
        if (record.kind === "forecast") {
          const parameters = record.input.parameters;
          setForecastFromDateTime(parameters.progressionLocation && parameters.progressionTargetDateTime
            ? DateTime.fromISO(parameters.progressionTargetDateTime).setZone(parameters.progressionLocation.timezone).toFormat("yyyy-MM-dd'T'HH:mm:ss.SSS")
            : toForecastDateTimeInput(parameters.fromDateTime));
          setForecastTargetYear(String(parameters.targetYear));
          setForecastDays(String(parameters.days ?? 90));
          setSolarReturnLatitude(String(parameters.returnLatitude ?? natal.latitude));
          setSolarReturnLongitude(String(parameters.returnLongitude ?? natal.longitude));
          setSolarReturnTimezone(record.input.context.returnTimezone ?? (
            (parameters.returnLatitude ?? natal.latitude) === natal.latitude &&
            (parameters.returnLongitude ?? natal.longitude) === natal.longitude ? natal.timezone : "UTC"
          ));
          setSolarReturnPlaceName(record.input.context.returnPlaceName ?? (
            (parameters.returnLatitude ?? natal.latitude) === natal.latitude &&
            (parameters.returnLongitude ?? natal.longitude) === natal.longitude
              ? record.input.context.subject.birthplaceName : ""
          ));
          setForecastPreview(record.result);
          forecastRequestSequence.current += 1;
          setForecastParameters(parameters);
          setForecastStatus("ready");
          setActiveWorkspaceTab("forecast");
        } else if (record.kind === "transit") {
          setTransitDateTime(toForecastDateTimeInput(record.input.parameters.transitDateTime));
          setTransitPreview(record.result);
          setTransitStatus("ready");
          setActiveWorkspaceTab("forecast");
        } else {
          setPartnerForm(formFromArchive(record.input.parameters.subjectB, record.input.context.partner));
          setSynastryPreview(record.result);
          setSynastryStatus("ready");
          setActiveWorkspaceTab("synastry");
        }
      }).catch((requestError: unknown) => {
        if (active) setArchiveError(requestError instanceof Error ? requestError.message : "Не вдалося відкрити прогноз.");
      }).finally(() => { if (active) setArchiveLoading(false); });
      return () => { active = false; };
    }

    const profileIdFromUrl = new URLSearchParams(window.location.search).get("chartId");
    const legacyProfileId = window.localStorage.getItem(SAVED_PROFILE_OPEN_STORAGE_KEY);
    const profileId = profileIdFromUrl ?? legacyProfileId;

    if (!profileId) {
      return;
    }

    if (legacyProfileId) {
      window.localStorage.removeItem(SAVED_PROFILE_OPEN_STORAGE_KEY);
    }

    void loadSavedProfileById(profileId);
  }, [authUser, authToken, archiveLoadAttempt]);

  const deleteSavedProfile = async (profile: SavedBirthProfile): Promise<void> => {
    const confirmed = window.confirm(`Видалити карту "${profile.displayName}"?`);

    if (!confirmed) {
      return;
    }

    setDeletingProfileId(profile.id);
    setSavedProfilesError(null);

    try {
      const response = await deleteBirthProfile(profile.id, authToken);
      setSavedProfiles((current) => current.filter((savedProfile) => savedProfile.id !== response.deletedProfileId));

      if (savedProfileId === response.deletedProfileId) {
        setSavedProfileId(null);
        setIsCurrentProfileOwned(false);
        setSaveStatus("idle");
        setSaveError(null);
        setShareStatus("idle");
        router.replace("/workspace", { scroll: false });
      }

      setSavedProfilesStatus("ready");
    } catch (requestError) {
      setSavedProfilesStatus("error");
      setSavedProfilesError(requestError instanceof Error ? requestError.message : "Unknown delete profile error");
    } finally {
      setDeletingProfileId(null);
    }
  };

  const calculateNatalChart = async (): Promise<void> => {
    await calculateNatalChartFromPayload(buildNatalPayload());
  };

  const applyNatalEdit = async (next: FormState): Promise<void> => {
    const capturedInputs = latestPreviewInputs.current.transits;
    const payload = buildNatalPayloadFromForm(next);
    const [calculated, interpreted] = await Promise.allSettled([
      requestNatalPreview(payload), requestNatalInterpretation(payload)
    ]);
    if (!capturedInputs.every((value, index) => value === latestPreviewInputs.current.transits[index])) {
      throw new Error("Відкриту карту або її налаштування змінено. Повтори розрахунок.");
    }
    if (calculated.status === "rejected") throw calculated.reason;
    setForm(next);
    setChart(calculated.value);
    setStatus("ready"); setError(null);
    setInterpretation(interpreted.status === "fulfilled" ? interpreted.value : null);
    setInterpretationError(interpreted.status === "rejected" ? "Не вдалося завантажити трактовку." : null);
    setTransitPreview(null); setTransitStatus("idle"); setTransitError(null);
    clearForecastState();
    setSynastryPreview(null); setSynastryStatus("idle"); setSynastryError(null);
    setForecastDrafts({}); setLoadedForecast(null);
    setSavedProfileId(null); setSaveStatus("idle"); setSaveError(null); setShareStatus("idle");
    setSolarReturnLatitude(next.latitude); setSolarReturnLongitude(next.longitude);
    setSolarReturnPlaceName(next.birthplaceName); setSolarReturnTimezone(next.timezone);
    setProgressionLocation(undefined);
    const draft: DashboardChartDraft = { ...archiveSubject(next), natal: payload, createdAt: new Date().toISOString() };
    try { window.localStorage.setItem(DASHBOARD_CHART_DRAFT_STORAGE_KEY, JSON.stringify(draft)); } catch { /* The calculated chart remains usable without local storage. */ }
    router.replace("/workspace", { scroll: false });
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    await calculateNatalChart();
  };

  const saveProfile = async (): Promise<void> => {
    setSaveStatus("saving");
    setSaveError(null);

    try {
      const result = await saveBirthProfile(
        {
          ...buildNatalPayload(),
          displayName: form.displayName,
          birthplaceName: form.birthplaceName,
          countryCode: form.countryCode || undefined
        },
        authToken
      );

      setSavedProfileId(result.birthProfile.id);
      setIsCurrentProfileOwned(true);
      setSaveStatus("saved");
      setShareStatus("idle");
      if (!new URLSearchParams(window.location.search).has("forecastId")) {
        router.replace(`/workspace?chartId=${encodeURIComponent(result.birthProfile.id)}`, { scroll: false });
      }
      await refreshSavedProfiles();
    } catch (requestError) {
      setSaveStatus("error");
      setSaveError(requestError instanceof Error ? requestError.message : "Unknown API error");
    }
  };

  const shareProfile = async (): Promise<void> => {
    if (!savedProfileId || !isCurrentProfileOwned) {
      return;
    }

    setShareStatus("sharing");
    setSaveError(null);

    try {
      await shareBirthProfile(savedProfileId, authToken);
      const shareUrl = `${window.location.origin}/workspace?chartId=${encodeURIComponent(savedProfileId)}`;
      await window.navigator.clipboard.writeText(shareUrl);
      setShareStatus("copied");
    } catch (requestError) {
      setShareStatus("error");
      setSaveError(requestError instanceof Error ? requestError.message : "Не вдалося створити посилання");
    }
  };

  const calculateTransits = async (): Promise<void> => {
    if (!transitDateTime) {
      setTransitStatus("error");
      setTransitError("Вкажи дату і час транзиту.");
      return;
    }

    const selectedTransitDate = resolveForecastDateTime(
      transitDateTime,
      forecastDrafts.transits?.input.kind === "transit" ? forecastDrafts.transits.input.parameters.transitDateTime
        : loadedForecast?.kind === "transit" ? loadedForecast.input.parameters.transitDateTime : undefined
    );

    if (Number.isNaN(selectedTransitDate.getTime())) {
      setTransitStatus("error");
      setTransitError("Вкажи коректну дату і час транзиту.");
      return;
    }

    setTransitStatus("loading");
    setTransitError(null);

    const capturedInputs = latestPreviewInputs.current.transits;
    const inputsUnchanged = () => capturedInputs.every((value, index) => value === latestPreviewInputs.current.transits[index]);

    const parameters: TransitPreviewPayload = {
      transitDateTime: selectedTransitDate.toISOString(),
      natal: buildNatalPayload(),
      zodiac: form.zodiac,
      pointOrbs
    };
    try {
      const result = await requestTransitPreview(parameters);
      if (!inputsUnchanged()) return;

      setTransitPreview(result);
      setForecastDrafts((current) => ({ ...current, transits: {
        requestId: createForecastRequestId(),
        title: `Транзити: ${form.displayName}`.slice(0, 120),
        input: { kind: "transit", parameters, context: { subject: archiveSubject(form), visiblePointKeys } }
      } }));
      setTransitStatus("ready");
    } catch (requestError) {
      if (!inputsUnchanged()) return;
      setTransitStatus("error");
      setTransitError(requestError instanceof Error ? requestError.message : "Unknown transit API error");
    }
  };

  const calculateForecast = async (method: NonNullable<ForecastPreviewPayload["method"]> = "solar-return"): Promise<void> => {
    const needsReturns = ["solar-return", "overview", "all"].includes(method);
    const needsTransits = method === "transits" || method === "all";
    if (!forecastFromDateTime) {
      setForecastStatus("error");
      setForecastError("Вкажи стартову дату прогнозу.");
      return;
    }

    const selectedForecastDate = resolveForecastDateTime(
      forecastFromDateTime,
      forecastDrafts.forecast?.input.kind === "forecast" ? forecastDrafts.forecast.input.parameters.fromDateTime
        : loadedForecast?.kind === "forecast" ? loadedForecast.input.parameters.fromDateTime : undefined
    );
    const parsedTargetYear = Number(forecastTargetYear);
    const parsedDays = Number(forecastDays);
    const parsedReturnLatitude = Number(solarReturnLatitude);
    const parsedReturnLongitude = Number(solarReturnLongitude);

    if (Number.isNaN(selectedForecastDate.getTime())) {
      setForecastStatus("error");
      setForecastError("Вкажи коректну стартову дату прогнозу.");
      return;
    }

    if (needsReturns && (!Number.isInteger(parsedTargetYear) || parsedTargetYear < 1900 || parsedTargetYear > 2100)) {
      setForecastStatus("error");
      setForecastError("Рік соляра має бути між 1900 і 2100.");
      return;
    }

    if (needsTransits && (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 366)) {
      setForecastStatus("error");
      setForecastError("Період точних транзитів має бути від 1 до 366 днів.");
      return;
    }

    if (needsReturns && (
      !Number.isFinite(parsedReturnLatitude) ||
      parsedReturnLatitude < -90 ||
      parsedReturnLatitude > 90 ||
      !Number.isFinite(parsedReturnLongitude) ||
      parsedReturnLongitude < -180 ||
      parsedReturnLongitude > 180
    )) {
      setForecastStatus("error");
      setForecastError("Вкажи коректні координати місця соляра.");
      return;
    }

    setForecastStatus("loading");
    setForecastError(null);

    const sequence = ++forecastRequestSequence.current;
    const capturedInputs = latestPreviewInputs.current.forecast;
    const inputsUnchanged = () => sequence === forecastRequestSequence.current && capturedInputs.every((value, index) => value === latestPreviewInputs.current.forecast[index]);

    const parameters: ForecastPreviewPayload & { targetYear: number } = {
      method,
      includeProgressionCalendar: false,
      progressionLocation,
      progressionTargetDateTime: progressionLocation
        ? DateTime.fromISO(forecastFromDateTime, { zone: progressionLocation.timezone }).toUTC().toISO() ?? undefined
        : undefined,
      fromDateTime: selectedForecastDate.toISOString(),
      natal: buildNatalPayload(),
      targetYear: needsReturns ? parsedTargetYear : Math.max(1900, Math.min(2100, selectedForecastDate.getFullYear())),
      days: needsTransits ? parsedDays : undefined,
      returnLatitude: needsReturns ? parsedReturnLatitude : undefined,
      returnLongitude: needsReturns ? parsedReturnLongitude : undefined,
      zodiac: form.zodiac,
      pointOrbs
    };
    try {
      const result = await requestForecastPreview(parameters);
      if (!inputsUnchanged()) return;

      setForecastPreview(result);
      setForecastParameters(parameters);
      setForecastDrafts((current) => ({ ...current, forecast: {
        requestId: createForecastRequestId(),
        title: `${method === "solar-return" ? "Соляр" : method === "progression" ? "Прогресії" : method === "transits" ? "Транзити" : "Огляд"} ${parameters.targetYear}: ${form.displayName}`.slice(0, 120),
        input: { kind: "forecast", parameters, context: { subject: archiveSubject(form), visiblePointKeys, returnPlaceName: solarReturnPlaceName, returnTimezone: solarReturnTimezone } }
      } }));
      setForecastStatus("ready");
    } catch (requestError) {
      if (!inputsUnchanged()) return;
      setForecastStatus("error");
      setForecastError(requestError instanceof Error ? requestError.message : "Unknown forecast API error");
    }
  };

  const loadProgressionCalendar = async (): Promise<void> => {
    if (!forecastParameters || !forecastPreview?.secondaryProgression) return;
    const capturedPreview = forecastPreview;
    const sequence = forecastRequestSequence.current;
    const draft = forecastDrafts.forecast;
    const archivedInput = loadedForecast?.kind === "forecast" ? loadedForecast.input : null;
    const result = await requestProgressionCalendar(forecastParameters);
    if (sequence !== forecastRequestSequence.current) return;
    setForecastPreview((current) => current === capturedPreview ? { ...current, secondaryProgression: result } : current);
    const input = draft?.input.kind === "forecast" ? draft.input : archivedInput;
    if (input) setForecastDrafts((current) => ({ ...current, forecast: {
      requestId: createForecastRequestId(), title: draft?.title ?? loadedForecast?.title ?? "Повільні прогресії",
      input: { ...input, parameters: { ...input.parameters, includeProgressionCalendar: true } }
    } }));
  };

  const calculateSynastry = async (): Promise<void> => {
    setSynastryStatus("loading");
    setSynastryError(null);

    const capturedInputs = latestPreviewInputs.current.synastry;
    const inputsUnchanged = () => capturedInputs.every((value, index) => value === latestPreviewInputs.current.synastry[index]);

    const parameters: SynastryPreviewPayload = {
      subjectA: buildNatalPayload(),
      subjectB: buildNatalPayloadFromForm(partnerForm),
      zodiac: form.zodiac,
      pointOrbs
    };
    try {
      const result = await requestSynastryPreview(parameters);
      if (!inputsUnchanged()) return;

      setSynastryPreview(result);
      setForecastDrafts((current) => ({ ...current, synastry: {
        requestId: createForecastRequestId(),
        title: `Синастрія: ${form.displayName} + ${partnerForm.displayName}`.slice(0, 120),
        input: { kind: "synastry", parameters, context: {
          subject: archiveSubject(form), partner: archiveSubject(partnerForm), visiblePointKeys
        } }
      } }));
      setSynastryStatus("ready");
    } catch (requestError) {
      if (!inputsUnchanged()) return;
      setSynastryStatus("error");
      setSynastryError(requestError instanceof Error ? requestError.message : "Unknown synastry API error");
    }
  };

  const activePreview = activeWorkspaceTab === "forecast" ? forecastPreview ?? transitPreview
    : activeWorkspaceTab === "transits" ? transitPreview
    : activeWorkspaceTab === "synastry" ? synastryPreview : null;
  const saveControls = [
    { tab: "forecast", draft: forecastDrafts.forecast, preview: forecastPreview, status: forecastStatus },
    { tab: "forecast", draft: forecastDrafts.transits, preview: transitPreview, status: transitStatus },
    { tab: "synastry", draft: forecastDrafts.synastry, preview: synastryPreview, status: synastryStatus }
  ];

  if (!authUser) {
    return (
      <main className="app-shell-background flex min-h-screen items-center justify-center px-4 text-foreground">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardDescription className="font-semibold uppercase text-primary">ZORIA ASTROPROCESSOR</CardDescription>
            <CardTitle>Перевіряю сесію</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Якщо сесії немає, відкриється сторінка авторизації.</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="app-shell-background min-h-screen overflow-x-hidden px-3 py-3 text-foreground sm:px-6 sm:py-5 lg:px-8">
      <div className="mx-auto w-full">
        <header className="mb-4 flex flex-col gap-3 sm:mb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase text-primary">ZORIA ASTROPROCESSOR</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-normal sm:text-3xl">Робоча зона</h1>
              <Button size="icon" variant="secondary" disabled={!chart || status === "loading"} title="Редагувати дані карти" aria-label="Редагувати дані карти" onClick={() => setEditingNatal(true)}><Pencil /></Button>
              <Button
                size="icon"
                variant="secondary"
                type="button"
                title="Налаштування карти"
                aria-label="Відкрити налаштування карти"
                onClick={() => setIsSettingsDrawerOpen(true)}
              >
                <Settings2 />
              </Button>
              {chart && savedProfileId && isCurrentProfileOwned && status !== "loading" ? (
                <span className="inline-flex items-center gap-1.5">
                <Button asChild size="icon" variant="secondary">
                  <a href={`/knowledge?source=${encodeURIComponent(savedProfileId)}`} target="_blank" rel="noopener noreferrer"
                    title="Нове спостереження · Beta" aria-label="Створити спостереження з цієї карти у новій вкладці · Beta">
                    <NotebookPen />
                  </a>
                </Button>
                <BetaBadge />
                </span>
              ) : null}
              {chart && authToken && status === "ready" && orbApplyStatus !== "loading" ? <KnowledgeMatches chart={chart} token={authToken} /> : null}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Button className="min-w-0 px-3" variant="secondary" type="button" onClick={() => router.push("/")}>
              <LayoutDashboard />
              Дешборд
            </Button>
            <HeaderAccountMenu
              isOpen={isUserMenuOpen}
              status={authStatus}
              user={authUser}
              onLogout={logout}
              onOpenChange={setIsUserMenuOpen}
              onOpenSavedCharts={openSavedChartsDrawer}
              onOpenSavedForecasts={() => { setIsUserMenuOpen(false); setIsForecastArchiveOpen(true); }}
            />
          </div>
        </header>

        {archiveLoading ? <p role="status" className="mb-4 text-sm text-muted-foreground">Відкриваю збережений прогноз…</p> : null}
        {archiveError ? (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
            <span className="text-destructive">{archiveError}</span>
            <Button variant="secondary" onClick={() => setArchiveLoadAttempt((current) => current + 1)}><RefreshCw />Повторити</Button>
          </div>
        ) : null}
        {isForecastArchiveOpen && authToken ? <SavedForecastsDrawer token={authToken} onClose={() => setIsForecastArchiveOpen(false)} /> : null}

        <SavedChartsDrawer
          deletingProfileId={deletingProfileId}
          error={savedProfilesError}
          isOpen={isSavedChartsDrawerOpen}
          loadingProfileId={loadingProfileId}
          profiles={savedProfiles}
          status={savedProfilesStatus}
          onClose={() => setIsSavedChartsDrawerOpen(false)}
          onDelete={deleteSavedProfile}
          onLoad={loadSavedProfile}
          onRefresh={refreshSavedProfiles}
        />

        <ChartSettingsDrawer
          token={authToken}
          calculationRules={calculationRules}
          calculationProfile={calculationProfile}
          houseSystem={form.houseSystem}
          zodiac={form.zodiac}
          onApplyProfile={applyCalculationProfile}
          isOpen={isSettingsDrawerOpen}
          orbApplyError={orbApplyError}
          orbApplyStatus={orbApplyStatus}
          pointOrbs={pointOrbs}
          visiblePointKeys={visiblePointKeys}
          onApplyOrbs={applyPointOrbs}
          onApplyVisiblePoints={applyVisiblePointKeys}
          onClose={() => setIsSettingsDrawerOpen(false)}
        />

        {editingNatal ? <NatalDataEditor initial={form} onClose={() => setEditingNatal(false)} onApply={applyNatalEdit} /> : null}
        <section className={cn("grid items-start gap-4 xl:h-[calc(100dvh-7.5rem)] xl:min-h-[640px] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:overflow-hidden", (archiveLoading || (archiveError && !chart)) && "hidden")}>
          <div className="min-w-0 space-y-4 xl:h-full xl:overflow-y-auto xl:pr-1">
            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 sm:p-5">
                <div className="min-w-0 space-y-1">
                  <CardDescription className="font-semibold uppercase text-primary">
                    {chart?.settings.houseSystem ?? "koch"}
                    {chart ? ` · ${chart.settings.calculationRules?.lunarNodeType === "mean" ? "Середній вузол" : "Істинний вузол"}` : ""}
                  </CardDescription>
                  <CardTitle className="truncate">{form.displayName}</CardTitle>
                  {chart && !loadingProfileId ? (
                    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground" aria-label="Натальні дані відкритої карти">
                      <time dateTime={form.birthDate} className="whitespace-nowrap tabular-nums">
                        {new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${form.birthDate}T12:00:00Z`))}
                      </time>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap tabular-nums">
                        {form.birthTimeKnown ? (form.birthTime.length === 5 ? `${form.birthTime}:00` : form.birthTime) : "Час невідомий"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{form.birthplaceName || "Місце не вказано"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]" title="Часовий пояс народження">{form.timezone}</span>
                    </p>
                  ) : null}
                  <p className="break-words text-xs text-muted-foreground">
                    {calculationProfile ? `${calculationProfile.name} · v${calculationProfile.revision}` : rulershipModelLabels[calculationRules.rulershipModel]}
                  </p>
                </div>
                <div className="flex gap-2">
                  {savedProfileId && isCurrentProfileOwned ? (
                    <Button
                      size="icon"
                      variant="secondary"
                      type="button"
                      title={shareStatus === "copied" ? "Посилання скопійовано" : "Поділитися картою"}
                      aria-label="Поділитися картою"
                      disabled={shareStatus === "sharing"}
                      onClick={() => void shareProfile()}
                    >
                      {shareStatus === "sharing" ? <RefreshCw className="animate-spin" /> : <Share2 />}
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="secondary"
                    type="button"
                    aria-label="Зберегти карту"
                    disabled={saveStatus === "saving" || orbApplyStatus === "loading"}
                    onClick={saveProfile}
                  >
                    <Save />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="px-2 pb-4 sm:px-5 sm:pb-5">
                <ChartWheel chart={chart} visiblePointKeys={visiblePointKeys} observationContext={observationContext} />
                <div className="mt-3 grid gap-2 min-[420px]:grid-cols-3 sm:mt-5">
                  <StatusBadge status={chart?.engine.status ?? "idle"} />
                  <Badge variant="secondary" className="justify-center py-2">
                    {chart ? `${visiblePlacements.length}/${placements.length} точок` : "0 точок"}
                  </Badge>
                  <Badge variant="secondary" className="justify-center py-2">
                    {chart ? `${visibleAspects.length}/${chart.aspects.length} аспектів` : "0 аспектів"}
                  </Badge>
                </div>

                <SaveStateMessage error={saveError} profileId={savedProfileId} status={saveStatus} />
                {shareStatus === "copied" ? (
                  <div className="mt-3 rounded-lg border border-primary/25 bg-primary/10 p-3 text-sm text-primary">
                    Посилання на карту скопійовано. Карта доступна тим, хто має це посилання.
                  </div>
                ) : null}
                {shareStatus === "error" ? (
                  <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {saveError ?? "Не вдалося створити посилання"}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <div className="space-y-3">
              <WorkspaceTabList activeTab={activeWorkspaceTab} onChange={setActiveWorkspaceTab} />

              <div className="space-y-3" role="tabpanel">
                <div hidden={activeWorkspaceTab !== "events"}>
                  <EventSearch natal={buildNatalPayload()} token={authToken} disabled={status !== "ready" || orbApplyStatus === "loading"} />
                </div>
                {saveControls.map((control) => control.draft && control.preview && authToken ? (
                  <div key={control.draft.requestId} hidden={activeWorkspaceTab !== control.tab}>
                    <ForecastSaveControl draft={control.draft} token={authToken} disabled={control.status !== "ready" || orbApplyStatus === "loading"} />
                  </div>
                ) : null)}
                {loadedForecast && activePreview && loadedForecast.result === activePreview ? (
                  <div className="space-y-2 border-b pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{forecastKindLabels[loadedForecast.kind]}</Badge>
                      <time className="text-xs text-muted-foreground" dateTime={loadedForecast.createdAt}>{formatSavedProfileCreatedAt(loadedForecast.createdAt)}</time>
                    </div>
                    <h2 className="break-words text-base font-semibold">{loadedForecast.title}</h2>
                    {loadedForecast.notes ? <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{loadedForecast.notes}</p> : null}
                  </div>
                ) : null}
                {activeWorkspaceTab === "interpretation" ? (
                  <InterpretationCard error={interpretationError} interpretation={interpretation} status={status} />
                ) : null}

                {activeWorkspaceTab === "forecast" ? (
                  <ForecastModuleCard
                    key={loadedForecast?.id ?? "current-forecast"}
                    openTransits={loadedForecast?.kind === "transit"}
                    transitContent={<TransitForecastCard
                      error={transitError} preview={transitPreview} status={transitStatus}
                      transitDateTime={transitDateTime} onCalculate={calculateTransits}
                      onTransitDateTimeChange={(value) => {
                        setTransitDateTime(value);
                        setTransitPreview(null);
                        setTransitError(null);
                        setTransitStatus("idle");
                      }} />}
                    days={forecastDays}
                    error={forecastError}
                    fromDateTime={forecastFromDateTime}
                    preview={forecastPreview}
                    onLoadCalendar={loadProgressionCalendar}
                    status={forecastStatus}
                    returnLatitude={solarReturnLatitude}
                    returnLongitude={solarReturnLongitude}
                    returnPlaceName={solarReturnPlaceName}
                    returnTimezone={solarReturnTimezone}
                    progressionLocation={progressionLocation}
                    onProgressionLocationChange={(place) => {
                      if (place && !place.timezone) {
                        setForecastError("Для цього міста не визначено часовий пояс. Обери інший результат пошуку.");
                        return;
                      }
                      setProgressionLocation(place ? { name: place.displayName, latitude: place.latitude, longitude: place.longitude, timezone: place.timezone! } : undefined);
                      clearForecastState();
                    }}
                    targetYear={forecastTargetYear}
                    onCalculate={calculateForecast}
                    onDaysChange={(value) => {
                      setForecastDays(value);
                      clearForecastState();
                    }}
                    onFromDateTimeChange={(value) => {
                      setForecastFromDateTime(value);
                      const selectedDate = DateTime.fromISO(value);
                      if (selectedDate.isValid) setForecastTargetYear(String(selectedDate.year));
                      clearForecastState();
                    }}
                    onReturnPlaceChange={(place) => {
                      setSolarReturnLatitude(String(place.latitude));
                      setSolarReturnLongitude(String(place.longitude));
                      setSolarReturnPlaceName(place.displayName);
                      setSolarReturnTimezone(place.timezone ?? "UTC");
                      clearForecastState();
                    }}
                    onTargetYearChange={(value) => {
                      setForecastTargetYear(value);
                      clearForecastState();
                    }}
                  />
                ) : null}

                {activeWorkspaceTab === "synastry" ? (
                  <SynastryCard
                    error={synastryError}
                    form={partnerForm}
                    placeError={partnerPlaceError}
                    placeResults={partnerPlaceResults}
                    placeSearchStatus={partnerPlaceSearchStatus}
                    preview={synastryPreview}
                    status={synastryStatus}
                    subjectAName={form.displayName}
                    onCalculate={calculateSynastry}
                    onPlaceSearch={searchPartnerBirthplace}
                    onPlaceSelect={selectPartnerBirthplace}
                    onUpdate={updatePartnerForm}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-col gap-3 xl:h-full">
            <div role="tablist" aria-label="Робочі матеріали" className="flex shrink-0 gap-2">
              <Button role="tab" aria-selected={rightPanel === "tables"} variant={rightPanel === "tables" ? "secondary" : "ghost"} onClick={() => setRightPanel("tables")}><Activity />Таблиці</Button>
              <Button role="tab" aria-selected={rightPanel === "consultation"} variant={rightPanel === "consultation" ? "secondary" : "ghost"} onClick={() => { setRightPanel("consultation"); setConsultationOpened(true); }}><BookOpenText />Консультація</Button>
            </div>
            <div hidden={rightPanel !== "tables"} className="min-h-0 flex-1">
              <ProfessionalDataCard aspects={visibleAspects} chart={chart} placements={visiblePlacements} observationContext={observationContext} />
            </div>
            {consultationOpened && authToken && authUser ? <div hidden={rightPanel !== "consultation"} className="min-h-0 flex-1 overflow-y-auto border-t bg-background/90 p-3 sm:p-5">
              <ConsultationPanel key={savedProfileId ?? "unsaved"} token={authToken} userId={authUser.id} sourceProfileId={isCurrentProfileOwned ? savedProfileId : null} sourceName={form.displayName} />
            </div> : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function WorkspaceTabList({
  activeTab,
  onChange
}: {
  activeTab: WorkspaceTab;
  onChange: (tab: WorkspaceTab) => void;
}) {
  return (
    <div className="mobile-tab-scroll flex snap-x gap-1 overflow-x-auto rounded-lg border bg-card p-1" role="tablist" aria-label="Робочі модулі">
      {workspaceTabs.map((tab) => (
        <button
          aria-selected={activeTab === tab.key}
          className={cn(
            "min-h-10 shrink-0 snap-start rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeTab === tab.key
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          )}
          key={`workspace-tab-${tab.key}`}
          role="tab"
          type="button"
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function HeaderAccountMenu({
  isOpen,
  status,
  user,
  onLogout,
  onOpenChange,
  onOpenSavedCharts,
  onOpenSavedForecasts
}: {
  isOpen: boolean;
  status: "idle" | "loading" | "ready" | "error";
  user: AuthUser;
  onLogout: () => Promise<void>;
  onOpenChange: (isOpen: boolean) => void;
  onOpenSavedCharts: () => Promise<void>;
  onOpenSavedForecasts: () => void;
}) {
  return (
    <div className="relative min-w-0 sm:min-w-64">
      {isOpen ? (
        <button
          aria-label="Закрити меню користувача"
          className="fixed inset-0 z-40 cursor-default"
          tabIndex={-1}
          type="button"
          onClick={() => onOpenChange(false)}
        />
      ) : null}
      <Button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="h-auto w-full justify-between gap-3 px-3 py-2 lg:min-w-64"
        variant="secondary"
        type="button"
        onClick={() => onOpenChange(!isOpen)}
      >
        <span className="grid min-w-0 text-left leading-tight">
          <span className="truncate text-sm font-semibold">{user.username}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
      </Button>

      {isOpen ? (
        <div
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[calc(100vw-1.5rem)] max-w-72 rounded-lg border bg-card p-1 text-card-foreground shadow-xl sm:w-full sm:min-w-64 lg:w-72"
          role="menu"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{user.username}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <Badge className="mt-2" variant="secondary">
              {status === "loading" ? "Сесія перевіряється" : "Залогінено"}
            </Badge>
          </div>
          <Separator className="my-1" />
          <AccountMenuLinks isAdmin={authUser?.role === "ADMIN"} />
          <button
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="menuitem"
            type="button"
            onClick={() => void onOpenSavedCharts()}
          >
            <FolderOpen className="h-4 w-4 text-primary" />
            Збережені карти
          </button>
          <button
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="menuitem" type="button" onClick={onOpenSavedForecasts}
          >
            <Archive className="h-4 w-4 text-primary" />Збережені прогнози
          </button>
          <button
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="menuitem"
            type="button"
            onClick={() => void onLogout()}
          >
            <LogOut className="h-4 w-4" />
            Вийти
          </button>
        </div>
      ) : null}
    </div>
  );
}

function NatalDataEditor({ initial, onApply, onClose }: {
  initial: FormState; onApply: (next: FormState) => Promise<void>; onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [automaticTimezone, setAutomaticTimezone] = useState(initial.timezone);
  const [locked, setLocked] = useState(true);
  const [hours, setHours] = useState(String(birthTimezoneOffsetHours(initial.birthDate, initial.birthTime, initial.birthTimeKnown, initial.timezone) ?? ""));
  const [pendingPlace, setPendingPlace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  useEffect(() => {
    setDraft(initial);
    setHours(String(birthTimezoneOffsetHours(initial.birthDate, initial.birthTime, initial.birthTimeKnown, initial.timezone) ?? ""));
  }, [initial]);
  const update = (field: keyof FormState, value: string | boolean) => {
    setDraft(current => ({ ...current, [field]: value })); setApplied(false);
  };
  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || pendingPlace) return;
    const zone = locked ? fixedTimezoneFromHours(hours) : automaticTimezone;
    if (!zone || !draft.latitude.trim() || !draft.longitude.trim()) { setError("Вкажи коректні координати й часовий пояс."); return; }
    setBusy(true); setError(null); setApplied(false);
    try { await onApply({ ...draft, timezone: zone }); setApplied(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Не вдалося перерахувати карту."); }
    finally { setBusy(false); }
  };
  return <section className="mb-4 border-y bg-card/80 p-4" aria-label="Редагування натальних даних">
    <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Дані карти та релокація</h2><Button size="icon" variant="ghost" disabled={busy} aria-label="Закрити редагування" onClick={onClose}><X /></Button></div>
    <form onSubmit={submitEdit}><fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Назва карти"><Input required value={draft.displayName} onChange={e => update("displayName", e.target.value)} /></Field>
      <Field label="Дата народження"><BirthDateInput value={draft.birthDate} onValueChange={value => update("birthDate", value)} /></Field>
      <Field label="Час народження"><BirthTimeInput required={draft.birthTimeKnown} disabled={!draft.birthTimeKnown} value={draft.birthTime} onValueChange={value => update("birthTime", value)} /></Field>
      <label className="flex items-center gap-2"><Checkbox checked={draft.birthTimeKnown} onCheckedChange={value => update("birthTimeKnown", value === true)} />Час відомий</label>
      <div className="min-w-0 sm:col-span-2"><Field label="Місто" cityHelp><ReturnPlaceSearch label="Місто карти" name={draft.birthplaceName} onPendingChange={setPendingPlace} onSelect={place => {
        setAutomaticTimezone(place.timezone ?? "");
        setDraft(current => ({ ...current, birthplaceName: place.displayName, countryCode: place.countryCode ?? "", latitude: String(place.latitude), longitude: String(place.longitude),
          timezone: place.timezone || current.timezone })); setApplied(false);
      }} /></Field></div>
      <Field label="Широта"><Input required type="number" step="any" min={-90} max={90} value={draft.latitude} onChange={e => update("latitude", e.target.value)} /></Field>
      <Field label="Довгота"><Input required type="number" step="any" min={-180} max={180} value={draft.longitude} onChange={e => update("longitude", e.target.value)} /></Field>
      <label className="flex items-center gap-2"><Checkbox checked={locked} onCheckedChange={value => {
        if (value === true) setHours(String(birthTimezoneOffsetHours(draft.birthDate, draft.birthTime, draft.birthTimeKnown, automaticTimezone) ?? ""));
        setLocked(value === true); setApplied(false);
      }} />Зафіксувати часовий пояс</label>
      <Field label="UTC, годин"><Input type="number" min={-12} max={14} step="any" disabled={!locked} value={locked ? hours : birthTimezoneOffsetHours(draft.birthDate, draft.birthTime, draft.birthTimeKnown, automaticTimezone) ?? ""} onChange={e => { setHours(e.target.value); setApplied(false); }} /></Field>
      <div className="flex items-end gap-2"><Button type="submit" disabled={busy || pendingPlace}><RefreshCw />{busy ? "Розраховую…" : "Застосувати"}</Button>{applied ? <span role="status" className="text-sm">Оновлено</span> : null}</div>
    </fieldset>{error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}</form>
  </section>;
}

function ChartExpandButton() {
  const button = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const change = () => setExpanded(document.fullscreenElement === button.current?.parentElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  return <Button ref={button} type="button" size="icon" variant="secondary" className="absolute right-1 top-1 z-10 print:hidden"
    title={error ? "Повноекранний режим недоступний у цьому браузері" : expanded ? "Згорнути карту" : "Карта на весь екран"}
    aria-label={expanded ? "Згорнути карту" : "Карта на весь екран"} onClick={async () => {
      try { if (expanded) await document.exitFullscreen(); else await button.current?.parentElement?.requestFullscreen(); }
      catch { setError(true); }
    }}>{expanded ? <Minimize /> : <Maximize />}</Button>;
}

function BirthDataCard({
  error,
  form,
  placeError,
  placeResults,
  placeSearchStatus,
  status,
  onPlaceSearch,
  onPlaceSelect,
  onReset,
  onSubmit,
  onUpdate
}: {
  error: string | null;
  form: FormState;
  placeError: string | null;
  placeResults: PlaceSearchResult[];
  placeSearchStatus: "idle" | "loading" | "ready" | "error";
  status: "idle" | "loading" | "ready" | "error";
  onPlaceSearch: () => Promise<void>;
  onPlaceSelect: (place: PlaceSearchResult) => void;
  onReset: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onUpdate: <Field extends keyof FormState>(field: Field, value: FormState[Field]) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Birth data</CardDescription>
          <CardTitle>Дані народження</CardTitle>
        </div>
        <Button size="icon" variant="secondary" type="button" aria-label="Налаштування">
          <Settings2 />
        </Button>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <Field label="Назва карти">
            <Input value={form.displayName} onChange={(event) => onUpdate("displayName", event.target.value)} />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <Field label="Дата">
              <BirthDateInput
                value={form.birthDate}
                onValueChange={(value) => onUpdate("birthDate", value)}
              />
            </Field>
            <Field label="Час">
              <BirthTimeInput
                disabled={!form.birthTimeKnown}
                value={form.birthTime}
                onValueChange={(value) => onUpdate("birthTime", value)}
              />
            </Field>
          </div>

          <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3 text-sm leading-5">
            <Checkbox
              checked={form.birthTimeKnown}
              className="mt-0.5"
              onCheckedChange={(checked) => onUpdate("birthTimeKnown", checked === true)}
            />
            <span>
              <span className="block font-medium">Час народження відомий</span>
              <span className="text-muted-foreground">
                Якщо вимкнути, карта рахує планети на 12:00 локального часу без Ascendant, MC і домів.
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <Label>Місце</Label>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Input
                value={form.birthplaceName}
                onChange={(event) => onUpdate("birthplaceName", event.target.value)}
              />
              <Button
                variant="secondary"
                type="button"
                disabled={placeSearchStatus === "loading"}
                onClick={onPlaceSearch}
              >
                <Search />
                {placeSearchStatus === "loading" ? "Шукаю" : "Пошук"}
              </Button>
            </div>
            <PlaceSearchPanel
              error={placeError}
              results={placeResults}
              status={placeSearchStatus}
              onSelect={onPlaceSelect}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <Field label="Широта">
              <Input value={form.latitude} onChange={(event) => onUpdate("latitude", event.target.value)} />
            </Field>
            <Field label="Довгота">
              <Input value={form.longitude} onChange={(event) => onUpdate("longitude", event.target.value)} />
            </Field>
          </div>

          <Field label="Часовий пояс">
            <Input value={form.timezone} onChange={(event) => onUpdate("timezone", event.target.value)} />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
            <Field label="Система домів">
              <Select value={form.houseSystem} onValueChange={(value) => onUpdate("houseSystem", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {houseSystems.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="Зодіак">
              <Select
                value={form.zodiac}
                onValueChange={(value) => onUpdate("zodiac", value as NatalPreviewPayload["zodiac"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tropical">Тропічний</SelectItem>
                  <SelectItem value="sidereal">Сидеричний</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <Button type="submit" disabled={status === "loading"}>
              <Calculator />
              {status === "loading" ? "Рахую" : "Розрахувати"}
            </Button>
            <Button variant="secondary" type="button" onClick={onReset}>
              <RotateCcw />
              Скинути
            </Button>
          </div>

          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

function OrbSettingsCard({
  error,
  pointOrbs,
  status,
  onApply,
  onReset,
  onUpdate
}: {
  error: string | null;
  pointOrbs: PointOrbSettings;
  status: "idle" | "loading" | "error";
  onApply: () => Promise<void>;
  onReset: () => void;
  onUpdate: (key: string, value: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Settings2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Orbs</CardDescription>
          <CardTitle>Налаштування орбісів</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {orbSettingRows.map(([key, label]) => (
            <label className="grid grid-cols-[minmax(0,1fr)_92px] items-center gap-2 text-sm" key={key}>
              <span className="min-w-0 truncate">
                <span className="mr-2 inline-flex w-7 font-semibold text-primary">{planetGlyphs[key] ?? "•"}</span>
                {label}
              </span>
              <Input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={pointOrbs[key] ?? 0}
                onChange={(event) => onUpdate(key, event.target.value)}
              />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button disabled={status === "loading"} variant="secondary" type="button" onClick={onReset}>
            <RotateCcw />
            Скинути
          </Button>
          <Button disabled={status === "loading"} type="button" onClick={() => void onApply()}>
            {status === "loading" ? <RefreshCw className="animate-spin" /> : <Check />}
            {status === "loading" ? "Оновлюю карту" : "Застосувати"}
          </Button>
        </div>
        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ChartObjectSettingsCard({
  visiblePointKeys,
  onApply,
  onPreset,
  onReset,
  onToggle
}: {
  visiblePointKeys: VisiblePointSettings;
  onApply: () => void;
  onPreset: (preset: "all" | "classical") => void;
  onReset: () => void;
  onToggle: (key: string, checked: boolean) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Settings2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Objects</CardDescription>
          <CardTitle>Планети і точки</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" type="button" onClick={() => onPreset("all")}>
            Усі точки
          </Button>
          <Button size="sm" variant="secondary" type="button" onClick={() => onPreset("classical")}>
            Базові
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {chartObjectRows.map(([key, label]) => (
            <label
              className="flex min-h-9 items-center gap-3 rounded-md border bg-muted/20 px-3 py-2 text-sm"
              key={key}
            >
              <Checkbox checked={isPointVisible(visiblePointKeys, key)} onCheckedChange={(checked) => onToggle(key, checked === true)} />
              <span className="min-w-0 flex-1 truncate">
                <span className="mr-2 inline-flex w-7 font-semibold text-primary">{planetGlyphs[key] ?? "•"}</span>
                {label}
              </span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button variant="secondary" type="button" onClick={onReset}>
            <RotateCcw />
            Скинути
          </Button>
          <Button type="button" onClick={onApply}>
            <Check />
            Застосувати
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSettingsDrawer({
  token,
  calculationRules,
  calculationProfile,
  houseSystem,
  zodiac,
  onApplyProfile,
  isOpen,
  orbApplyError,
  orbApplyStatus,
  pointOrbs,
  visiblePointKeys,
  onApplyOrbs,
  onApplyVisiblePoints,
  onClose
}: {
  token: string | null;
  calculationRules: CalculationRules;
  calculationProfile?: CalculationProfileReference;
  houseSystem: string;
  zodiac: "tropical" | "sidereal";
  onApplyProfile: (config: CalculationProfileConfig, reference?: CalculationProfileReference) => Promise<boolean>;
  isOpen: boolean;
  orbApplyError: string | null;
  orbApplyStatus: "idle" | "loading" | "error";
  pointOrbs: PointOrbSettings;
  visiblePointKeys: VisiblePointSettings;
  onApplyOrbs: (settings: PointOrbSettings) => Promise<void>;
  onApplyVisiblePoints: (settings: VisiblePointSettings) => void;
  onClose: () => void;
}) {
  const [orbDraft, setOrbDraft] = useState<PointOrbSettings>(pointOrbs);
  const [visiblePointsDraft, setVisiblePointsDraft] = useState<VisiblePointSettings>(visiblePointKeys);
  const [rulesDraft, setRulesDraft] = useState<CalculationRules>(calculationRules);
  const [houseSystemDraft, setHouseSystemDraft] = useState(houseSystem);
  const [zodiacDraft, setZodiacDraft] = useState(zodiac);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setOrbDraft({ ...pointOrbs });
      setVisiblePointsDraft({ ...visiblePointKeys });
      setRulesDraft(structuredClone(calculationRules));
      setHouseSystemDraft(houseSystem);
      setZodiacDraft(zodiac);
    }

    wasOpenRef.current = isOpen;
  }, [isOpen, pointOrbs, visiblePointKeys, calculationRules, houseSystem, zodiac]);

  if (!isOpen) {
    return null;
  }

  const updateOrbDraft = (key: string, value: string): void => {
    const nextValue = Number(value);

    setOrbDraft((current) => ({
      ...current,
      [key]: Number.isFinite(nextValue) ? Math.max(0, Math.min(15, nextValue)) : 0
    }));
  };

  const setVisiblePointsPreset = (preset: "all" | "classical"): void => {
    setVisiblePointsDraft(
      Object.fromEntries(
        chartObjectRows.map(([key]) => [
          key,
          preset === "all" || primaryPlanetOrder.includes(key) || key === "asc" || key === "mc"
        ])
      ) as VisiblePointSettings
    );
  };

  return (
    <div className="fixed inset-0 z-50">
      <button
        aria-label="Закрити налаштування карти"
        className="absolute inset-0 h-full w-full bg-background/70 backdrop-blur-sm"
        type="button"
        onClick={onClose}
      />
      <aside
        aria-label="Налаштування карти"
        className="absolute right-0 top-0 flex h-[100dvh] w-full max-w-[700px] flex-col border-l bg-background text-foreground shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b p-4 sm:p-5">
          <div className="space-y-1">
            <p className="text-sm font-semibold uppercase text-primary">Chart settings</p>
            <h2 className="text-lg font-semibold tracking-normal">Налаштування карти</h2>
          </div>
          <Button size="icon" variant="ghost" type="button" aria-label="Закрити" onClick={onClose}>
            <X />
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5">
          {token ? <CalculationProfilesEditor
            token={token}
            config={{ calculationRules: rulesDraft, houseSystem: houseSystemDraft, zodiac: zodiacDraft, pointOrbs: orbDraft, visiblePointKeys: visiblePointsDraft }}
            reference={calculationProfile}
            busy={orbApplyStatus === "loading"}
            applyError={orbApplyError}
            onChange={(config) => {
              setRulesDraft(config.calculationRules); setHouseSystemDraft(config.houseSystem); setZodiacDraft(config.zodiac);
              setOrbDraft(config.pointOrbs); setVisiblePointsDraft(config.visiblePointKeys);
            }}
            onApply={onApplyProfile}
          /> : null}
          <OrbSettingsCard
            error={orbApplyError}
            pointOrbs={orbDraft}
            status={orbApplyStatus}
            onApply={() => onApplyOrbs({ ...orbDraft })}
            onReset={() => setOrbDraft({ ...defaultPointOrbs })}
            onUpdate={updateOrbDraft}
          />
          <ChartObjectSettingsCard
            visiblePointKeys={visiblePointsDraft}
            onApply={() => onApplyVisiblePoints({ ...visiblePointsDraft })}
            onPreset={setVisiblePointsPreset}
            onReset={() => setVisiblePointsDraft({ ...defaultVisiblePointKeys })}
            onToggle={(key, checked) =>
              setVisiblePointsDraft((current) => ({
                ...current,
                [key]: checked
              }))
            }
          />
        </div>
      </aside>
    </div>
  );
}

function SavedChartsDrawer({
  deletingProfileId,
  error,
  isOpen,
  loadingProfileId,
  profiles,
  status,
  onClose,
  onDelete,
  onLoad,
  onRefresh
}: {
  deletingProfileId: string | null;
  error: string | null;
  isOpen: boolean;
  loadingProfileId: string | null;
  profiles: SavedBirthProfile[];
  status: "idle" | "loading" | "ready" | "error";
  onClose: () => void;
  onDelete: (profile: SavedBirthProfile) => Promise<void>;
  onLoad: (profile: SavedBirthProfile) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        aria-label="Закрити збережені карти"
        className="absolute inset-0 h-full w-full bg-background/70 backdrop-blur-sm"
        type="button"
        onClick={onClose}
      />
      <aside
        aria-label="Збережені карти"
        className="absolute right-0 top-0 flex h-[100dvh] w-full max-w-md flex-col border-l bg-background text-foreground shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b p-4 sm:p-5">
          <div className="space-y-1">
            <p className="text-sm font-semibold uppercase text-primary">Saved charts</p>
            <h2 className="text-lg font-semibold tracking-normal">Збережені карти</h2>
          </div>
          <div className="flex gap-2">
            <Button
              size="icon"
              variant="secondary"
              type="button"
              aria-label="Оновити список"
              disabled={status === "loading"}
              onClick={() => void onRefresh()}
            >
              <RefreshCw className={cn(status === "loading" && "animate-spin")} />
            </Button>
            <Button size="icon" variant="ghost" type="button" aria-label="Закрити" onClick={onClose}>
              <X />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5">
          {status === "idle" ? (
            <p className="text-sm text-muted-foreground">Онови список, щоб побачити останні збережені карти.</p>
          ) : null}

          {status === "error" ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error ?? "Не вдалося завантажити збережені карти"}
            </div>
          ) : null}

          {status === "ready" && profiles.length === 0 ? (
            <p className="text-sm text-muted-foreground">Збережених карт ще немає.</p>
          ) : null}

          {profiles.length > 0 ? (
            <div className="space-y-2">
              {profiles.map((profile) => {
                const isLoading = loadingProfileId === profile.id;
                const isDeleting = deletingProfileId === profile.id;
                const isBusy = isLoading || isDeleting;

                return (
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2 rounded-lg border bg-card p-2"
                    key={profile.id}
                  >
                    <button
                      className="grid min-w-0 gap-1 rounded-md px-2 py-1 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70"
                      disabled={isBusy}
                      type="button"
                      onClick={() => void onLoad(profile)}
                    >
                      <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                        {isLoading ? (
                          <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-primary" />
                        ) : (
                          <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                        )}
                        <span className="truncate">{profile.displayName}</span>
                      </span>
                      <span className="pl-6 text-xs text-muted-foreground">
                        {profile.birthDate} · {profile.birthTimeKnown ? profile.birthTime : "час невідомий"}
                      </span>
                      <span className="truncate pl-6 text-xs text-muted-foreground">{profile.birthplaceName}</span>
                      <span className="pl-6 text-xs text-muted-foreground">
                        Створено: {formatSavedProfileCreatedAt(profile.createdAt)}
                      </span>
                    </button>
                    <Button
                      size="icon"
                      variant="destructive"
                      type="button"
                      aria-label={`Видалити карту ${profile.displayName}`}
                      disabled={isBusy}
                      onClick={() => void onDelete(profile)}
                    >
                      {isDeleting ? <RefreshCw className="animate-spin" /> : <Trash2 />}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function Field({ children, label, cityHelp = false }: { children: ReactNode; label: string; cityHelp?: boolean }) {
  return (
    <div className="space-y-2">
      {cityHelp ? <div className="flex items-center gap-1"><Label>{label}</Label><CitySearchHelp /></div> : <Label>{label}</Label>}
      {children}
    </div>
  );
}

function InterpretationCard({
  error,
  interpretation,
  status
}: {
  error: string | null;
  interpretation: NatalInterpretationPreview | null;
  status: "idle" | "loading" | "ready" | "error";
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <BookOpenText className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Interpretation</CardDescription>
          <CardTitle>Базова трактовка</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === "loading" ? (
          <div className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
            Готую базові трактування...
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {!interpretation && status !== "loading" && !error ? (
          <p className="text-sm text-muted-foreground">Розрахуй карту, щоб побачити перший шар інтерпретації.</p>
        ) : null}

        {interpretation ? (
          <>
            <p className="rounded-lg border bg-muted/40 p-3 text-sm leading-6 text-muted-foreground">
              {interpretation.summary}
            </p>
            <div className="space-y-3">
              {interpretation.highlights.map((highlight) => (
                <article className="rounded-lg border p-4" key={highlight.factorKey}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{highlight.title}</h3>
                    <Badge variant="outline">{highlight.source}</Badge>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{highlight.body}</p>
                </article>
              ))}
            </div>
            {interpretation.missingFactorKeys.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Missing content: {interpretation.missingFactorKeys.join(", ")}
              </p>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ForecastModuleCard({
  onLoadCalendar,
  transitContent,
  openTransits = false,
  progressionLocation,
  onProgressionLocationChange,
  days,
  error,
  fromDateTime,
  preview,
  returnLatitude,
  returnLongitude,
  returnPlaceName,
  returnTimezone,
  status,
  targetYear,
  onCalculate,
  onDaysChange,
  onFromDateTimeChange,
  onReturnPlaceChange,
  onTargetYearChange
}: {
  onLoadCalendar: () => Promise<void>;
  transitContent: ReactNode;
  openTransits?: boolean;
  progressionLocation?: ForecastPreviewPayload["progressionLocation"];
  onProgressionLocationChange: (place: PlaceSearchResult | null) => void;
  days: string;
  error: string | null;
  fromDateTime: string;
  preview: ForecastPreviewResult | null;
  returnLatitude: string;
  returnLongitude: string;
  returnPlaceName: string;
  returnTimezone: string;
  status: "idle" | "loading" | "ready" | "error";
  targetYear: string;
  onCalculate: (method: NonNullable<ForecastPreviewPayload["method"]>) => Promise<void>;
  onDaysChange: (value: string) => void;
  onFromDateTimeChange: (value: string) => void;
  onReturnPlaceChange: (place: PlaceSearchResult) => void;
  onTargetYearChange: (value: string) => void;
}) {
  const [activeForecastView, setActiveForecastView] = useState<
    "overview" | "solar-return" | "progression" | "transits"
  >(openTransits ? "transits" : preview?.method && preview.method !== "all" ? preview.method : preview ? "overview" : "solar-return");
  const [returnPlacePending, setReturnPlacePending] = useState(false);
  const [progressionPlacePending, setProgressionPlacePending] = useState(false);
  const [progressionPlaceReset, setProgressionPlaceReset] = useState(0);
  const exactTransits = (preview?.exactTransits ?? []).filter(event => transitFilterPoints.includes(event.bodyB));
  const highPriorityTransits = exactTransits.filter((event) => event.strength === "high").length;
  const methodReady = Boolean(preview && (!preview.method || preview.method === "all" || preview.method === activeForecastView));
  const showReturns = activeForecastView === "solar-return" || activeForecastView === "overview";
  const methodTabs = (
    <div className="flex gap-1 overflow-x-auto rounded-lg border bg-muted/40 p-1" role="tablist" aria-label="Методи прогнозування">
      {([
        ["overview", "Огляд"], ["solar-return", "Соляр"],
        ["progression", "Повільні прогресії"], ["transits", "Транзити"]
      ] as const).map(([key, label]) => (
        <button key={key} type="button" role="tab" aria-selected={activeForecastView === key}
          disabled={status === "loading"} onClick={() => setActiveForecastView(key)}
          className={cn("min-h-9 shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeForecastView === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:bg-background/70 hover:text-foreground")}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Calculator className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Forecast v1</CardDescription>
          <CardTitle>Прогностичний модуль</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {methodTabs}
        <div className="grid gap-3 lg:grid-cols-[1.2fr_0.7fr_0.7fr_auto]">
          <Field label="Дата прогнозу / початок року прогресій">
            <Input
              type="datetime-local"
              step="0.001"
              value={fromDateTime}
              onChange={(event) => onFromDateTimeChange(event.target.value)}
            />
          </Field>
          {activeForecastView === "transits" ? <Field label="Днів транзитів">
            <Input
              min={1}
              max={366}
              type="number"
              value={days}
              onChange={(event) => onDaysChange(event.target.value)}
            />
          </Field> : null}
          {showReturns ? <Field label="Рік соляра">
            <Input
              min={1900}
              max={2100}
              type="number"
              value={targetYear}
              onChange={(event) => onTargetYearChange(event.target.value)}
            />
          </Field> : null}
          <div className="flex items-end">
            <Button type="button" disabled={status === "loading" || (showReturns && returnPlacePending) || (activeForecastView === "progression" && progressionPlacePending)} onClick={() => void onCalculate(activeForecastView)}>
              <Activity />
              {status === "loading" ? "Рахую" : "Порахувати"}
            </Button>
          </div>
        </div>

        <Button type="button" variant="outline" onClick={() => onFromDateTimeChange(
          progressionLocation ? DateTime.now().setZone(progressionLocation.timezone).toFormat("yyyy-MM-dd'T'HH:mm:ss") : toDateTimeLocalValue(new Date())
        )}><CalendarDays className="h-4 w-4" />Сьогодні</Button>

        {showReturns ? <div className="space-y-2 border-t pt-3">
          <Field label="Місце соляра" cityHelp>
            <ReturnPlaceSearch key={`${returnLatitude}:${returnLongitude}:${returnPlaceName}`}
              name={returnPlaceName} onSelect={onReturnPlaceChange} onPendingChange={setReturnPlacePending} />
          </Field>
          {returnPlacePending ? <p role="status" className="text-xs text-muted-foreground">Вибери місто зі списку.</p> : null}
          {!returnPlaceName && !returnPlacePending ? (
            <p className="text-xs text-muted-foreground">Збережене місце: {returnLatitude}, {returnLongitude}</p>
          ) : null}
        </div> : null}

        {activeForecastView === "progression" ? <div className="flex items-end gap-2 border-t pt-3">
          <div className="min-w-0 flex-1">
            <Field label="Локальна карта повільних прогресій" cityHelp>
              <ReturnPlaceSearch key={`${progressionPlaceReset}:${progressionLocation ? `${progressionLocation.latitude}:${progressionLocation.longitude}` : "birth"}`}
                label="Місто локальної карти" name={progressionLocation?.name ?? ""}
                onSelect={(place) => { onProgressionLocationChange(place); if (!place.timezone) setProgressionPlacePending(true); }} onPendingChange={setProgressionPlacePending} />
            </Field>
            <p className="mt-1 text-xs text-muted-foreground">{progressionLocation?.timezone ?? "Місце народження"}</p>
          </div>
          <Button type="button" variant="outline" size="icon" title="Повернути місце народження" aria-label="Повернути місце народження"
            disabled={!progressionLocation && !progressionPlacePending} onClick={() => { onProgressionLocationChange(null); setProgressionPlacePending(false); setProgressionPlaceReset((value) => value + 1); }}><RotateCcw className="h-4 w-4" /></Button>
        </div> : null}

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {!preview && status !== "loading" && !error ? (
          <p className="text-sm text-muted-foreground">
            Прогноз ще не розраховано.
          </p>
        ) : null}

        <div className="space-y-4">
            {!methodReady && status !== "loading" ? <p className="text-sm text-muted-foreground">Обраний метод ще не розраховано.</p> : null}

            {preview && methodReady && activeForecastView === "overview" ? (
              <div className="space-y-4" role="tabpanel">
                <div className="grid gap-2 sm:grid-cols-3">
                  <ForecastMetric label="Соляр" value={preview.solarReturn ? formatSolarMoment(preview.solarReturn.exactAt, returnTimezone) : "n/a"} />
                  <ForecastMetric label="Лунар" value={preview.lunarReturn ? formatDateTimeCompact(preview.lunarReturn.exactAt) : "n/a"} />
                  {(!preview.method || preview.method === "all") ? <ForecastMetric label="Точних транзитів" value={`${exactTransits.length} · ${highPriorityTransits} сильних`} /> : null}
                </div>

                <div className="grid gap-3 lg:grid-cols-2">
                  <ReturnEventPanel event={preview.solarReturn} title="Соляр" />
                  <ReturnEventPanel event={preview.lunarReturn} title="Лунар" />
                </div>
              </div>
            ) : null}

            {preview?.secondaryProgression && methodReady && activeForecastView === "progression" ? (
              <div role="tabpanel">
                <SecondaryProgressionPanel key={preview.generatedAt} progression={preview.secondaryProgression} onLoadCalendar={onLoadCalendar} />
              </div>
            ) : null}

            {preview && methodReady && activeForecastView === "solar-return" ? (
              <div role="tabpanel">
                <SolarReturnPanel event={preview.solarReturn} natal={preview.natal} placeName={returnPlaceName} timezone={returnTimezone} />
              </div>
            ) : null}

            {activeForecastView === "transits" ? (
              <div className="space-y-2" role="tabpanel">
                {transitContent}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Точні дати транзитів</h3>
                  <Badge variant="secondary">{methodReady ? exactTransits.length : "—"}</Badge>
                </div>
                {methodReady ? <ExactTransitsTable events={exactTransits} /> : null}
              </div>
            ) : null}

            {methodReady ? preview?.warnings.map((warning) => (
              <div
                className="rounded-lg border border-astro-amber/30 bg-astro-amber/10 p-3 text-sm text-astro-amber"
                key={`forecast-warning-${warning.code}`}
              >
                {warning.message}
              </div>
            )) : null}
          </div>
      </CardContent>
    </Card>
  );
}

function ForecastMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}

const getTimelineSourceClass = (source: ForecastTimelineSource): string => {
  switch (source) {
    case "transit":
      return "border-[var(--aspect-harmonious)]/40 bg-[var(--aspect-harmonious)]/10 text-[var(--aspect-harmonious)]";
    case "secondary-progression":
      return "border-astro-violet/40 bg-astro-violet/10 text-astro-violet";
    case "solar-arc":
      return "border-primary/40 bg-primary/10 text-primary";
    case "solar-return":
      return "border-astro-coral/40 bg-astro-coral/10 text-astro-coral";
    case "lunar-return":
      return "border-astro-teal/40 bg-astro-teal/10 text-astro-teal";
    default:
      return "";
  }
};

const formatTimelineDay = (dateTime: string): string =>
  new Intl.DateTimeFormat("uk-UA", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(dateTime));

const formatTimelineEventTitle = (event: ForecastTimelineEvent): string => {
  if (event.source === "solar-return") {
    return "Повернення Сонця до натальної довготи";
  }

  if (event.source === "lunar-return") {
    return "Повернення Місяця до натальної довготи";
  }

  const sourcePoint = event.bodyA
    ? `${planetGlyphs[event.bodyA] ?? ""} ${planetLabelsUk[event.bodyA] ?? event.bodyA}`.trim()
    : "Точка";
  const targetPoint = event.bodyB
    ? `${planetGlyphs[event.bodyB] ?? ""} ${planetLabelsUk[event.bodyB] ?? event.bodyB}`.trim()
    : "натальна точка";

  return `${sourcePoint} ${aspectLabels[event.aspectType ?? ""] ?? event.aspectType ?? "аспект"} ${targetPoint}`;
};

const forecastCalendarSources: ForecastTimelineSource[] = [
  "transit",
  "secondary-progression",
  "solar-arc",
  "solar-return",
  "lunar-return"
];

const forecastWeekdaysUk = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

const formatForecastMonth = (monthKey: string): string =>
  new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${monthKey}-01T00:00:00.000Z`)
  );

const buildForecastMonthKeys = (fromDateTime: string, days: number): string[] => {
  const start = new Date(fromDateTime);

  if (Number.isNaN(start.getTime())) {
    return [];
  }

  const safeDays = Number.isFinite(days) ? Math.max(1, Math.min(366, days)) : 90;
  const end = new Date(start.getTime() + (safeDays - 1) * 86_400_000);
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1);
  const monthKeys: string[] = [];

  while (cursor.getTime() <= endMonth) {
    monthKeys.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return monthKeys;
};

const buildForecastCalendarDays = (monthKey: string): Array<string | null> => {
  const [yearText, monthText] = monthKey.split("-");
  const year = Number(yearText);
  const monthIndex = Number(monthText) - 1;
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const mondayOffset = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<string | null> = Array.from({ length: mondayOffset }, () => null);

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${monthKey}-${String(day).padStart(2, "0")}`);
  }

  while (cells.length < 42) {
    cells.push(null);
  }

  return cells;
};

const formatCalendarEventLabel = (event: ForecastTimelineEvent): string => {
  if (event.source === "solar-return") {
    return "☉ Соляр";
  }

  if (event.source === "lunar-return") {
    return "☽ Лунар";
  }

  return `${planetGlyphs[event.bodyA ?? ""] ?? event.bodyA ?? "•"} ${aspectGlyphs[event.aspectType ?? ""] ?? ""} ${planetGlyphs[event.bodyB ?? ""] ?? event.bodyB ?? "•"}`;
};

function ForecastCalendarPanel({
  days,
  events,
  fromDateTime
}: {
  days: number;
  events: ForecastTimelineEvent[];
  fromDateTime: string;
}) {
  const [enabledSources, setEnabledSources] = useState<ForecastTimelineSource[]>(forecastCalendarSources);
  const [strengthFilter, setStrengthFilter] = useState<"all" | "high" | "medium" | "low">("all");
  const [pointFilter, setPointFilter] = useState("all");
  const [houseFilter, setHouseFilter] = useState("all");
  const [monthIndex, setMonthIndex] = useState(0);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<ForecastTimelineEvent | null>(null);
  const monthKeys = useMemo(() => buildForecastMonthKeys(fromDateTime, days), [days, fromDateTime]);
  const safeMonthIndex = Math.min(monthIndex, Math.max(0, monthKeys.length - 1));
  const activeMonthKey = monthKeys[safeMonthIndex] ?? "";

  useEffect(() => {
    setMonthIndex(0);
    setSelectedDayKey(null);
    setSelectedEvent(null);
  }, [days, fromDateTime]);

  const filteredEvents = useMemo(
    () =>
      events.filter(
        (event) =>
          enabledSources.includes(event.source) &&
          (strengthFilter === "all" || event.strength === strengthFilter) &&
          (pointFilter === "all" || event.bodyA === pointFilter || event.bodyB === pointFilter) &&
          (houseFilter === "all" || event.natalHouse === Number(houseFilter))
      ),
    [enabledSources, events, houseFilter, pointFilter, strengthFilter]
  );
  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, ForecastTimelineEvent[]>();

    for (const event of filteredEvents) {
      const dayKey = event.exactAt.slice(0, 10);
      grouped.set(dayKey, [...(grouped.get(dayKey) ?? []), event]);
    }

    return grouped;
  }, [filteredEvents]);
  const calendarDays = activeMonthKey ? buildForecastCalendarDays(activeMonthKey) : [];
  const activeMonthDays = [...eventsByDay.entries()]
    .filter(([dayKey]) => dayKey.startsWith(activeMonthKey))
    .sort(([leftDay], [rightDay]) => leftDay.localeCompare(rightDay));
  const confirmedDays = [...eventsByDay.values()].filter((dayEvents) =>
    dayEvents.some((event) => event.confirmationSources.length > 1)
  ).length;

  const toggleSource = (source: ForecastTimelineSource, checked: boolean): void => {
    setEnabledSources((current) =>
      checked ? [...new Set([...current, source])] : current.filter((item) => item !== source)
    );
  };

  const resetFilters = (): void => {
    setEnabledSources(forecastCalendarSources);
    setStrengthFilter("all");
    setPointFilter("all");
    setHouseFilter("all");
  };

  return (
    <section className="space-y-4 rounded-lg border bg-muted/15 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Forecast calendar</p>
            <h3 className="mt-1 text-base font-semibold">Професійний календар прогнозів</h3>
          </div>
        </div>
        <Badge variant="secondary">підтвердження ±3 доби</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <ForecastMetric label="Відібрано подій" value={`${filteredEvents.length}/${events.length}`} />
        <ForecastMetric label="Активних методів" value={String(enabledSources.length)} />
        <ForecastMetric label="Днів із підтвердженням" value={String(confirmedDays)} />
      </div>

      <div className="space-y-3 rounded-lg border bg-background p-3">
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-5">
          {forecastCalendarSources.map((source) => (
            <label
              className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-xs font-medium"
              key={`forecast-source-filter-${source}`}
            >
              <Checkbox
                checked={enabledSources.includes(source)}
                onCheckedChange={(checked) => toggleSource(source, checked === true)}
              />
              <span className="truncate">{forecastTimelineSourceLabelsUk[source]}</span>
            </label>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
          <Select value={strengthFilter} onValueChange={(value) => setStrengthFilter(value as typeof strengthFilter)}>
            <SelectTrigger aria-label="Фільтр сили події">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі рівні сили</SelectItem>
              <SelectItem value="high">Висока сила</SelectItem>
              <SelectItem value="medium">Середня сила</SelectItem>
              <SelectItem value="low">Низька сила</SelectItem>
            </SelectContent>
          </Select>
          <Select value={pointFilter} onValueChange={setPointFilter}>
            <SelectTrigger aria-label="Фільтр планети">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі планети й точки</SelectItem>
              {[...primaryPlanetOrder, "asc", "mc"].map((pointKey) => (
                <SelectItem value={pointKey} key={`forecast-point-filter-${pointKey}`}>
                  {planetGlyphs[pointKey] ?? "•"} {planetLabelsUk[pointKey] ?? pointKey.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={houseFilter} onValueChange={setHouseFilter}>
            <SelectTrigger aria-label="Фільтр натального дому">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі натальні доми</SelectItem>
              {Array.from({ length: 12 }, (_, index) => String(index + 1)).map((house) => (
                <SelectItem value={house} key={`forecast-house-filter-${house}`}>
                  {house} дім
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" onClick={resetFilters}>
            <RotateCcw className="h-4 w-4" />
            Скинути
          </Button>
        </div>
      </div>

      {activeMonthKey ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Button
              aria-label="Попередній місяць"
              disabled={safeMonthIndex === 0}
              size="icon"
              type="button"
              variant="outline"
              onClick={() => setMonthIndex((current) => Math.max(0, current - 1))}
            >
              <ChevronLeft />
            </Button>
            <div className="text-center">
              <h4 className="text-base font-semibold capitalize">{formatForecastMonth(activeMonthKey)}</h4>
              <p className="text-xs text-muted-foreground">{safeMonthIndex + 1} з {monthKeys.length}</p>
            </div>
            <Button
              aria-label="Наступний місяць"
              disabled={safeMonthIndex >= monthKeys.length - 1}
              size="icon"
              type="button"
              variant="outline"
              onClick={() => setMonthIndex((current) => Math.min(monthKeys.length - 1, current + 1))}
            >
              <ChevronRight />
            </Button>
          </div>

          <div className="space-y-2 md:hidden">
            {activeMonthDays.length > 0 ? (
              activeMonthDays.map(([dayKey, dayEvents]) => {
                const isConfirmed = dayEvents.some((event) => event.confirmationSources.length > 1);

                return (
                  <div className={cn("rounded-lg border bg-background p-2", isConfirmed && "border-primary/30 bg-primary/[0.035]")} key={`forecast-mobile-day-${dayKey}`}>
                    <button
                      className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      type="button"
                      onClick={() => setSelectedDayKey(dayKey)}
                    >
                      <span className="text-sm font-semibold">{formatTimelineDay(`${dayKey}T12:00:00.000Z`)}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {isConfirmed ? <Check className="h-4 w-4 text-primary" aria-label="Підтверджено кількома методами" /> : null}
                        <Badge variant="secondary">{dayEvents.length}</Badge>
                      </span>
                    </button>
                    <div className="mt-1 grid gap-1.5">
                      {dayEvents.map((event) => (
                        <button
                          className={cn(
                            "grid min-h-12 min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md border px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            getTimelineSourceClass(event.source)
                          )}
                          key={`forecast-mobile-event-${event.id}`}
                          type="button"
                          onClick={() => setSelectedEvent(event)}
                        >
                          <span className="text-xs font-semibold">{formatCalendarEventLabel(event)}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium">{formatTimelineEventTitle(event)}</span>
                            <span className="mt-0.5 block text-[10px] opacity-75">
                              {formatDateTimeCompact(event.exactAt)}
                              {event.sequenceTotal > 1 ? ` · ${event.sequenceIndex}/${event.sequenceTotal}` : ""}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="rounded-lg border bg-background p-4 text-sm text-muted-foreground">
                У цьому місяці немає подій з поточними фільтрами.
              </p>
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-lg border bg-background md:block">
            <div className="min-w-[840px]">
              <div className="grid grid-cols-7 border-b bg-muted/35">
                {forecastWeekdaysUk.map((weekday) => (
                  <div className="px-2 py-2 text-center text-xs font-semibold text-muted-foreground" key={weekday}>
                    {weekday}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {calendarDays.map((dayKey, index) => {
                  const dayEvents = dayKey ? eventsByDay.get(dayKey) ?? [] : [];
                  const isConfirmed = dayEvents.some((event) => event.confirmationSources.length > 1);

                  return (
                    <div
                      className={cn(
                        "min-h-[132px] border-b border-r p-1.5",
                        !dayKey && "bg-muted/20",
                        isConfirmed && "bg-primary/[0.045]"
                      )}
                      key={`forecast-calendar-cell-${activeMonthKey}-${index}`}
                    >
                      {dayKey ? (
                        <>
                          <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                            <button
                              className="text-xs font-semibold tabular-nums hover:text-primary"
                              type="button"
                              onClick={() => setSelectedDayKey(dayKey)}
                            >
                              {Number(dayKey.slice(-2))}
                            </button>
                            {isConfirmed ? <Check className="h-3.5 w-3.5 text-primary" aria-label="Підтверджено кількома методами" /> : null}
                          </div>
                          <div className="space-y-1">
                            {dayEvents.slice(0, 3).map((event) => (
                              <button
                                className={cn(
                                  "flex h-7 w-full items-center gap-1 overflow-hidden rounded-md border px-1.5 text-left text-[10px] font-medium transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  getTimelineSourceClass(event.source)
                                )}
                                key={`forecast-calendar-event-${event.id}`}
                                title={formatTimelineEventTitle(event)}
                                type="button"
                                onClick={() => setSelectedEvent(event)}
                              >
                                <span className="truncate">{formatCalendarEventLabel(event)}</span>
                                {event.sequenceTotal > 1 ? (
                                  <span className="ml-auto shrink-0 tabular-nums">{event.sequenceIndex}/{event.sequenceTotal}</span>
                                ) : null}
                              </button>
                            ))}
                            {dayEvents.length > 3 ? (
                              <button
                                className="px-1 text-left text-[10px] font-medium text-primary hover:underline"
                                type="button"
                                onClick={() => setSelectedDayKey(dayKey)}
                              >
                                +{dayEvents.length - 3} подій
                              </button>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {selectedDayKey && selectedDayKey.startsWith(activeMonthKey) ? (
            <div className="space-y-2 rounded-lg border bg-background p-3">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold">{formatTimelineDay(`${selectedDayKey}T12:00:00.000Z`)}</h4>
                <Badge variant="secondary">{(eventsByDay.get(selectedDayKey) ?? []).length}</Badge>
              </div>
              {(eventsByDay.get(selectedDayKey) ?? []).length > 0 ? (
                <div className="grid gap-2 md:grid-cols-2">
                  {(eventsByDay.get(selectedDayKey) ?? []).map((event) => (
                    <button
                      className="flex min-h-12 items-center gap-3 rounded-md border bg-muted/20 px-3 py-2 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      key={`forecast-day-agenda-${event.id}`}
                      type="button"
                      onClick={() => setSelectedEvent(event)}
                    >
                      <Badge className={cn("shrink-0", getTimelineSourceClass(event.source))} variant="outline">
                        {formatCalendarEventLabel(event)}
                      </Badge>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium">{formatTimelineEventTitle(event)}</span>
                        <span className="mt-0.5 block text-[10px] text-muted-foreground">
                          {formatDateTimeCompact(event.exactAt)}
                          {event.sequenceTotal > 1 ? ` · ${event.sequenceIndex}/${event.sequenceTotal}` : ""}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Немає подій з поточними фільтрами.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="rounded-lg border bg-background p-4 text-sm text-muted-foreground">
          Вкажи коректний початок і тривалість прогнозу.
        </p>
      )}

      <ForecastEventDrawer event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </section>
  );
}

function ForecastEventDrawer({ event, onClose }: { event: ForecastTimelineEvent | null; onClose: () => void }) {
  if (!event) {
    return null;
  }

  const phaseLabels: Record<string, string> = {
    applying: "сходиться",
    separating: "розходиться",
    exact: "точний",
    stationary: "стаціонарний"
  };
  const strengthLabels: Record<string, string> = {
    high: "висока",
    medium: "середня",
    low: "низька"
  };

  return (
    <div className="fixed inset-0 z-[70]">
      <button
        aria-label="Закрити деталі прогнозної події"
        className="absolute inset-0 h-full w-full bg-background/70 backdrop-blur-sm"
        type="button"
        onClick={onClose}
      />
      <aside
        aria-label="Деталі прогнозної події"
        className="absolute right-0 top-0 flex h-[100dvh] w-full max-w-[640px] flex-col border-l bg-background text-foreground shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b p-4 sm:gap-4 sm:p-5">
          <div className="min-w-0 space-y-2">
            <Badge className={getTimelineSourceClass(event.source)} variant="outline">
              {forecastTimelineSourceLabelsUk[event.source]}
            </Badge>
            <h2 className="text-lg font-semibold tracking-normal">{formatTimelineEventTitle(event)}</h2>
            <p className="text-sm text-muted-foreground">{formatTimelineDay(event.exactAt)} · {formatDateTimeCompact(event.exactAt)}</p>
          </div>
          <Button aria-label="Закрити" size="icon" type="button" variant="ghost" onClick={onClose}>
            <X />
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:space-y-5 sm:p-5">
          <div className="grid gap-2 sm:grid-cols-2">
            <ForecastMetric label="Сила" value={`${strengthLabels[event.strength] ?? event.strength} · ${event.score.toFixed(1)}`} />
            <ForecastMetric label="Фаза" value={phaseLabels[event.phase ?? "exact"] ?? event.phase ?? "точний"} />
            <ForecastMetric label="Натальний дім" value={event.natalHouse ? `${event.natalHouse} дім` : "n/a"} />
            <ForecastMetric
              label="Прохід"
              value={event.sequenceTotal > 1 ? `${event.sequenceIndex} з ${event.sequenceTotal}` : "одиночний"}
            />
          </div>

          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Точність розрахунку</h3>
              {event.orb !== undefined ? <Badge variant="secondary">орб {event.orb.toFixed(2)}°</Badge> : null}
            </div>
            {event.exactAngle !== undefined && event.orb !== undefined ? (
              <div className="rounded-md bg-muted/45 p-3 font-mono text-xs leading-6">
                | angularDistance({event.bodyA ?? "A"}, {event.bodyB ?? "B"}) - {event.exactAngle}° | = {event.orb.toFixed(2)}°
              </div>
            ) : null}
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2">
                <span className="font-medium">Метод</span>
                <span className="text-right text-muted-foreground">{forecastTimelineSourceLabelsUk[event.source]}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2">
                <span className="font-medium">Точний кут</span>
                <span className="text-right text-muted-foreground">{event.exactAngle !== undefined ? `${event.exactAngle}°` : "n/a"}</span>
              </div>
            </div>
          </div>

          {event.activeFrom || event.activeUntil ? (
            <div className="space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-semibold">Активне вікно</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <ForecastMetric label="Початок" value={event.activeFrom ? formatDateTimeCompact(event.activeFrom) : "n/a"} />
                <ForecastMetric label="Завершення" value={event.activeUntil ? formatDateTimeCompact(event.activeUntil) : "n/a"} />
              </div>
            </div>
          ) : null}

          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Підтвердження методами</h3>
              <Badge variant={event.confirmationSources.length > 1 ? "default" : "outline"}>
                {event.confirmationSources.length}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {event.confirmationSources.map((source) => (
                <Badge className={getTimelineSourceClass(source)} variant="outline" key={`event-confirmation-${event.id}-${source}`}>
                  {forecastTimelineSourceLabelsUk[source]}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function SecondaryProgressionPanel({ progression, onLoadCalendar, calendarOnly = false }: { progression: SecondaryProgressionResult; onLoadCalendar: () => Promise<void>; calendarOnly?: boolean }) {
  const [calendarStatus, setCalendarStatus] = useState<"idle" | "loading" | "error">("idle");
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const calendarPending = useRef(false);
  const loadCalendar = async () => {
    if (calendarPending.current || progression.calendar) return;
    calendarPending.current = true; setCalendarStatus("loading"); setCalendarError(null);
    try { await onLoadCalendar(); setCalendarStatus("idle"); }
    catch (error) { setCalendarStatus("error"); setCalendarError(error instanceof Error ? error.message : "Помилка календаря."); }
    finally { calendarPending.current = false; }
  };
  const displayTimezone = progression.location?.timezone ?? (calendarOnly ? progression.calendarTimezone ?? "Europe/Kyiv" : "UTC");
  const progressionMoment = (value: string) => formatSolarMoment(value, displayTimezone);
  const progressionGlyphs: Record<string, string> = { conjunction: "☌", sextile: "⚹", square: "□", trine: "△", opposition: "☍", semisextile: "⚺", quincunx: "⚻" };
  const formulaOperator = (type: string) => type === "conjunction" ? "±" : ["trine", "sextile", "semisextile"].includes(type) ? "+" : "−";
  const calendarDate = (value: string) => DateTime.fromISO(value, { setZone: true }).setZone(displayTimezone).toFormat("dd.MM.yyyy");
  const calendarPoint = (key: string) => key.startsWith("house-") ? houseRomanNumerals[Number(key.slice(6)) - 1] : planetGlyphs[key] ?? key;
  const calendarFormula = (key: string, formula?: string) => key.startsWith("house-") ? key.slice(6) : formula ?? "—";
  const [view, setView] = useState<"aspects" | "calendar">(calendarOnly ? "calendar" : "aspects");
  const [pairFilter, setPairFilter] = useState("all");
  const progressedPoints = new Map((progression.progressedReferencePoints ?? progression.progressed.bodies).map((point) => [point.key, point]));
  const natalPoints = new Map(
    (progression.natalReferencePoints ?? [...progression.natal.bodies, ...progression.natal.angles]).map((point) => [point.key, point])
  );
  const matchesPair = (aspect: { bodyA: string; bodyB: string }) =>
    ![aspect.bodyA, aspect.bodyB].some((key) => key === "south-node" || key === "chiron") && (pairFilter === "all" ||
    `${aspect.bodyA.startsWith("house-") ? "cusp" : "planet"}-${aspect.bodyB.startsWith("house-") ? "cusp" : "planet"}` === pairFilter);
  const pointOrder = [...primaryPlanetOrder, "lilith", "north-node", ...Array.from({ length: 12 }, (_, index) => `house-${index + 1}`)];
  const rank = (key: string) => pointOrder.includes(key) ? pointOrder.indexOf(key) : pointOrder.length;
  const visibleAspects = progression.progressedToNatalAspects.filter(matchesPair).sort((a, b) =>
    rank(a.bodyA) - rank(b.bodyA) || rank(a.bodyB) - rank(b.bodyB) || a.exactAngle - b.exactAngle);
  const visibleEvents = (progression.calendar ?? []).filter(matchesPair);
  const referenceLabel = (key: string, label: string) => key.startsWith("house-")
    ? `Куспід ${houseRomanNumerals[Number(key.slice(6)) - 1] ?? key.slice(6)}`
    : pointLabelUk(key, label);

  return (
    <section className="space-y-4 rounded-lg border bg-muted/15 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Secondary progression</p>
          <h3 className="mt-1 text-base font-semibold">Повільні прогресії</h3>
        </div>
        <Badge variant="secondary" className="whitespace-normal">Планети: {progression.aspectOrbDegrees.toFixed(1)}° · куспіди: {progression.cuspAspectOrbDegrees === undefined ? "архівний орбіс" : `${(progression.cuspAspectOrbDegrees * 60).toFixed(0)}′`}</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <ForecastMetric label="Дата прогнозу" value={progressionMoment(progression.targetDateTime)} />
        <ForecastMetric label="Прогресивна дата" value={progressionMoment(progression.progressedDateTime)} />
        <ForecastMetric label="Вік карти" value={`${progression.ageYears.toFixed(2)} р.`} />
      </div>

      {!calendarOnly ? <ProgressionOverlayWheel progression={progression} /> : null}
      <p className="text-sm text-muted-foreground">{progression.location?.name ?? "Місце народження"} · {displayTimezone}</p>
      <p className="text-xs text-muted-foreground">{progression.houseMethod === "uniform-mc-365-geocentric" ? "Повільні прогресії: ключ 365 діб; МС 1° за 365 діб; геоцентрична широта домів." : "Архівний метод прогресій. Перерахуйте прогноз для оновленого розрахунку домів."}</p>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Таблиці повільних прогресій" className="flex gap-1">
          <Button role="tab" aria-selected={view === "aspects"} variant={view === "aspects" ? "default" : "outline"} onClick={() => setView("aspects")}>Аспекти</Button>
          <Button role="tab" aria-selected={view === "calendar"} variant={view === "calendar" ? "default" : "outline"} onClick={() => { setView("calendar"); void loadCalendar(); }}>Календар</Button>
        </div>
        <Select value={pairFilter} onValueChange={setPairFilter}>
          <SelectTrigger className="w-full sm:w-56" aria-label="Тип пар"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Усі пари</SelectItem>
            <SelectItem value="planet-planet">Планети → планети</SelectItem>
            <SelectItem value="planet-cusp">Планети → куспіди</SelectItem>
            <SelectItem value="cusp-planet">Куспіди → планети</SelectItem>
            <SelectItem value="cusp-cusp">Куспіди → куспіди</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {view === "aspects" ? <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">Прогресивні аспекти до наталу</h4>
          <Badge variant="secondary">{visibleAspects.length}</Badge>
        </div>

        {visibleAspects.length > 0 ? (
          <div className="rounded-lg border bg-background">
            <ul className="divide-y sm:hidden" aria-label="Прогресивні аспекти до наталу">
              {visibleAspects.map((aspect) => {
                const progressedPoint = progressedPoints.get(aspect.bodyA) ?? null;
                const natalPoint = natalPoints.get(aspect.bodyB) ?? null;
                return <li key={`mobile-progression-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`} className="min-w-0 space-y-2 px-3 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <div className="grid grid-cols-[2rem_2rem_2rem] items-center text-center text-xl leading-8">
                      <span title={`${referenceLabel(aspect.bodyA, aspect.progressedPointLabel)} · ${formatPointPosition(progressedPoint)}`} aria-label={`Прогресія: ${referenceLabel(aspect.bodyA, aspect.progressedPointLabel)}`}>{calendarPoint(aspect.bodyA)}</span>
                      <span className={getAspectTextClass(aspect.type)} title={`${aspectLabels[aspect.type]} ${aspect.exactAngle}°`} aria-label={`${aspectLabels[aspect.type]} ${aspect.exactAngle}°`}>{progressionGlyphs[aspect.type]}</span>
                      <span title={`${referenceLabel(aspect.bodyB, aspect.natalPointLabel)} · ${formatPointPosition(natalPoint)}`} aria-label={`Натал: ${referenceLabel(aspect.bodyB, aspect.natalPointLabel)}`}>{calendarPoint(aspect.bodyB)}</span>
                    </div>
                    <div className="min-w-0 text-right text-sm tabular-nums">
                      <p className="text-muted-foreground">Екзакт</p>
                      {aspect.exactAt ? <time dateTime={aspect.exactAt} className="font-medium">{calendarDate(aspect.exactAt)}</time> : <span>Не визначено</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span>Орб: {aspect.bodyA.startsWith("house-") ? `${(aspect.orb * 60).toFixed(2)}′` : `${aspect.orb.toFixed(2)}°`}</span>
                    <span>{transitPhaseLabelsUk[aspect.phase] ?? aspect.phase}</span>
                  </div>
                  <p className="min-w-0 whitespace-normal text-sm leading-6 tabular-nums [overflow-wrap:anywhere]" aria-label="Формули домів">
                    {calendarFormula(aspect.bodyA, aspect.formulaA)} <span className={getAspectTextClass(aspect.type)}>{formulaOperator(aspect.type)}</span> {calendarFormula(aspect.bodyB, aspect.formulaB)}
                  </p>
                </li>;
              })}
            </ul>
            <div className="hidden sm:block">
            <Table className="progression-aspects-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Прогресія</TableHead>
                  <TableHead>Аспект</TableHead>
                  <TableHead>Натал</TableHead>
                  <TableHead>Орб</TableHead>
                  <TableHead>Фаза</TableHead>
                  <TableHead>Точна дата</TableHead>
                  <TableHead>Формули</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleAspects.map((aspect) => {
                  const progressedPoint = progressedPoints.get(aspect.bodyA) ?? null;
                  const natalPoint = natalPoints.get(aspect.bodyB) ?? null;

                  return (
                    <TableRow key={`progression-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                      <TableCell className="text-lg" title={`${referenceLabel(aspect.bodyA, aspect.progressedPointLabel)} · ${formatPointPosition(progressedPoint)}`} aria-label={referenceLabel(aspect.bodyA, aspect.progressedPointLabel)}>{calendarPoint(aspect.bodyA)}</TableCell>
                      <TableCell className={cn("text-lg", getAspectTextClass(aspect.type))} title={`${aspectLabels[aspect.type]} ${aspect.exactAngle}°`} aria-label={aspectLabels[aspect.type]}>{progressionGlyphs[aspect.type]}</TableCell>
                      <TableCell className="text-lg" title={`${referenceLabel(aspect.bodyB, aspect.natalPointLabel)} · ${formatPointPosition(natalPoint)}`} aria-label={referenceLabel(aspect.bodyB, aspect.natalPointLabel)}>{calendarPoint(aspect.bodyB)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{aspect.bodyA.startsWith("house-") ? `${(aspect.orb * 60).toFixed(2)}′` : `${aspect.orb.toFixed(2)}°`}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{transitPhaseLabelsUk[aspect.phase] ?? aspect.phase}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {aspect.exactAt ? calendarDate(aspect.exactAt) : "Не визначено"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{calendarFormula(aspect.bodyA, aspect.formulaA)} <span className={getAspectTextClass(aspect.type)}>{formulaOperator(aspect.type)}</span> {calendarFormula(aspect.bodyB, aspect.formulaB)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">У заданих орбісах аспектів для вибраних пар не знайдено.</p>
        )}
      </div> : <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {progression.calendarFrom && progression.calendarUntil
            ? `${DateTime.fromISO(progression.calendarFrom).setZone(progression.calendarTimezone ?? "UTC").toFormat("dd.MM.yyyy")} — ${DateTime.fromISO(progression.calendarUntil).setZone(progression.calendarTimezone ?? "UTC").toFormat("dd.MM.yyyy")} · ${progression.calendarTimezone ?? "UTC"}`
            : progression.calendarYear ? `${progression.calendarYear} · архівний календар` : ""}
        </p>
        <Badge variant="secondary">Точні проходження: {visibleEvents.length}</Badge>
        {!progression.calendar ? <div className="space-y-2"><p role="status" className="text-sm text-muted-foreground">{calendarStatus === "loading" ? "Розраховую календар прогресій…" : "Календар ще не завантажено."}</p>{calendarError ? <p role="alert" className="text-sm text-destructive">{calendarError}</p> : null}<Button variant="outline" disabled={calendarStatus === "loading"} onClick={() => void loadCalendar()}><RefreshCw />{calendarStatus === "error" ? "Повторити" : "Завантажити календар"}</Button></div> : visibleEvents.length === 0 ?
          <p className="text-sm text-muted-foreground">Точних проходжень за цей рік для вибраних пар не знайдено.</p> :
          <div className="rounded-lg border bg-background"><Table className="progression-calendar-table">
            <TableHeader><TableRow><TableHead>Прогресія</TableHead><TableHead>Аспект</TableHead><TableHead>Натал</TableHead><TableHead>Початок</TableHead><TableHead>Екзакт</TableHead><TableHead>Формули</TableHead></TableRow></TableHeader>
            <TableBody>{visibleEvents.map((event) => <TableRow key={`${event.bodyA}-${event.type}-${event.bodyB}-${event.exactAt}`}>
              <TableCell className="text-lg" title={referenceLabel(event.bodyA, event.progressedPointLabel)}><span aria-label={referenceLabel(event.bodyA, event.progressedPointLabel)}>{calendarPoint(event.bodyA)}</span></TableCell>
              <TableCell className={cn("text-lg", getAspectTextClass(event.type))} title={`${aspectLabels[event.type]} ${event.exactAngle}°`}><span aria-label={aspectLabels[event.type]}>{progressionGlyphs[event.type] ?? event.exactAngle}</span></TableCell>
              <TableCell className="text-lg" title={referenceLabel(event.bodyB, event.natalPointLabel)}><span aria-label={referenceLabel(event.bodyB, event.natalPointLabel)}>{calendarPoint(event.bodyB)}</span></TableCell>
              <TableCell className="whitespace-nowrap" title={event.activeFrom ? progressionMoment(event.activeFrom) : "Початок не визначено в межах пошуку або відсутній у старому прогнозі"}>{event.activeFrom ? calendarDate(event.activeFrom) : "Не визначено"}</TableCell>
              <TableCell className="whitespace-nowrap" title={progressionMoment(event.exactAt)}>{calendarDate(event.exactAt)}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">{calendarFormula(event.bodyA, event.formulaA)} <span className={getAspectTextClass(event.type)}>{formulaOperator(event.type)}</span> {calendarFormula(event.bodyB, event.formulaB)}</TableCell>
            </TableRow>)}</TableBody>
          </Table></div>}
      </div>}
    </section>
  );
}

function SolarArcDirectionsPanel({ directions }: { directions: SolarArcDirectionResult }) {
  const directedPoints = new Map(directions.directedPoints.map((point) => [point.key, point]));
  const natalPoints = new Map(
    [...directions.natal.bodies, ...directions.natal.angles].map((point) => [point.key, point])
  );

  return (
    <section className="space-y-4 rounded-lg border bg-muted/15 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Solar arc</p>
          <h3 className="mt-1 text-base font-semibold">Дирекції солярної дуги</h3>
        </div>
        <Badge variant="secondary">SA {directions.solarArcDegrees.toFixed(3)}° · орб {directions.aspectOrbDegrees.toFixed(1)}°</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <ForecastMetric label="Дата дирекцій" value={formatDateTimeCompact(directions.targetDateTime)} />
        <ForecastMetric label="Солярна дуга" value={`${directions.solarArcDegrees.toFixed(4)}°`} />
        <ForecastMetric label="Активних аспектів" value={String(directions.directedToNatalAspects.length)} />
      </div>

      <SolarArcOverlayWheel directions={directions} />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">Дирекції до натальних точок</h4>
          <Badge variant="secondary">{directions.directedToNatalAspects.length}</Badge>
        </div>

        {directions.directedToNatalAspects.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дирекція</TableHead>
                  <TableHead>Положення</TableHead>
                  <TableHead>Аспект</TableHead>
                  <TableHead>Натал</TableHead>
                  <TableHead>Орб</TableHead>
                  <TableHead>Фаза</TableHead>
                  <TableHead>Точна дата</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {directions.directedToNatalAspects.map((aspect) => {
                  const directedPoint = directedPoints.get(aspect.bodyA) ?? null;
                  const natalPoint = natalPoints.get(aspect.bodyB) ?? null;

                  return (
                    <TableRow key={`solar-arc-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                      <TableCell className="font-medium">
                        {planetGlyphs[aspect.bodyA] ?? aspect.bodyA}{" "}
                        {pointLabelUk(aspect.bodyA, aspect.directedPointLabel)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatPointPosition(directedPoint)}
                      </TableCell>
                      <TableCell className={cn("font-medium", getAspectTextClass(aspect.type))}>
                        {aspectLabels[aspect.type] ?? aspect.type}
                      </TableCell>
                      <TableCell className="font-medium">
                        {planetGlyphs[aspect.bodyB] ?? aspect.bodyB}{" "}
                        {pointLabelUk(aspect.bodyB, natalPoint?.label ?? aspect.natalPointLabel)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{aspect.orb.toFixed(2)}°</TableCell>
                      <TableCell>
                        <Badge variant="outline">{transitPhaseLabelsUk[aspect.phase] ?? aspect.phase}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {aspect.exactAt ? formatDateTimeCompact(aspect.exactAt) : "n/a"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">В орбісі 1° дирекційних major-аспектів не знайдено.</p>
        )}
      </div>
    </section>
  );
}

function ReturnEventPanel({ event, title }: { event: ReturnEvent | null; title: string }) {
  const targetPoint = event?.chart.bodies.find((point) => point.key === event.targetPointKey) ?? null;
  const ascendant = event?.chart.angles.find((point) => point.key === "asc") ?? null;
  const midheaven = event?.chart.angles.find((point) => point.key === "mc") ?? null;

  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Badge variant={event ? "secondary" : "outline"}>{event ? formatReturnMoment(event.exactAt) : "не знайдено"}</Badge>
      </div>
      {event ? (
        <div className="grid gap-2 text-sm">
          <ReturnPointRow label={event.targetPointKey === "sun" ? "Сонце" : "Місяць"} point={targetPoint} />
          <ReturnPointRow label="ASC" point={ascendant} />
          <ReturnPointRow label="MC" point={midheaven} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Повернення не знайдено в пошуковому вікні.</p>
      )}
    </div>
  );
}

function formatSolarMoment(value: string, timezone: string): string {
  const local = DateTime.fromISO(value, { setZone: true }).setZone(timezone);
  return local.isValid ? `${local.toFormat("dd.MM.yyyy HH:mm:ss")} · ${timezone} (UTC${local.toFormat("ZZ")})` : formatReturnMoment(value);
}

function SolarReturnPanel({ event, natal, placeName, timezone }: { event: ReturnEvent | null; natal: ChartResult; placeName: string; timezone: string }) {
  if (!event) {
    return (
      <div className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
        Соляр не знайдено у вибраному річному вікні.
      </div>
    );
  }

  const ascendant = event.chart.angles.find((point) => point.key === "asc") ?? null;
  const midheaven = event.chart.angles.find((point) => point.key === "mc") ?? null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Solar return</p>
          <h3 className="mt-1 text-base font-semibold">Солярна карта</h3>
        </div>
        <Badge variant="secondary" className="max-w-full whitespace-normal break-words">{formatSolarMoment(event.exactAt, timezone)}</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <ForecastMetric label="Момент повернення" value={formatSolarMoment(event.exactAt, timezone)} />
        <ForecastMetric
          label="Період дії"
          value={event.validUntil ? `${formatSolarMoment(event.exactAt, timezone).split(" ")[0]} — ${formatSolarMoment(event.validUntil, timezone).split(" ")[0]}` : "n/a"}
        />
        <ForecastMetric
          label="Місце соляра"
          value={placeName || `${event.chart.subject.latitude.toFixed(4)}, ${event.chart.subject.longitude.toFixed(4)}`}
        />
        <ForecastMetric label="ASC соляра" value={formatPointPosition(ascendant)} />
        <ForecastMetric label="MC соляра" value={formatPointPosition(midheaven)} />
      </div>

      <div className="space-y-3 border-t pt-4">
        <h4 className="text-sm font-semibold">Соляр + натал</h4>
        <SolarReturnOverlayWheel event={event} natal={natal} />
      </div>
      <div className="space-y-3 border-t pt-4">
        <h4 className="text-sm font-semibold">Карта соляра</h4>
        <ChartWheel chart={event.chart} visiblePointKeys={defaultVisiblePointKeys} label="Окрема карта соляра" />
      </div>
      <SolarReturnPlacementsTable event={event} />
      <div className="grid min-w-0 gap-4">
        <SolarReturnHousesTable event={event} />
        <SolarReturnAspectsTable event={event} natal={natal} />
      </div>
    </section>
  );
}

function SolarReturnPlacementsTable({ event }: { event: ReturnEvent }) {
  const natalHousesByKey = new Map(event.returnPointsInNatalHouses.map((point) => [point.key, point.house]));
  const returnHousesByNatalKey = new Map(
    (event.natalPointsInReturnHouses ?? []).map((point) => [point.key, point.house])
  );
  const points = event.chart.bodies.filter((point) => primaryPlanetOrder.includes(point.key));

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">Положення планет соляра</h4>
        <Badge variant="outline">{points.length}</Badge>
      </div>
      <div className="overflow-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-card">
            <TableRow>
              <TableHead>Планета</TableHead>
              <TableHead>Положення</TableHead>
              <TableHead className="text-center">Дім соляра</TableHead>
              <TableHead className="text-center">Соляр → натал</TableHead>
              <TableHead className="text-center">Натал → соляр</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {points.map((point) => (
              <TableRow key={`solar-placement-${point.key}`}>
                <TableCell className="font-medium">
                  <span className="mr-2 text-primary">{planetGlyphs[point.key] ?? "•"}</span>
                  {pointLabelUk(point.key, point.label)}
                  {isRetrogradePoint(point) ? <sup className="ml-1 text-astro-coral">R</sup> : null}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {signLabelsUk[point.sign] ?? point.sign} {formatZodiacDegree(point.signDegree)}
                </TableCell>
                <TableCell className="text-center font-semibold text-astro-coral">{point.house ?? "n/a"}</TableCell>
                <TableCell className="text-center font-semibold">{natalHousesByKey.get(point.key) ?? "n/a"}</TableCell>
                <TableCell className="text-center font-semibold">{returnHousesByNatalKey.get(point.key) ?? "n/a"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SolarReturnFocusPanel({ event }: { event: ReturnEvent }) {
  const solarSun = event.chart.bodies.find((point) => point.key === "sun") ?? null;
  const solarAscendant = event.chart.angles.find((point) => point.key === "asc") ?? null;
  const solarPointsInNatalHouses = new Map(event.returnPointsInNatalHouses.map((point) => [point.key, point.house]));
  const angularPlanets = event.chart.bodies.filter(
    (point) => primaryPlanetOrder.includes(point.key) && point.house !== undefined && [1, 4, 7, 10].includes(point.house)
  );
  const exactAspects = event.returnToNatalAspects.filter((aspect) => aspect.orb <= 1);
  const configurations = event.chart.aspectConfigurations ?? [];

  return (
    <div className="space-y-3 rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">Ключі солярного року</h4>
        <Badge variant="secondary">фактичні показники</Badge>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <ReturnPointRow label="Сонце: дім соляра" point={solarSun} />
        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 text-sm">
          <span className="font-medium">Сонце: дім наталу</span>
          <span className="text-muted-foreground">{solarPointsInNatalHouses.get("sun") ?? "n/a"}</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 text-sm">
          <span className="font-medium">ASC: дім наталу</span>
          <span className="text-muted-foreground">{solarPointsInNatalHouses.get(solarAscendant?.key ?? "asc") ?? "n/a"}</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 text-sm">
          <span className="font-medium">Кутові планети</span>
          <span className="text-right text-muted-foreground">
            {angularPlanets.length > 0
              ? angularPlanets.map((point) => `${planetGlyphs[point.key] ?? "•"} ${point.house}`).join(", ")
              : "немає"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 text-sm">
          <span className="font-medium">Точні аспекти / фігури</span>
          <span className="text-muted-foreground">{exactAspects.length} / {configurations.length}</span>
        </div>
      </div>
    </div>
  );
}

function SolarReturnHousesTable({ event }: { event: ReturnEvent }) {
  const rulersByHouse = new Map<number, HouseRuler[]>();

  for (const ruler of event.chart.houseRulers ?? []) {
    rulersByHouse.set(ruler.house, [...(rulersByHouse.get(ruler.house) ?? []), ruler]);
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">Доми соляра</h4>
        <Badge variant="outline">{event.chart.settings.houseSystem}</Badge>
      </div>
      <div className="overflow-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-card">
            <TableRow>
              <TableHead>Дім</TableHead>
              <TableHead>Куспід</TableHead>
              <TableHead>Управитель</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {event.chart.houses.map((house) => {
              const rulers = rulersByHouse.get(house.house) ?? [];

              return (
                <TableRow key={`solar-house-${house.house}`}>
                  <TableCell className="font-semibold text-astro-coral">{house.house}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {signLabelsUk[house.sign] ?? house.sign} {formatZodiacDegree(house.signDegree)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {rulers.length > 0
                      ? rulers
                          .map(
                            (ruler) =>
                              `${planetGlyphs[ruler.rulerKey] ?? ""} ${pointLabelUk(
                                ruler.rulerKey,
                                ruler.rulerLabel
                              )}`
                          )
                          .join(", ")
                      : "n/a"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SolarReturnAspectsTable({ event, natal }: { event: ReturnEvent; natal: ChartResult }) {
  const solarPoints = new Map([...event.chart.bodies, ...event.chart.angles].map((point) => [point.key, point]));
  const natalPoints = new Map([...natal.bodies, ...natal.angles].map((point) => [point.key, point]));

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold">Аспекти соляр–натал</h4>
        <Badge variant="secondary">{event.returnToNatalAspects.length}</Badge>
      </div>
      <div className="overflow-x-auto rounded-lg border sm:max-h-[620px] sm:overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Соляр</TableHead>
              <TableHead>Аспект</TableHead>
              <TableHead>Натал</TableHead>
              <TableHead>Орб</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {event.returnToNatalAspects.map((aspect) => {
              const solarPoint = solarPoints.get(aspect.bodyA);
              const natalPoint = natalPoints.get(aspect.bodyB);

              return (
                <TableRow key={`solar-natal-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                  <TableCell className="font-medium">
                    {planetGlyphs[aspect.bodyA] ?? aspect.bodyA} {pointLabelUk(aspect.bodyA, solarPoint?.label)}
                  </TableCell>
                  <TableCell className={cn("whitespace-nowrap font-medium", getAspectTextClass(aspect.type))}>
                    {aspectGlyphs[aspect.type] ?? ""} {aspectLabels[aspect.type] ?? aspect.type}
                  </TableCell>
                  <TableCell className="font-medium">
                    {planetGlyphs[aspect.bodyB] ?? aspect.bodyB} {pointLabelUk(aspect.bodyB, natalPoint?.label)}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{aspect.orb.toFixed(2)}°</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ReturnPointRow({ label, point }: { label: string; point: ChartPoint | null }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-background px-3 py-2">
      <span className="font-medium">{label}</span>
      <span className="text-right text-muted-foreground">{formatPointPosition(point)}</span>
    </div>
  );
}

const transitFilterPoints = [...primaryPlanetOrder, "chiron", "lilith", "north-node", "south-node"];

function useTransitFilters() {
  const [source, setSource] = useState("all");
  const [target, setTarget] = useState("all");
  const [excludeMoon, setExcludeMoon] = useState(false);
  const matches = (aspect: { bodyA: string; bodyB: string }) =>
    transitFilterPoints.includes(aspect.bodyA) && transitFilterPoints.includes(aspect.bodyB) &&
    (!excludeMoon || aspect.bodyA !== "moon") &&
    (source === "all" || aspect.bodyA === source) && (target === "all" || aspect.bodyB === target);
  return { source, setSource, target, setTarget, excludeMoon, setExcludeMoon, matches };
}

function TransitFilters({ filters }: { filters: ReturnType<typeof useTransitFilters> }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    {([ ["Транзитна планета", filters.source, filters.setSource], ["До натальної планети", filters.target, filters.setTarget] ] as const).map(([label, value, change]) =>
      <Field key={label} label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent>
        <SelectItem value="all">Усі планети й точки</SelectItem>
        {transitFilterPoints.map(key => <SelectItem key={key} value={key}>{planetGlyphs[key]} {pointLabelUk(key)}</SelectItem>)}
      </SelectContent></Select></Field>
    )}
    <label className="flex items-center gap-2 text-sm"><Checkbox checked={filters.excludeMoon} onCheckedChange={value => filters.setExcludeMoon(value === true)} />Без транзитного Місяця</label>
    <Button type="button" variant="ghost" onClick={() => { filters.setSource("all"); filters.setTarget("all"); filters.setExcludeMoon(false); }}><RotateCcw />Скинути фільтри</Button>
  </div>;
}

function ExactTransitsTable({ events }: { events: ExactTransitEvent[] }) {
  const filters = useTransitFilters();
  const [sort, setSort] = useState("date");
  const visibleEvents = events.filter(filters.matches).sort((a, b) => {
    const key = sort === "source" ? "bodyA" : "bodyB";
    const group = sort === "date" ? 0 : transitFilterPoints.indexOf(a[key]) - transitFilterPoints.indexOf(b[key]);
    if (group) return group;
    if (a.exactAt === null) return b.exactAt === null ? 0 : 1;
    if (b.exactAt === null) return -1;
    return a.exactAt.localeCompare(b.exactAt);
  });

  return (
    <div className="space-y-3">
    <TransitFilters filters={filters} />
    <div className="flex flex-wrap items-center justify-between gap-2"><span role="status" className="text-sm text-muted-foreground">Подій: {visibleEvents.length}</span>
      <Select value={sort} onValueChange={setSort}><SelectTrigger className="w-52" aria-label="Порядок транзитів"><SelectValue /></SelectTrigger><SelectContent>
        <SelectItem value="date">За датою</SelectItem><SelectItem value="source">За транзитною планетою</SelectItem><SelectItem value="target">За натальною планетою</SelectItem>
      </SelectContent></Select>
    </div>
    {visibleEvents.length === 0 ? <p className="text-sm text-muted-foreground">За обраними фільтрами подій немає.</p> :
    <div className="overflow-x-auto rounded-lg border sm:max-h-[460px] sm:overflow-auto">
      <Table className="transit-calendar-table">
        <TableHeader className="sticky top-0 z-10 bg-card">
          <TableRow>
            <TableHead><span className="sr-only">Транзит</span></TableHead>
            <TableHead><span className="sr-only">Аспект</span></TableHead>
            <TableHead><span className="sr-only">Натал</span></TableHead>
            <TableHead>Дата</TableHead>
            <TableHead>Дім</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleEvents.map((event) => (
            <TableRow key={`exact-${event.bodyA}-${event.type}-${event.bodyB}-${event.exactAt}`}>
              <TableCell className="text-lg" title={pointLabelUk(event.bodyA, event.transitPointLabel)} aria-label={pointLabelUk(event.bodyA, event.transitPointLabel)}>
                {planetGlyphs[event.bodyA] ?? event.bodyA}
              </TableCell>
              <TableCell className={cn("text-lg", getAspectTextClass(event.type))} title={aspectLabels[event.type]} aria-label={aspectLabels[event.type]}>
                {aspectGlyphs[event.type] ?? event.type}
              </TableCell>
              <TableCell className="text-lg" title={pointLabelUk(event.bodyB, event.natalPointLabel)} aria-label={pointLabelUk(event.bodyB, event.natalPointLabel)}>
                {planetGlyphs[event.bodyB] ?? event.bodyB}
              </TableCell>
              <TableCell className="text-muted-foreground" title={formatDateTimeCompact(event.exactAt)}>{formatDateTimeCompact(event.exactAt)}</TableCell>
              <TableCell className="text-muted-foreground">{event.natalHouse ?? "n/a"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    }
    </div>
  );
}

function TransitForecastCard({
  error,
  preview,
  status,
  transitDateTime,
  onCalculate,
  onTransitDateTimeChange
}: {
  error: string | null;
  preview: TransitPreviewResult | null;
  status: "idle" | "loading" | "ready" | "error";
  transitDateTime: string;
  onCalculate: () => Promise<void>;
  onTransitDateTimeChange: (value: string) => void;
}) {
  const filters = useTransitFilters();
  const visibleAspects = (preview?.transitToNatalAspects ?? []).filter(filters.matches);
  const moon = preview?.transit.bodies.find((point) => point.key === "moon") ?? null;
  const moonPhase = preview?.moonPhase ?? null;
  const transitHousePlacements = preview?.transitHousePlacements ?? [];
  const transitPoints = new Map(preview?.transit.bodies.map((point) => [point.key, point]) ?? []);
  const natalPoints = new Map([...(preview?.natal.angles ?? []), ...(preview?.natal.bodies ?? [])].map((point) => [point.key, point]));

  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Activity className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Forecast</CardDescription>
          <CardTitle>Транзити</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Field label="Дата і час прогнозу">
            <Input
              type="datetime-local"
              step="0.001"
              value={transitDateTime}
              onChange={(event) => onTransitDateTimeChange(event.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="button" disabled={status === "loading"} onClick={onCalculate}>
              <Activity />
              {status === "loading" ? "Рахую" : "Порахувати"}
            </Button>
          </div>
        </div>

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {!preview && status !== "loading" && !error ? (
          <p className="text-sm text-muted-foreground">
            Порахуй транзити, щоб побачити поточні планети й найточніші аспекти до натальної карти.
          </p>
        ) : null}

        {preview ? (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Місяць зараз</p>
                <p className="mt-1 text-sm font-medium">
                  {moon ? `${signLabelsUk[moon.sign] ?? moon.sign} ${formatZodiacDegree(moon.signDegree)}` : "n/a"}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Фаза</p>
                <p className="mt-1 text-sm font-medium">{formatMoonPhase(moonPhase)}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Транзитів</p>
                <p className="mt-1 text-sm font-medium">{preview.transit.bodies.length} тіл</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Аспектів</p>
                <p className="mt-1 text-sm font-medium">{visibleAspects.length} до наталу</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Транзитні планети в натальних домах</h3>
              {transitHousePlacements.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {transitHousePlacements.slice(0, 10).map((point) => (
                    <div className="rounded-lg border px-3 py-2 text-sm" key={`house-transit-${point.key}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {planetGlyphs[point.key] ?? point.key} {pointLabelUk(point.key, point.label)}
                        </span>
                        <Badge variant="secondary">{point.house ?? "n/a"} дім</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {point.house ? houseTopicsUk[point.house] ?? "тема дому" : "дім не визначено"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Для транзитів по домах потрібен відомий час народження і розраховані натальні доми.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Транзити до наталу</h3>
              <TransitFilters filters={filters} />
              {visibleAspects.length > 0 ? (
                <Table className="transit-calendar-table">
                  <TableHeader><TableRow><TableHead><span className="sr-only">Транзит</span></TableHead><TableHead><span className="sr-only">Аспект</span></TableHead><TableHead><span className="sr-only">Натал</span></TableHead><TableHead>Дата екзакту</TableHead><TableHead>Дім</TableHead></TableRow></TableHeader>
                  <TableBody>{visibleAspects.map(aspect => <TableRow key={`transit-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                    <TableCell className="text-lg" title={pointLabelUk(aspect.bodyA, transitPoints.get(aspect.bodyA)?.label)}>{planetGlyphs[aspect.bodyA] ?? aspect.bodyA}</TableCell>
                    <TableCell className={cn("text-lg", getAspectTextClass(aspect.type))} title={aspectLabels[aspect.type]}>{aspectGlyphs[aspect.type] ?? aspect.type}</TableCell>
                    <TableCell className="text-lg" title={pointLabelUk(aspect.bodyB, natalPoints.get(aspect.bodyB)?.label)}>{planetGlyphs[aspect.bodyB] ?? aspect.bodyB}</TableCell>
                    <TableCell>{formatExactAt(aspect.exactAt)}</TableCell>
                    <TableCell>{natalPoints.get(aspect.bodyB)?.house ?? "—"}</TableCell>
                  </TableRow>)}</TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">Немає major aspects у поточних орбах.</p>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Найближчі 7 днів</h3>
              <div className="space-y-2">
                {preview.weekAhead.map((day) => {
                  const strongestAspect = day.strongestAspects.find(filters.matches);
                  const transitPoint = strongestAspect ? transitPoints.get(strongestAspect.bodyA) : null;
                  const natalPoint = strongestAspect ? natalPoints.get(strongestAspect.bodyB) : null;

                  return (
                    <div className="rounded-lg border p-3" key={day.date}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{day.date}</p>
                        <Badge variant="secondary">
                          {day.moon
                            ? `${signLabelsUk[day.moon.sign] ?? day.moon.sign} ${formatZodiacDegree(day.moon.signDegree, false)}${
                                day.moon.house ? ` · ${day.moon.house} дім` : ""
                              }`
                            : "Moon n/a"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{formatMoonPhase(day.moonPhase)}</p>
                      {strongestAspect ? (
                        <div className="mt-2 space-y-1 text-sm">
                          <p>
                            <span className="font-medium">
                              {planetGlyphs[strongestAspect.bodyA] ?? strongestAspect.bodyA}{" "}
                              {pointLabelUk(strongestAspect.bodyA, transitPoint?.label)}
                            </span>{" "}
                            {aspectLabels[strongestAspect.type] ?? strongestAspect.type} натальний{" "}
                            <span className="font-medium">
                              {planetGlyphs[strongestAspect.bodyB] ?? strongestAspect.bodyB}{" "}
                              {pointLabelUk(strongestAspect.bodyB, natalPoint?.label)}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {transitPhaseLabelsUk[strongestAspect.phase] ?? strongestAspect.phase} · Exact:{" "}
                            {formatExactAt(strongestAspect.exactAt)} · score {strongestAspect.score.toFixed(1)} · orb{" "}
                            <strong className="text-astro-coral">{strongestAspect.orb.toFixed(2)}°</strong>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Active:{" "}
                            {formatActiveWindow({
                              activeFrom: strongestAspect.activeFrom,
                              activeUntil: strongestAspect.activeUntil,
                              durationDays: strongestAspect.durationDays
                            })}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">Без major aspects у поточних орбах.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SynastryCard({
  error,
  form,
  placeError,
  placeResults,
  placeSearchStatus,
  preview,
  status,
  subjectAName,
  onCalculate,
  onPlaceSearch,
  onPlaceSelect,
  onUpdate
}: {
  error: string | null;
  form: FormState;
  placeError: string | null;
  placeResults: PlaceSearchResult[];
  placeSearchStatus: "idle" | "loading" | "ready" | "error";
  preview: SynastryPreviewResult | null;
  status: "idle" | "loading" | "ready" | "error";
  subjectAName: string;
  onCalculate: () => Promise<void>;
  onPlaceSearch: () => Promise<void>;
  onPlaceSelect: (place: PlaceSearchResult) => void;
  onUpdate: <Field extends keyof FormState>(field: Field, value: FormState[Field]) => void;
}) {
  const subjectAPoints = new Map([...(preview?.subjectA.angles ?? []), ...(preview?.subjectA.bodies ?? [])].map((point) => [point.key, point]));
  const subjectBPoints = new Map([...(preview?.subjectB.angles ?? []), ...(preview?.subjectB.bodies ?? [])].map((point) => [point.key, point]));

  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Activity className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Synastry</CardDescription>
          <CardTitle>Синастрія</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ім'я / назва другої карти">
            <Input value={form.displayName} onChange={(event) => onUpdate("displayName", event.target.value)} />
          </Field>
          <Field label="Часовий пояс">
            <Input value={form.timezone} onChange={(event) => onUpdate("timezone", event.target.value)} />
          </Field>
          <Field label="Дата">
            <BirthDateInput value={form.birthDate} onValueChange={(value) => onUpdate("birthDate", value)} />
          </Field>
          <Field label="Час">
            <BirthTimeInput
              disabled={!form.birthTimeKnown}
              value={form.birthTime}
              onValueChange={(value) => onUpdate("birthTime", value)}
            />
          </Field>
        </div>

        <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3 text-sm leading-5">
          <Checkbox
            checked={form.birthTimeKnown}
            className="mt-0.5"
            onCheckedChange={(checked) => onUpdate("birthTimeKnown", checked === true)}
          />
          <span>
            <span className="block font-medium">Час другої карти відомий</span>
            <span className="text-muted-foreground">Якщо вимкнути, синастрія рахується без кутів і домів другої карти.</span>
          </span>
        </label>

        <div className="space-y-2">
          <Label>Місце другої карти</Label>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <Input value={form.birthplaceName} onChange={(event) => onUpdate("birthplaceName", event.target.value)} />
            <Button variant="secondary" type="button" disabled={placeSearchStatus === "loading"} onClick={onPlaceSearch}>
              <Search />
              {placeSearchStatus === "loading" ? "Шукаю" : "Пошук"}
            </Button>
          </div>
          <PlaceSearchPanel error={placeError} results={placeResults} status={placeSearchStatus} onSelect={onPlaceSelect} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Широта">
            <Input value={form.latitude} onChange={(event) => onUpdate("latitude", event.target.value)} />
          </Field>
          <Field label="Довгота">
            <Input value={form.longitude} onChange={(event) => onUpdate("longitude", event.target.value)} />
          </Field>
        </div>

        <Button type="button" disabled={status === "loading" || !parseBirthDateText(form.birthDate) || (form.birthTimeKnown && !parseBirthTimeText(form.birthTime))} onClick={onCalculate}>
          <Activity />
          {status === "loading" ? "Рахую" : "Порахувати синастрію"}
        </Button>

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {!preview && status !== "loading" && !error ? (
          <p className="text-sm text-muted-foreground">
            Синастрія порівнює поточну натальну карту "{subjectAName}" з другою картою і показує найточніші міжкартові аспекти.
          </p>
        ) : null}

        {preview ? (
          <div className="space-y-4">
            <SynastryOverlayWheel preview={preview} subjectAName={subjectAName} subjectBName={form.displayName} />

            <div className="grid gap-2 sm:grid-cols-5">
              <SynastryMetric label="Усього" value={preview.summary.totalAspects} />
              <SynastryMetric label="Гармонічні" value={preview.summary.harmoniousAspects} />
              <SynastryMetric label="Напружені" value={preview.summary.tenseAspects} />
              <SynastryMetric label="З'єднання" value={preview.summary.conjunctions} />
              <SynastryMetric label="≤ 1°" value={preview.summary.exactAspects} />
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Найточніші міжкартові аспекти</h3>
              {preview.interAspects.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border sm:max-h-[360px] sm:overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-card">
                      <TableRow>
                        <TableHead>{subjectAName}</TableHead>
                        <TableHead>Аспект</TableHead>
                        <TableHead>{form.displayName}</TableHead>
                        <TableHead>Орб</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.interAspects.slice(0, 18).map((aspect) => {
                        const pointA = subjectAPoints.get(aspect.bodyA);
                        const pointB = subjectBPoints.get(aspect.bodyB);

                        return (
                          <TableRow key={`synastry-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                            <TableCell className="font-medium">
                              {planetGlyphs[aspect.bodyA] ?? aspect.bodyA} {pointLabelUk(aspect.bodyA, pointA?.label)}
                            </TableCell>
                            <TableCell className={getAspectTextClass(aspect.type)}>{aspectLabels[aspect.type] ?? aspect.type}</TableCell>
                            <TableCell className="font-medium">
                              {planetGlyphs[aspect.bodyB] ?? aspect.bodyB} {pointLabelUk(aspect.bodyB, pointB?.label)}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{aspect.orb.toFixed(2)}°</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Немає міжкартових major aspects у поточних орбах.</p>
              )}
            </div>

            {preview.warnings.map((warning) => (
              <div
                className="rounded-lg border border-astro-amber/30 bg-astro-amber/10 p-3 text-sm text-astro-amber"
                key={warning.code}
              >
                {warning.message}
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SynastryMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function SolarReturnOverlayWheel({ event, natal }: { event: ReturnEvent; natal: ChartResult }) {
  const natalChart: ChartResult = {
    ...natal,
    bodies: [
      ...natal.bodies.filter((point) => primaryPlanetOrder.includes(point.key)),
      ...natal.angles.filter((point) => point.key === "asc" || point.key === "mc")
    ]
  };
  const solarChart: ChartResult = {
    ...event.chart,
    bodies: [
      ...event.chart.bodies.filter((point) => primaryPlanetOrder.includes(point.key)),
      ...event.chart.angles.filter((point) => point.key === "asc" || point.key === "mc")
    ]
  };
  const interAspects = event.returnToNatalAspects;
  const preview: SynastryPreviewResult = {
    chartType: "synastry",
    generatedAt: event.exactAt,
    subjectA: solarChart,
    subjectB: natalChart,
    interAspects,
    summary: {
      totalAspects: interAspects.length,
      harmoniousAspects: interAspects.filter((aspect) => aspect.type === "trine" || aspect.type === "sextile").length,
      tenseAspects: interAspects.filter((aspect) => aspect.type === "square" || aspect.type === "opposition").length,
      conjunctions: interAspects.filter((aspect) => aspect.type === "conjunction").length,
      exactAspects: interAspects.filter((aspect) => aspect.orb <= 1).length
    },
    warnings: event.chart.warnings
  };

  return (
    <SynastryOverlayWheel
      ariaLabel="Накладена карта наталу та соляра"
      solarLayout
      description=""
      large
      preview={preview}
      subjectAName="Соляр"
      subjectBName="Натал"
    />
  );
}

function ProgressionOverlayWheel({ progression }: { progression: SecondaryProgressionResult }) {
  const included = (point: ChartPoint) => point.key !== "south-node" && point.key !== "chiron";
  const progressedPoints = (progression.progressedReferencePoints ?? progression.progressed.bodies).filter(included);
  const natalPoints = (progression.natalReferencePoints ?? progression.natal.bodies).filter(included);
  const progressedAsc = progressedPoints.find((point) => point.key === "house-1");
  const interAspects: Aspect[] = progression.progressedToNatalAspects.filter((aspect) =>
    ![aspect.bodyA, aspect.bodyB].some((key) => key === "south-node" || key === "chiron")).map((aspect) => ({
    bodyA: aspect.bodyA,
    bodyB: aspect.bodyB,
    type: aspect.type,
    exactAngle: aspect.exactAngle,
    orb: aspect.orb
  }));
  const preview: SynastryPreviewResult = {
    chartType: "synastry",
    generatedAt: progression.targetDateTime,
    subjectA: { ...progression.progressed, bodies: progressedPoints,
      angles: progressedAsc ? [{ ...progressedAsc, key: "asc" }] : progression.progressed.angles },
    subjectB: { ...progression.natal, bodies: natalPoints },
    interAspects,
    summary: {
      totalAspects: interAspects.length,
      harmoniousAspects: interAspects.filter((aspect) => aspect.type === "trine" || aspect.type === "sextile").length,
      tenseAspects: interAspects.filter((aspect) => aspect.type === "square" || aspect.type === "opposition").length,
      conjunctions: interAspects.filter((aspect) => aspect.type === "conjunction").length,
      exactAspects: interAspects.filter((aspect) => aspect.orb <= 0.15).length
    },
    warnings: progression.warnings
  };

  return (
    <SynastryOverlayWheel
      ariaLabel="Накладена карта наталу і повільних прогресій"
      description=""
      solarLayout
      large
      preview={preview}
      subjectAName="Повільні прогресії"
      subjectBName="Натал"
    />
  );
}

function SolarArcOverlayWheel({ directions }: { directions: SolarArcDirectionResult }) {
  const interAspects: Aspect[] = directions.directedToNatalAspects.map((aspect) => ({
    bodyA: aspect.bodyB,
    bodyB: aspect.bodyA,
    type: aspect.type,
    exactAngle: aspect.exactAngle,
    orb: aspect.orb
  }));
  const directedChart: ChartResult = {
    ...directions.directed,
    bodies: directions.directedPoints
  };
  const preview: SynastryPreviewResult = {
    chartType: "synastry",
    generatedAt: directions.targetDateTime,
    subjectA: directions.natal,
    subjectB: directedChart,
    interAspects,
    summary: {
      totalAspects: interAspects.length,
      harmoniousAspects: interAspects.filter((aspect) => aspect.type === "trine" || aspect.type === "sextile").length,
      tenseAspects: interAspects.filter((aspect) => aspect.type === "square" || aspect.type === "opposition").length,
      conjunctions: interAspects.filter((aspect) => aspect.type === "conjunction").length,
      exactAspects: interAspects.filter((aspect) => aspect.orb <= 0.15).length
    },
    warnings: directions.warnings
  };

  return (
    <SynastryOverlayWheel
      ariaLabel="Накладена карта наталу і дирекцій солярної дуги"
      description="Bi-wheel · натальна карта та солярна дуга"
      preview={preview}
      subjectAName="Натал"
      subjectBName="Солярна дуга"
    />
  );
}

function SynastryOverlayWheel({
  ariaLabel = "Накладена карта синастрії",
  description = "Bi-wheel · аспекти між планетами партнерів",
  preview,
  large = false,
  solarLayout = false,
  subjectAName,
  subjectBName
}: {
  ariaLabel?: string;
  description?: string;
  preview: SynastryPreviewResult;
  large?: boolean;
  solarLayout?: boolean;
  subjectAName: string;
  subjectBName: string;
}) {
  const center = 160;
  const outerRadius = 138;
  const innerRadius = 54;
  const signRadius = 123;
  const subjectARadius = 101;
  const subjectBRadius = 76;
  const subjectAHouseLabelRadius = solarLayout ? 149 : 111;
  const subjectBHouseLabelRadius = solarLayout ? 59 : 43;
  const subjectAAspectRadius = solarLayout ? innerRadius : 88;
  const subjectBAspectRadius = solarLayout ? innerRadius : 63;
  // Match natal SVG sizes despite the different viewBox coordinate systems.
  const natalUnit = 372 / 710;
  const primaryHouseChart = solarLayout ? preview.subjectB : preview.subjectA;
  const secondaryHouseChart = solarLayout ? preview.subjectA : preview.subjectB;
  const primaryHouseName = solarLayout ? subjectBName : subjectAName;
  const secondaryHouseName = solarLayout ? subjectAName : subjectBName;
  const ascendant = (solarLayout ? primaryHouseChart.houses.find((cusp) => cusp.house === 1) : undefined)
    ?? primaryHouseChart.angles.find((angle) => angle.key === "asc") ?? null;
  const wheelOffset = ascendant ? normalizeDegrees(270 + ascendant.longitude) : 0;

  const toXY = (longitude: number, radius: number): { x: number; y: number } => {
    const visualLongitude = normalizeDegrees(wheelOffset - longitude);
    const angle = ((visualLongitude - 90) * Math.PI) / 180;

    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius
    };
  };

  const subjectAPoints = new Map(preview.subjectA.bodies.map((point) => [point.key, point]));
  const subjectBPoints = new Map(preview.subjectB.bodies.map((point) => [point.key, point]));
  const labelLongitudes = (points: ChartPoint[]) => {
    const sorted = points.filter((point) => point.kind !== "angle").slice().sort((a, b) => a.longitude - b.longitude);
    const result = new Map<string, number>();
    if (!sorted.length) return result;
    let start = 0;
    let largestGap = -1;
    sorted.forEach((point, index) => {
      const next = sorted[(index + 1) % sorted.length]!;
      const gap = normalizeDegrees(next.longitude - point.longitude);
      if (gap > largestGap) { largestGap = gap; start = (index + 1) % sorted.length; }
    });
    let previous = -Infinity;
    const origin = sorted[start]!.longitude;
    for (let index = 0; index < sorted.length; index += 1) {
      const point = sorted[(start + index) % sorted.length]!;
      const angle = Math.max(normalizeDegrees(point.longitude - origin), previous + 11);
      result.set(point.key, normalizeDegrees(origin + angle));
      previous = angle;
    }
    return result;
  };
  const labelsA = solarLayout ? labelLongitudes(preview.subjectA.bodies) : new Map<string, number>();
  const labelsB = solarLayout ? labelLongitudes(preview.subjectB.bodies) : new Map<string, number>();

  return (
    <div className="chart-viewport relative mx-auto w-full min-w-0">
      <ChartExpandButton />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="secondary">{subjectAName}</Badge>
        <Badge variant="outline">{subjectBName}</Badge>
        <span className="text-muted-foreground">{description}</span>
      </div>
      <svg
        className="zoria-chart mx-auto aspect-square w-full overflow-visible"
        viewBox="-26 -26 372 372"
        role="img"
        aria-label={ariaLabel}
      >
        <circle cx={center} cy={center} r={outerRadius} className="fill-[var(--chart-cream)] stroke-[var(--chart-outline)] stroke-[1.4]" style={solarLayout ? { strokeWidth: 1.8 * natalUnit } : undefined} />
        {solarLayout ? zodiacSigns.map((sign, index) => {
          const a = toXY(index * 30, outerRadius);
          const b = toXY((index + 1) * 30, outerRadius);
          const c = toXY((index + 1) * 30, subjectARadius + 15);
          const d = toXY(index * 30, subjectARadius + 15);
          return <path key={`solar-sector-${sign.key}`} fill={sign.color} fillOpacity={1}
            d={`M ${a.x} ${a.y} A ${outerRadius} ${outerRadius} 0 0 0 ${b.x} ${b.y} L ${c.x} ${c.y} A ${subjectARadius + 15} ${subjectARadius + 15} 0 0 1 ${d.x} ${d.y} Z`} />;
        }) : null}
        <circle cx={center} cy={center} r={subjectARadius + 15} className={solarLayout ? "fill-none stroke-[var(--chart-outline)]" : "fill-none stroke-[var(--chart-house-line)] stroke-[1]"} style={solarLayout ? { strokeWidth: 1.2 * natalUnit } : undefined} />
        <circle cx={center} cy={center} r={subjectBRadius + 15} className="fill-none stroke-[var(--chart-house-line)] stroke-[1]" style={solarLayout ? { strokeWidth: natalUnit } : undefined} />
        <circle cx={center} cy={center} r={innerRadius} className={cn("fill-none stroke-[var(--chart-house-line)] stroke-[1]", !solarLayout && "[stroke-dasharray:3_4]")} style={solarLayout ? { strokeWidth: 1.2 * natalUnit } : undefined} />

        {primaryHouseChart.houses.map((cusp) => {
          const next = primaryHouseChart.houses[cusp.house % primaryHouseChart.houses.length];
          const start = toXY(cusp.longitude, solarLayout ? outerRadius + 6 : outerRadius);
          const end = toXY(cusp.longitude, innerRadius);
          const houseCenterLongitude = next
            ? normalizeDegrees(cusp.longitude + normalizeDegrees(next.longitude - cusp.longitude) / 2)
            : cusp.longitude;
          const label = toXY(solarLayout ? cusp.longitude : houseCenterLongitude, subjectAHouseLabelRadius);
          return (
            <g className="cursor-help" key={`syn-house-${cusp.house}`}>
              <title>{`${primaryHouseName}: куспід ${cusp.house} дому\n${signLabelsUk[cusp.sign] ?? cusp.sign} ${formatZodiacDegree(
                cusp.signDegree
              )}\nАбсолютна довгота: ${cusp.longitude.toFixed(4)}°`}</title>
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className="stroke-[var(--chart-house-line)] stroke-[1]"
                style={solarLayout ? { strokeWidth: 1.1 * natalUnit, opacity: 0.75 } : undefined}
              />
              <text
                x={label.x}
                y={label.y}
                className="fill-[var(--chart-house)] text-[9px] font-semibold [dominant-baseline:middle] [text-anchor:middle]"
                style={solarLayout ? { fontSize: 12 * natalUnit, fontWeight: 700 } : undefined}
              >
                {solarLayout ? `${houseRomanNumerals[cusp.house - 1]} ${Math.floor(cusp.signDegree)}°` : cusp.house}
              </text>
            </g>
          );
        })}

        {secondaryHouseChart.houses.map((cusp) => {
          const next = secondaryHouseChart.houses[cusp.house % secondaryHouseChart.houses.length];
          const start = toXY(cusp.longitude, subjectBRadius + 15);
          const end = toXY(cusp.longitude, innerRadius);
          const houseCenterLongitude = next
            ? normalizeDegrees(cusp.longitude + normalizeDegrees(next.longitude - cusp.longitude) / 2)
            : cusp.longitude;
          const label = toXY(houseCenterLongitude, subjectBHouseLabelRadius);

          return (
            <g className="cursor-help" key={`syn-partner-house-${cusp.house}`}>
              <title>{`${secondaryHouseName}: куспід ${cusp.house} дому\n${signLabelsUk[cusp.sign] ?? cusp.sign} ${formatZodiacDegree(
                cusp.signDegree
              )}\nАбсолютна довгота: ${cusp.longitude.toFixed(4)}°`}</title>
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className="stroke-[#79572f] stroke-[1.4] [stroke-dasharray:3_3]"
                style={solarLayout ? { strokeWidth: 1.5 * natalUnit } : undefined}
              />
              <text
                x={label.x}
                y={label.y}
                className="fill-[var(--chart-house)] text-[8px] font-semibold [dominant-baseline:middle] [text-anchor:middle]"
                style={solarLayout ? { fontSize: 12 * natalUnit, fontWeight: 700 } : undefined}
              >
                {solarLayout ? houseRomanNumerals[cusp.house - 1] : cusp.house}
              </text>
            </g>
          );
        })}

        {Array.from({ length: 12 }, (_, index) => {
          const signMeta = zodiacSigns[index];
          const divider = toXY(index * 30, outerRadius);
          const dividerEnd = toXY(index * 30, subjectARadius + 15);
          const sign = toXY(index * 30 + 15, signRadius);

          return (
            <g key={`syn-sign-${signMeta?.key ?? index}`}>
              {signMeta ? <title>{formatSignTooltip(signMeta, preview.subjectA)}</title> : null}
              {!solarLayout ? <line x1={divider.x} y1={divider.y} x2={dividerEnd.x} y2={dividerEnd.y} className="stroke-foreground stroke-[1]" /> : null}
              <text
                x={sign.x}
                y={sign.y}
                fill="var(--chart-ink)"
                className="text-base font-semibold [dominant-baseline:middle] [text-anchor:middle]"
                style={solarLayout ? { fontSize: 22 * natalUnit } : undefined}
              >
                {signGlyphs[index]}
              </text>
            </g>
          );
        })}

        {(solarLayout ? preview.interAspects : preview.interAspects.slice(0, 36)).map((aspect) => {
          const pointA = subjectAPoints.get(aspect.bodyA);
          const pointB = subjectBPoints.get(aspect.bodyB);

          if (!pointA || !pointB) {
            return null;
          }

          const a = toXY(pointA.longitude, subjectAAspectRadius);
          const b = toXY(pointB.longitude, subjectBAspectRadius);

          return (
            <line
              key={`syn-wheel-${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className={cn("stroke-[1] opacity-75", getAspectStrokeClass(aspect.type))}
              style={solarLayout ? { strokeWidth: 1.7 * natalUnit, opacity: 0.8 } : undefined}
            >
              <title>
                {subjectAName}: {pointLabelUk(pointA.key, pointA.label)} {aspectLabels[aspect.type] ?? aspect.type}{" "}
                {subjectBName}: {pointLabelUk(pointB.key, pointB.label)} · відстань{" "}
                {angularDistanceDegrees(pointA.longitude, pointB.longitude).toFixed(2)}° · орб {aspect.orb.toFixed(2)}°
              </title>
            </line>
          );
        })}

        {preview.subjectA.bodies.filter((point) => !solarLayout || point.kind !== "angle").map((point) => {
          const position = toXY(labelsA.get(point.key) ?? point.longitude, subjectARadius);

          return (
            <g key={`syn-a-${point.key}`}>
              <title>{`${subjectAName}\n${formatPointTooltip(point, preview.subjectA)}`}</title>
              {solarLayout ? <>
                <text x={position.x + 5} y={position.y - 5} className="fill-foreground text-[5px]">{Math.floor(point.signDegree)}°</text>
                {(point.speed ?? 0) < 0 ? <text x={position.x + 5} y={position.y + 5} className="fill-astro-coral font-bold" style={{ fontSize: 9 * natalUnit }}>R</text> : null}
              </> : <circle cx={position.x} cy={position.y} r="12" className="fill-background stroke-primary stroke-[1.3]" />}
              <text
                x={position.x}
                y={position.y}
                className={cn("font-bold [dominant-baseline:middle] [text-anchor:middle]", solarLayout ? "fill-foreground stroke-background [paint-order:stroke]" : "fill-primary text-xs")}
                style={solarLayout ? { fontSize: 17 * natalUnit, strokeWidth: 3 * natalUnit } : undefined}
              >
                {planetGlyphs[point.key] ?? point.label.slice(0, 2)}
              </text>
            </g>
          );
        })}

        {preview.subjectB.bodies.filter((point) => !solarLayout || point.kind !== "angle").map((point) => {
          const position = toXY(labelsB.get(point.key) ?? point.longitude, subjectBRadius);

          return (
            <g key={`syn-b-${point.key}`}>
              <title>{`${subjectBName}\n${formatPointTooltip(point, preview.subjectB)}`}</title>
              {solarLayout ? <>
                <text x={position.x + 5} y={position.y - 5} className="fill-foreground text-[5px]">{Math.floor(point.signDegree)}°</text>
                {(point.speed ?? 0) < 0 ? <text x={position.x + 5} y={position.y + 5} className="fill-astro-coral font-bold" style={{ fontSize: 9 * natalUnit }}>R</text> : null}
              </> : <circle cx={position.x} cy={position.y} r="11" className="fill-background stroke-[var(--chart-house-line)] stroke-[1.3]" />}
              <text
                x={position.x}
                y={position.y}
                className={cn("font-bold [dominant-baseline:middle] [text-anchor:middle]", solarLayout ? "fill-foreground stroke-background [paint-order:stroke]" : "fill-foreground text-[11px]")}
                style={solarLayout ? { fontSize: 17 * natalUnit, strokeWidth: 3 * natalUnit } : undefined}
              >
                {planetGlyphs[point.key] ?? point.label.slice(0, 2)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ProfessionalDataCard({
  aspects,
  chart,
  placements,
  observationContext
}: {
  aspects: Aspect[];
  chart: ChartResult | null;
  placements: ChartPoint[];
  observationContext?: KnowledgeSourceContext;
}) {
  const [activeTab, setActiveTab] = useState<ProfessionalDataTab>("placements");

  return (
    <Card className="min-w-0 xl:flex xl:h-full xl:min-h-0 xl:flex-col">
      <CardHeader className="shrink-0 pb-3">
        <CardDescription className="font-semibold uppercase text-primary">Data</CardDescription>
        <CardTitle>Професійні таблиці</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:space-y-0">
        <div
          className="mobile-tab-scroll flex snap-x gap-1 overflow-x-auto rounded-lg border bg-muted/30 p-1"
          role="tablist"
          aria-label="Професійні дані карти"
        >
          {professionalDataTabs.map((tab) => (
            <button
              aria-selected={activeTab === tab.key}
              className={cn(
                "min-h-10 shrink-0 snap-start rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                activeTab === tab.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
              )}
              key={`professional-tab-${tab.key}`}
              role="tab"
              type="button"
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-5 xl:mt-4 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pr-1" role="tabpanel">
          {activeTab === "signature" ? <SyntheticSignatureCard chart={chart} /> : null}
          {activeTab === "placements" ? <PlacementsTable placements={placements} observationContext={observationContext} /> : null}
          {activeTab === "rulerships" ? <PlanetRulershipsTable chart={chart} /> : null}
          {activeTab === "dignities" ? <DignitiesTable chart={chart} /> : null}
          {activeTab === "houses" ? <HousesTable chart={chart} /> : null}
          {activeTab === "connections" ? <HouseConnectionsTable chart={chart} /> : null}
          {activeTab === "aspects" ? <AspectsTable aspects={aspects} points={placements} observationContext={observationContext} /> : null}
          {activeTab === "configurations" ? <AspectConfigurationsPanel chart={chart} /> : null}

          {chart?.warnings.map((warning) => (
            <div
              className="rounded-lg border border-astro-amber/30 bg-astro-amber/10 p-3 text-sm text-astro-amber"
              key={warning.code}
            >
              {warning.message}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SyntheticSignatureCard({ chart }: { chart: ChartResult | null }) {
  const signature = chart?.syntheticSignature;
  const fields = chart?.houses.length
    ? calculateSignatureFields([...chart.angles, ...chart.bodies])
    : null;
  const polarityRows =
    signature?.scores.polarities && signature.scores.polarities.length > 0
      ? signature.scores.polarities
      : signature
        ? buildPolarityRowsFromSignScores(signature.scores.signs)
        : [];
  const polarity = signature?.polarity ?? polarityRows[0] ?? null;

  if (!signature) {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Синтетична сигнатура</h3>
        <p className="text-sm text-muted-foreground">Очікує перерахунок карти для балів синтетичного знаку.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Синтетична сигнатура</h3>
        <Badge variant="secondary">{signature.scores.total.toFixed(1)} балів</Badge>
      </div>
      <div className="grid gap-2">
        <SyntheticLeader
          label="Знак"
          value={signLabelsUk[signature.sign.key] ?? signature.sign.key}
          score={signature.sign.score}
        />
        <SyntheticLeader
          label="Стихія"
          value={syntheticElementLabelsUk[signature.element.key] ?? signature.element.key}
          score={signature.element.score}
        />
        <SyntheticLeader
          label="Хрест"
          value={syntheticCrossLabelsUk[signature.cross.key] ?? signature.cross.key}
          score={signature.cross.score}
        />
        {polarity ? (
          <SyntheticLeader
            label="Полярність"
            value={syntheticPolarityLabelsUk[polarity.key] ?? polarity.key}
            score={polarity.score}
          />
        ) : null}
      </div>
      <div className="grid gap-3">
        <SyntheticScoreGroup
          label="Стихії"
          rows={signature.scores.elements.map((row) => ({
            ...row,
            label: syntheticElementLabelsUk[row.key] ?? row.key
          }))}
          total={signature.scores.total}
        />
        <SyntheticScoreGroup
          label="Хрести"
          rows={signature.scores.crosses.map((row) => ({
            ...row,
            label: syntheticCrossLabelsUk[row.key] ?? row.key
          }))}
          total={signature.scores.total}
        />
        {polarityRows.length > 0 ? (
          <SyntheticScoreGroup
            label="Полярність"
            rows={polarityRows.map((row) => ({
              ...row,
              label: syntheticPolarityLabelsUk[row.key] ?? row.key
            }))}
            total={signature.scores.total}
          />
        ) : null}
        {fields && fields.total > 0 ? (
          <>
            <SyntheticScoreGroup label="Нічні та денні поля" rows={fields.dayNight} total={fields.total} />
            <SyntheticScoreGroup label="Східні та західні поля" rows={fields.eastWest} total={fields.total} />
            <SyntheticScoreGroup label="Квадранти" rows={fields.quadrants} total={fields.total} />
            {fields.unassigned > 0 ? (
              <p className="text-xs text-muted-foreground">Без визначеного дому: {fields.unassigned.toFixed(1)} балів.</p>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Поля та квадранти недоступні: доми карти не визначені.</p>
        )}
      </div>
    </div>
  );
}

function SyntheticLeader({ label, score, value }: { label: string; score: number; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">
        {value} · {score.toFixed(1)}
      </span>
    </div>
  );
}

function SyntheticScoreGroup({
  label,
  rows,
  total
}: {
  label: string;
  rows: Array<{ key: string; label: string; score: number }>;
  total: number;
}) {
  return (
    <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <div className="space-y-2">
        {rows.map((row) => {
          const percentage = total > 0 ? (row.score / total) * 100 : 0;

          return (
            <div className="grid gap-1" key={row.key}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="capitalize text-muted-foreground">{row.label}</span>
                <span className="font-semibold">{row.score.toFixed(1)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ObservationLink({ href, label, showBeta = false }: { href?: string; label: string; showBeta?: boolean }) {
  if (!href) return null;
  return <span className="inline-flex items-center gap-1.5"><Button asChild size="icon" variant="ghost"><a href={href} target="_blank" rel="noopener noreferrer" title={`Нове спостереження: ${label} · Beta`} aria-label={`Створити спостереження: ${label} (нова вкладка) · Beta`}><NotebookPen /></a></Button>{showBeta ? <BetaBadge /> : null}</span>;
}

function PlacementsTable({ placements, observationContext }: { placements: ChartPoint[]; observationContext?: KnowledgeSourceContext }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">Положення</h3>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Точка</TableHead>
              <TableHead>Позиція</TableHead>
              <TableHead>Дім</TableHead>
              <TableHead>Рух</TableHead>
              {observationContext ? <TableHead className="w-11 px-1" title="Спостереження · Beta"><span className="sr-only">Спостереження</span><BetaBadge /></TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {placements.length > 0 ? (
              placements.map((placement) => (
                <TableRow key={placement.key}>
                  <TableCell className="font-medium">
                    <span className="mr-2 inline-flex w-6 font-semibold text-primary">
                      {planetGlyphs[placement.key] ?? "•"}
                    </span>
                    {pointLabelUk(placement.key, placement.label)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {signLabelsUk[placement.sign] ?? placement.sign} {formatZodiacDegree(placement.signDegree)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{placement.house ?? "n/a"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatMotion(placement)}</TableCell>
                  {observationContext ? <TableCell className="p-0"><ObservationLink href={knowledgeSeedHref(pointKnowledgeSeed(placement, observationContext.birthTimeKnown), observationContext.sourceProfileId)} label={pointLabelUk(placement.key, placement.label)} /></TableCell> : null}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={observationContext ? 5 : 4} className="text-muted-foreground">
                  Очікує дані карти
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function PlanetRulershipsTable({ chart }: { chart: ChartResult | null }) {
  const rulershipOrder = new Map(rulerPlanetOrder.map((pointKey, index) => [pointKey, index]));
  const rulerships =
    chart?.planetRulerships
      ?.filter((rulership) => rulership.houses.length > 0 && rulershipOrder.has(rulership.pointKey))
      .sort(
        (left, right) =>
          (rulershipOrder.get(left.pointKey) ?? rulerPlanetOrder.length) -
          (rulershipOrder.get(right.pointKey) ?? rulerPlanetOrder.length)
      ) ?? [];
  const pointsByKey = new Map([...(chart?.angles ?? []), ...(chart?.bodies ?? [])].map((point) => [point.key, point]));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Планети-управителі</h3>
        <Badge variant="secondary">{rulerships.length}</Badge>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Планета</TableHead>
              <TableHead>Стоїть / править</TableHead>
              <TableHead>Директні</TableHead>
              <TableHead>Ретроградні</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rulerships.length > 0 ? (
              rulerships.map((rulership) => {
                const placementHouse = pointsByKey.get(rulership.pointKey)?.house;

                return (
                  <TableRow key={`rulership-${rulership.pointKey}`}>
                    <TableCell className="font-medium">
                      <span className="mr-2 inline-flex w-6 font-semibold text-primary">
                        {planetGlyphs[rulership.pointKey] ?? "•"}
                      </span>
                      {pointLabelUk(rulership.pointKey, rulership.pointLabel)}
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      {placementHouse ?? "n/a"} ({formatHouseList(rulership.houses)})
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatHouseList(rulership.directHouses)}</TableCell>
                    <TableCell className="text-muted-foreground">{formatHouseList(rulership.retrogradeHouses)}</TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground">
                  Для списку управителів потрібні розраховані доми. Перерахуй стару збережену карту, якщо таблиця порожня.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function DignitiesTable({ chart }: { chart: ChartResult | null }) {
  const dignities = chart?.essentialDignities ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Диспозитори</h3>
        <Badge variant="secondary">{dignities.length}</Badge>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Планета</TableHead>
              <TableHead>Сила планети</TableHead>
              <TableHead>Диспозитор</TableHead>
              <TableHead>Ланцюг</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dignities.length > 0 ? (
              dignities.map((dignity) => (
                <TableRow key={dignity.pointKey}>
                  <TableCell className="font-medium">
                    <span className="mr-2 inline-flex w-6 font-semibold text-primary">
                      {planetGlyphs[dignity.pointKey] ?? "•"}
                    </span>
                    {pointLabelUk(dignity.pointKey, dignity.pointLabel)}
                  </TableCell>
                  <TableCell className={cn("font-medium", getDignityTextClass(dignity.dignity))}>
                    {dignityLabelsUk[dignity.dignity] ?? dignity.dignity} ({dignity.score > 0 ? "+" : ""}
                    {dignity.score})
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {dignity.dispositorKey
                      ? `${planetGlyphs[dignity.dispositorKey] ?? ""} ${pointLabelUk(
                          dignity.dispositorKey,
                          dignity.dispositorLabel
                        )}`
                      : "n/a"}
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-muted-foreground" title={formatDispositorChain(dignity)}>
                    {formatDispositorChain(dignity)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground">
                  Очікує розрахунок диспозиторів.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function HousesTable({ chart }: { chart: ChartResult | null }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">Доми</h3>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Дім</TableHead>
              <TableHead>Куспід</TableHead>
              <TableHead>Тема</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {chart && chart.houses.length > 0 ? (
              chart.houses.map((house) => (
                <TableRow key={house.house}>
                  <TableCell className="font-medium">{house.house}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {signLabelsUk[house.sign] ?? house.sign} {formatZodiacDegree(house.signDegree)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{houseTopicsUk[house.house] ?? "n/a"}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground">
                  Для домів потрібен відомий час народження.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function HouseConnectionsTable({ chart }: { chart: ChartResult | null }) {
  const connections = chart?.houseConnections ?? [];
  const houseRulers = chart?.houseRulers ?? [];
  const connectionMap = new Map(connections.map((connection) => [houseConnectionKey(connection.fromHouse, connection.toHouse), connection]));
  const houses = Array.from({ length: 12 }, (_, index) => index + 1);
  const houseTotals = summarizeHouseConnectionsByHouse(connections, houses);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Зв'язки полів / домів (СПбАА)</h3>
        <Badge variant="secondary">{connections.length}</Badge>
      </div>
      {connections.length > 0 || houseRulers.length > 0 ? (
        <>
          <HouseRulersTable houseRulers={houseRulers} />

          <div className="overflow-auto rounded-lg border">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-card">
                <tr>
                  <th className="h-7 w-8 border-b border-r px-0.5 text-center font-semibold text-muted-foreground">Поле</th>
                  {houses.map((house) => (
                    <th className="h-7 border-b border-r px-0.5 text-center font-semibold text-muted-foreground" key={`house-col-${house}`}>
                      {house}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {houses.map((fromHouse) => (
                  <tr key={`house-row-${fromHouse}`}>
                    <th className="h-8 border-b border-r bg-muted/30 px-0.5 text-center font-semibold">{fromHouse}</th>
                    {houses.map((toHouse) => {
                      const connection = connectionMap.get(houseConnectionKey(fromHouse, toHouse));

                      return (
                        <td
                          className={cn(
                            "h-8 whitespace-pre-line border-b border-r px-0.5 py-0.5 text-center align-middle font-medium leading-[1.15]",
                            getHouseConnectionCellClass(connection)
                          )}
                          key={`house-cell-${fromHouse}-${toHouse}`}
                          title={connection ? formatHouseConnectionTitle(connection) : undefined}
                        >
                          {connection ? formatHouseConnectionMatrixScore(connection) : formatEmptyHouseConnectionMatrixScore()}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-card">
                <tr>
                  <th className="h-12 border-r px-0.5 text-center font-semibold text-primary">Σ</th>
                  {houses.map((house) => {
                    const total = houseTotals.get(house);

                    return (
                      <td
                        className={cn(
                          "h-12 whitespace-pre-line border-r px-0.5 py-0.5 text-center align-middle font-semibold leading-[1.15]",
                          getHouseConnectionSummaryCellClass(total)
                        )}
                        key={`house-total-${house}`}
                        title={total ? formatHouseConnectionSummaryTitle(total) : undefined}
                      >
                        {total ? formatHouseConnectionSummaryScore(total) : formatEmptyHouseConnectionSummaryScore()}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Badge variant="outline">+ гармонійні</Badge>
            <Badge variant="outline">- напружені</Badge>
            <Badge variant="outline">Σ містить = усього</Badge>
          </div>
          <div className="space-y-2">
            {connections.slice(0, 8).map((connection) => (
              <div className="rounded-lg border bg-muted/20 p-3 text-xs" key={`house-link-${connection.fromHouse}-${connection.toHouse}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {connection.fromHouse} дім + {connection.toHouse} дім
                  </span>
                  <span className="text-muted-foreground">{formatHouseConnectionInlineScore(connection)}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{formatHouseConnectionTitle(connection)}</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Для зв'язків домів потрібен відомий час народження і розраховані доми. Якщо відкрито стару збережену карту,
          перерахуй її ще раз.
        </p>
      )}
    </div>
  );
}

function HouseRulersTable({ houseRulers }: { houseRulers: HouseRuler[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table className="[&_th]:h-8 [&_th]:px-1 [&_td]:px-1 [&_td]:py-1">
        <TableHeader className="sticky top-0 z-10 bg-card">
          <TableRow>
            <TableHead>Дім</TableHead>
            <TableHead>Знак</TableHead>
            <TableHead>Основа</TableHead>
            <TableHead>Управитель</TableHead>
            <TableHead>Стоїть</TableHead>
            <TableHead>Рух</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {houseRulers.length > 0 ? (
            houseRulers.map((ruler) => (
              <TableRow key={`house-ruler-${ruler.house}-${ruler.sign}-${ruler.rulerKey}-${ruler.rulerType}-${ruler.rulerSource ?? "cusp"}`}>
                <TableCell className="font-semibold">{ruler.house}</TableCell>
                <TableCell className="text-muted-foreground">{signLabelsUk[ruler.sign] ?? ruler.sign}</TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {ruler.rulerSource === "fixed-house"
                    ? "фікс. 8 дім"
                    : ruler.rulerSource === "contained-sign"
                      ? `дод. знак · ${ruler.signCoverageDegrees?.toFixed(1) ?? "n/a"}°`
                      : "куспід"}
                </TableCell>
                <TableCell className="font-medium">
                  {planetGlyphs[ruler.rulerKey] ?? ruler.rulerKey} {pointLabelUk(ruler.rulerKey, ruler.rulerLabel)}{" "}
                  <span className="text-xs text-muted-foreground">({rulerTypeLabelsUk[ruler.rulerType]})</span>
                </TableCell>
                <TableCell className="text-muted-foreground">{ruler.rulerHouse ? `${ruler.rulerHouse} дім` : "n/a"}</TableCell>
                <TableCell className="text-muted-foreground">{ruler.motion ? motionLabelsUk[ruler.motion] : "n/a"}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground">
                Очікує управителів домів.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

type HouseConnectionSummary = {
  house: number;
  harmonious: number;
  tense: number;
  total: number;
};

function houseConnectionKey(fromHouse: number, toHouse: number): string {
  const [orderedFromHouse, orderedToHouse] = fromHouse <= toHouse ? [fromHouse, toHouse] : [toHouse, fromHouse];

  return `${orderedFromHouse}-${orderedToHouse}`;
}

function summarizeHouseConnectionsByHouse(
  connections: HouseConnection[],
  houses: number[]
): Map<number, HouseConnectionSummary> {
  const totals = new Map(
    houses.map((house) => [
      house,
      {
        house,
        harmonious: 0,
        tense: 0,
        total: 0
      }
    ])
  );

  const addConnectionToHouse = (house: number, connection: HouseConnection): void => {
    const total = totals.get(house);

    if (!total) {
      return;
    }

    total.harmonious += connection.harmonious;
    total.tense += connection.tense;
    total.total += connection.total;
  };

  for (const connection of connections) {
    addConnectionToHouse(connection.fromHouse, connection);

    if (connection.toHouse !== connection.fromHouse) {
      addConnectionToHouse(connection.toHouse, connection);
    }
  }

  return new Map([...totals.entries()].filter(([, total]) => total.total > 0));
}

function getHouseConnectionSummaryCellClass(summary: HouseConnectionSummary | undefined): string {
  if (!summary) {
    return "bg-muted/20 text-muted-foreground";
  }

  if (summary.harmonious > 0 && summary.tense > 0) {
    return "bg-muted/70 text-foreground";
  }

  if (summary.tense > summary.harmonious) {
    return "bg-[var(--aspect-tense)]/20 text-[var(--aspect-tense)]";
  }

  if (summary.harmonious > 0) {
    return "bg-astro-coral/20 text-astro-coral";
  }

  return "bg-muted/60 text-muted-foreground";
}

function formatHouseConnectionSummaryScore(summary: HouseConnectionSummary): string {
  return `+${summary.harmonious}\n-${summary.tense}\n=${summary.total}`;
}

function formatHouseConnectionSummaryTitle(summary: HouseConnectionSummary): string {
  return `${summary.house} дім: плюсові ${summary.harmonious}, мінусові ${summary.tense}, усього ${summary.total}`;
}

function getHouseConnectionCellClass(connection: HouseConnection | undefined): string {
  if (!connection) {
    return "bg-background";
  }

  if (connection.harmonious > 0 && connection.tense > 0) {
    return "bg-muted/60 text-foreground";
  }

  if (connection.tense > connection.harmonious) {
    return "bg-[var(--aspect-tense)]/15 text-[var(--aspect-tense)]";
  }

  if (connection.harmonious > 0) {
    return "bg-[var(--aspect-harmonious)]/15 text-[var(--aspect-harmonious)]";
  }

  return "bg-muted/50 text-muted-foreground";
}

function formatEmptyHouseConnectionMatrixScore(): string {
  return "+0\n-0";
}

function formatEmptyHouseConnectionSummaryScore(): string {
  return "+0\n-0\n=0";
}

function formatHouseConnectionMatrixScore(connection: Pick<HouseConnection, "harmonious" | "tense">): string {
  return `+${connection.harmonious}\n-${connection.tense}`;
}

function formatHouseConnectionInlineScore(connection: HouseConnection): string {
  const parts = [
    connection.harmonious > 0 ? `+${connection.harmonious}` : "",
    connection.tense > 0 ? `-${connection.tense}` : ""
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : String(connection.total);
}

function formatHouseConnectionPlanetLabel(pointKey: string): string {
  return planetLabelsUk[pointKey] ?? planetLabels[pointKey] ?? pointKey;
}

function formatHouseConnectionRole(role: "placement" | "ruler"): string {
  return role === "placement" ? "П" : "У";
}

function formatHouseConnectionAspectAngle(detail: HouseConnection["details"][number]): string {
  if (detail.aspectAngle === undefined) {
    return "";
  }

  return ` ${Math.round(detail.aspectAngle)}`;
}

function formatHouseConnectionTitle(connection: HouseConnection): string {
  return connection.details
    .map((detail) => {
      const sign = detail.tone === "tense" ? "-" : "+";
      const planetA = formatHouseConnectionPlanetLabel(detail.planetA);
      const planetB = formatHouseConnectionPlanetLabel(detail.planetB ?? detail.planetA);
      const describeRole = (role: "placement" | "ruler", source?: string, zodiacSign?: string) => {
        const label = formatHouseConnectionRole(role);
        if (!source) return label;
        if (source === "fixed-house") return `${label}: фіксоване управління`;
        return `${label}: ${zodiacSign ? signLabelsUk[zodiacSign] ?? zodiacSign : ""}, ${source === "cusp" ? "куспід" : "додатковий знак"}`;
      };
      const roleA = describeRole(detail.fromRole, detail.fromRulerSource, detail.fromSign);
      const roleB = describeRole(detail.toRole, detail.toRulerSource, detail.toSign);
      const aspectAngle = detail.source === "aspect" ? formatHouseConnectionAspectAngle(detail) : "";
      const fromHouse = detail.fromHouse ?? connection.fromHouse;
      const toHouse = detail.toHouse ?? connection.toHouse;

      return `${sign} ${fromHouse} ${planetA} (${roleA}) - ${toHouse} ${planetB} (${roleB})${aspectAngle}`;
    })
    .join("\n");
}

function AspectsTable({ aspects, points, observationContext }: { aspects: Aspect[]; points: ChartPoint[]; observationContext?: KnowledgeSourceContext }) {
  const planetAspectKeys = new Set(primaryPlanetOrder);
  const matrixPoints = points.filter((point) => planetAspectKeys.has(point.key));
  const pointsByKey = new Map(points.map((point) => [point.key, point]));
  const planetAspects = aspects.filter((aspect) => planetAspectKeys.has(aspect.bodyA) && planetAspectKeys.has(aspect.bodyB));
  const aspectMap = new Map<string, Aspect>();

  for (const aspect of planetAspects) {
    aspectMap.set(`${aspect.bodyA}-${aspect.bodyB}`, aspect);
    aspectMap.set(`${aspect.bodyB}-${aspect.bodyA}`, aspect);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Аспекти</h3>
        <Badge variant="secondary">{planetAspects.length}</Badge>
      </div>

      <div className="overflow-auto rounded-lg border">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-card">
            <tr>
              <th className="h-7 w-7 border-b border-r bg-card px-0.5 text-left font-semibold text-muted-foreground" />
              {matrixPoints.map((point) => (
                <th
                  className="h-7 border-b border-r px-0.5 text-center font-semibold text-muted-foreground"
                  key={`aspect-col-${point.key}`}
                  title={pointLabelUk(point.key, point.label)}
                >
                  {planetGlyphs[point.key] ?? point.label.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrixPoints.map((rowPoint, rowIndex) => (
              <tr key={`aspect-row-${rowPoint.key}`}>
                <th
                  className="h-8 border-b border-r bg-muted/30 px-0.5 text-center font-semibold text-muted-foreground"
                  title={pointLabelUk(rowPoint.key, rowPoint.label)}
                >
                  {planetGlyphs[rowPoint.key] ?? rowPoint.label.slice(0, 2)}
                </th>
                {matrixPoints.map((columnPoint, columnIndex) => {
                  const aspect = rowIndex > columnIndex ? aspectMap.get(`${rowPoint.key}-${columnPoint.key}`) : undefined;
                  const observationHref = aspect && observationContext ? knowledgeSeedHref(aspectKnowledgeSeed(aspect), observationContext.sourceProfileId) : undefined;

                  return (
                    <td
                      className={cn(
                        "h-8 border-b border-r px-0.5 py-0.5 text-center align-middle",
                        aspect ? getAspectMatrixCellClass(aspect.type) : "bg-background text-muted-foreground"
                      )}
                      key={`aspect-cell-${rowPoint.key}-${columnPoint.key}`}
                      title={aspect ? formatAspectTitle(aspect, pointsByKey) : undefined}
                    >
                      {aspect ? (
                        observationHref ? <a href={observationHref} target="_blank" rel="noopener noreferrer" className="inline-grid min-h-7 w-full items-center gap-0.5 rounded-sm focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Створити спостереження: ${formatAspectTitle(aspect, pointsByKey)} (нова вкладка)`}>
                          <span className="text-sm font-bold leading-none">{aspectGlyphs[aspect.type] ?? aspect.type}</span>
                          <span className="text-[10px] leading-none">{aspect.orb.toFixed(1)}°</span>
                        </a> : <span className="inline-grid gap-0.5">
                          <span className="text-sm font-bold leading-none">{aspectGlyphs[aspect.type] ?? aspect.type}</span>
                          <span className="text-[10px] leading-none">{aspect.orb.toFixed(1)}°</span>
                        </span>
                      ) : rowIndex === columnIndex ? (
                        "·"
                      ) : (
                        ""
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table className="[&_th]:h-8 [&_th]:px-1 [&_td]:px-1 [&_td]:py-1">
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Планета A</TableHead>
              <TableHead>Аспект</TableHead>
              <TableHead>Планета B</TableHead>
              <TableHead>Орб</TableHead>
              {observationContext ? <TableHead className="w-11 px-1" title="Спостереження · Beta"><span className="sr-only">Спостереження</span><BetaBadge /></TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {planetAspects.length > 0 ? (
              planetAspects.slice(0, 24).map((aspect) => {
                const pointA = pointsByKey.get(aspect.bodyA);
                const pointB = pointsByKey.get(aspect.bodyB);

                return (
                  <TableRow key={`${aspect.bodyA}-${aspect.type}-${aspect.bodyB}`}>
                    <TableCell className="font-medium">
                      {planetGlyphs[aspect.bodyA] ?? aspect.bodyA} {pointLabelUk(aspect.bodyA, pointA?.label)}
                    </TableCell>
                    <TableCell className={cn("font-medium", getAspectTextClass(aspect.type))}>
                      {aspectGlyphs[aspect.type] ?? ""} {aspectLabels[aspect.type] ?? aspect.type}
                    </TableCell>
                    <TableCell className="font-medium">
                      {planetGlyphs[aspect.bodyB] ?? aspect.bodyB} {pointLabelUk(aspect.bodyB, pointB?.label)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{aspect.orb.toFixed(2)}°</TableCell>
                    {observationContext ? <TableCell><ObservationLink href={knowledgeSeedHref(aspectKnowledgeSeed(aspect), observationContext.sourceProfileId)} label={formatAspectTitle(aspect, pointsByKey)} /></TableCell> : null}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={observationContext ? 5 : 4} className="text-muted-foreground">
                  Немає аспектів між планетами у поточних фільтрах.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function AspectConfigurationsPanel({ chart }: { chart: ChartResult | null }) {
  const configurations = chart?.aspectConfigurations ?? [];
  const pointsByKey = new Map(chart?.bodies.map((point) => [point.key, point]) ?? []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Аспектні конфігурації</h3>
          <p className="mt-1 text-xs text-muted-foreground">Фігури між десятьма основними планетами</p>
        </div>
        <Badge variant="secondary">{configurations.length}</Badge>
      </div>

      {configurations.length > 0 ? (
        <div className="divide-y overflow-hidden rounded-lg border">
          {configurations.map((configuration, index) => {
            const apex = configuration.apexKey ? pointsByKey.get(configuration.apexKey) : undefined;

            return (
              <div className="space-y-3 p-3" key={`${configuration.type}-${configuration.pointKeys.join("-")}-${index}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{aspectConfigurationLabels[configuration.type]}</div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      {configuration.pointKeys.map((pointKey) => {
                        const point = pointsByKey.get(pointKey);
                        return (
                          <span className="whitespace-nowrap" key={`${configuration.type}-${pointKey}`}>
                            <span className="font-semibold text-primary">{planetGlyphs[pointKey] ?? "•"}</span>{" "}
                            {pointLabelUk(pointKey, point?.label)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Badge variant="outline">макс. орб {configuration.maxOrb.toFixed(2)}°</Badge>
                    <Badge variant="secondary">точність {configuration.score.toFixed(0)}%</Badge>
                  </div>
                </div>

                {apex ? (
                  <div className="text-xs text-muted-foreground">
                    Вершина:{" "}
                    <span className="font-medium text-foreground">
                      {planetGlyphs[apex.key] ?? "•"} {pointLabelUk(apex.key, apex.label)}
                    </span>
                  </div>
                ) : null}

                <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                  {configuration.links.map((link) => (
                    <div
                      className="flex min-w-0 items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-2 text-xs"
                      key={`${configuration.type}-${link.bodyA}-${link.type}-${link.bodyB}`}
                    >
                      <span className="truncate" title={`${planetLabelsUk[link.bodyA] ?? link.bodyA} - ${planetLabelsUk[link.bodyB] ?? link.bodyB}`}>
                        {planetGlyphs[link.bodyA] ?? link.bodyA}{" "}
                        <span className={getAspectTextClass(link.type)}>{aspectGlyphs[link.type] ?? link.type}</span>{" "}
                        {planetGlyphs[link.bodyB] ?? link.bodyB}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{link.orb.toFixed(2)}°</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          У цій карті не знайдено конфігурацій у межах професійних орбісів.
        </div>
      )}
    </div>
  );
}

function PlaceSearchPanel({
  error,
  results,
  status,
  onSelect
}: {
  error: string | null;
  results: PlaceSearchResult[];
  status: "idle" | "loading" | "ready" | "error";
  onSelect: (place: PlaceSearchResult) => void;
}) {
  if (status === "idle" || status === "loading") {
    return null;
  }

  if (status === "error") {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
        {error ?? "Не вдалося знайти місце"}
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
        Нічого не знайдено. Спробуй уточнити місто або країну.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      {results.map((place) => (
        <button
          className="grid w-full gap-1 border-b px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          key={`${place.provider}-${place.providerId}`}
          type="button"
          onClick={() => onSelect(place)}
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <MapPin className="h-4 w-4 text-primary" />
            {place.displayName}
          </span>
          <span className="pl-6 text-xs text-muted-foreground">
            {place.timezone ?? "timezone n/a"} · {place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}
          </span>
        </button>
      ))}
    </div>
  );
}

function SaveStateMessage({
  error,
  profileId,
  status
}: {
  error: string | null;
  profileId: string | null;
  status: "idle" | "saving" | "saved" | "error";
}) {
  if (status === "idle") {
    return null;
  }

  if (status === "saving") {
    return (
      <div className="mt-4 rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
        Зберігаю карту в базу даних...
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
        {error ?? "Не вдалося зберегти карту"}
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-lg border border-primary/25 bg-primary/10 p-3 text-sm text-primary">
      Карту збережено{profileId ? `: ${profileId}` : ""}.
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isStub = status === "stub";
  const isReady = status === "swiss-ephemeris";

  return (
    <Badge
      variant="secondary"
      className={cn(
        "justify-center py-2",
        isStub && "bg-astro-amber/15 text-astro-amber hover:bg-astro-amber/20",
        isReady && "bg-primary/10 text-primary hover:bg-primary/15"
      )}
    >
      {status}
    </Badge>
  );
}

function assignChartMarkerRadii(points: ChartPoint[], radii: number[], minimumSeparation = 9): Map<string, number> {
  const assignedByRadius = new Map<number, number[]>();
  const result = new Map<string, number>();
  const sortedPoints = [...points].sort((pointA, pointB) => pointA.longitude - pointB.longitude);

  for (const point of sortedPoints) {
    let selectedRadius = radii[0] ?? 0;
    let bestSeparation = -1;

    for (const radius of radii) {
      const assignedLongitudes = assignedByRadius.get(radius) ?? [];
      const nearestSeparation =
        assignedLongitudes.length === 0
          ? 180
          : Math.min(
              ...assignedLongitudes.map((longitude) => {
                const difference = Math.abs(normalizeDegrees(point.longitude) - normalizeDegrees(longitude));
                return Math.min(difference, 360 - difference);
              })
            );

      if (nearestSeparation >= minimumSeparation) {
        selectedRadius = radius;
        bestSeparation = nearestSeparation;
        break;
      }

      if (nearestSeparation > bestSeparation) {
        selectedRadius = radius;
        bestSeparation = nearestSeparation;
      }
    }

    assignedByRadius.set(selectedRadius, [...(assignedByRadius.get(selectedRadius) ?? []), point.longitude]);
    result.set(point.key, selectedRadius);
  }

  return result;
}

const houseRomanNumerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export function ChartWheel({
  chart,
  visiblePointKeys,
  printMode = false,
  label = "Колесо натальної карти",
  observationContext
}: {
  chart: WheelChart | null;
  visiblePointKeys: VisiblePointSettings;
  printMode?: boolean;
  label?: string;
  observationContext?: KnowledgeSourceContext;
}) {
  const markerId = `angle-arrowhead-${useId().replace(/:/g, "")}`;
  const [hoveredPointKey, setHoveredPointKey] = useState<string | null>(null);
  const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null);
  const center = 300;
  const outerRadius = 260;
  const zodiacInnerRadius = 220;
  const signRadius = 240;
  const pointRadii = [200, 181, 162, 143];
  const outerPointRadius = pointRadii[0] ?? 200;
  const innerPointRadius = pointRadii[pointRadii.length - 1] ?? 143;
  const cuspOuterRadius = outerRadius + 16;
  const houseLabelRadius = outerRadius + 30;
  const aspectRadius = 100;
  const ascendant = chart?.angles.find((angle) => angle.key === "asc") ?? null;
  const midheaven = chart?.angles.find((angle) => angle.key === "mc") ?? null;
  const wheelOffset = ascendant ? normalizeDegrees(270 + ascendant.longitude) : 0;

  const toXY = (longitude: number, radius: number): { x: number; y: number } => {
    const visualLongitude = normalizeDegrees(wheelOffset - longitude);
    const angle = ((visualLongitude - 90) * Math.PI) / 180;

    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius
    };
  };

  const points = chart ? [...chart.angles, ...chart.bodies].filter((point) => isPointVisible(visiblePointKeys, point.key)) : [];
  const pointMarkers = chart?.bodies.filter((point) => isPointVisible(visiblePointKeys, point.key)) ?? [];
  const pointMarkerRadii = assignChartMarkerRadii(pointMarkers, pointRadii);
  const pointsByKey = new Map(points.map((chartPoint) => [chartPoint.key, chartPoint]));
  const activePointKey = printMode ? null : hoveredPointKey ?? selectedPointKey;
  const activePoint = activePointKey ? pointsByKey.get(activePointKey) ?? null : null;
  const highlightedHouses = new Set(activePointKey ? getRuledHouseNumbers(chart, activePointKey) : []);
  const angleMarkers = [
    ascendant,
    chart?.angles.find((angle) => angle.key === "desc") ??
      (ascendant
        ? {
            key: "desc",
            label: "Descendant",
            longitude: normalizeDegrees(ascendant.longitude + 180)
          }
        : null),
    chart?.angles.find((angle) => angle.key === "ic") ??
      (midheaven
        ? {
            key: "ic",
            label: "Imum Coeli",
            longitude: normalizeDegrees(midheaven.longitude + 180)
          }
        : null),
    midheaven
  ].filter(
    (angle): angle is { key: string; label: string; longitude: number } =>
      angle !== null && angle !== undefined && isPointVisible(visiblePointKeys, angle.key)
  );

  const annularSectorPath = (startLongitude: number, endLongitude: number): string => {
    const outerStart = toXY(startLongitude, outerRadius);
    const outerEnd = toXY(endLongitude, outerRadius);
    const innerEnd = toXY(endLongitude, zodiacInnerRadius);
    const innerStart = toXY(startLongitude, zodiacInnerRadius);

    return [
      `M ${outerStart.x} ${outerStart.y}`,
      `A ${outerRadius} ${outerRadius} 0 0 0 ${outerEnd.x} ${outerEnd.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${zodiacInnerRadius} ${zodiacInnerRadius} 0 0 1 ${innerStart.x} ${innerStart.y}`,
      "Z"
    ].join(" ");
  };

  return (
    <div className="chart-viewport relative mx-auto w-full">
      {!printMode ? <ChartExpandButton /> : null}
      <svg
        className={cn("zoria-chart aspect-square w-full overflow-visible", printMode && "pointer-events-none")}
        viewBox="-55 -55 710 710"
        role="img"
        aria-label={label}
        onClick={() => setSelectedPointKey(null)}
      >
        <defs>
          <marker id={markerId} markerHeight="8" markerWidth="8" orient="auto" refX="7" refY="4">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
          </marker>
        </defs>

        <circle cx={center} cy={center} r={outerRadius} className="fill-[var(--chart-cream)] stroke-[var(--chart-outline)] stroke-[1.8]" />

        {Array.from({ length: 12 }, (_, index) => {
          const signMeta = zodiacSigns[index];
          const start = toXY(index * 30, outerRadius);
          const end = toXY(index * 30, zodiacInnerRadius);
          const sign = toXY(index * 30 + 15, signRadius);

          return (
            <g className="cursor-help" key={signMeta?.key ?? index}>
              {signMeta && !printMode ? <title>{formatSignTooltip(signMeta, chart)}</title> : null}
              <path
                d={annularSectorPath(index * 30, (index + 1) * 30)}
                fill={signMeta?.color}
                fillOpacity={1}
              />
              <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="stroke-[var(--chart-house-line)] stroke-[1]" />
              <text
                x={sign.x}
                y={sign.y}
                fill="var(--chart-ink)"
                className="text-[22px] font-semibold [dominant-baseline:middle] [text-anchor:middle]"
              >
                {signGlyphs[index]}
              </text>
            </g>
          );
        })}

        <circle cx={center} cy={center} r={zodiacInnerRadius} className="fill-none stroke-[var(--chart-outline)] stroke-[1.2]" />
        <circle cx={center} cy={center} r={outerPointRadius + 14} className="fill-none stroke-[var(--chart-house-line)] stroke-[1]" />
        <circle cx={center} cy={center} r={innerPointRadius - 14} className="fill-none stroke-[var(--chart-house-line)] stroke-[1]" />
        <circle
          cx={center}
          cy={center}
          r={aspectRadius}
          className="fill-[var(--chart-cream)] stroke-[var(--chart-house-line)] stroke-[1.2]"
        />

        {chart?.houses.map((cusp) => {
          const start = toXY(cusp.longitude, cuspOuterRadius);
          const end = toXY(cusp.longitude, aspectRadius);
          // Offset the label into its house so axis arrows remain unobstructed.
          const label = toXY(normalizeDegrees(cusp.longitude + 4), houseLabelRadius);
          const isHighlightedHouse = highlightedHouses.has(cusp.house);

          return (
            <g className="cursor-help" key={`house-${cusp.house}`}>
              <title>{`Куспід ${cusp.house} дому\n${signLabelsUk[cusp.sign] ?? cusp.sign} ${formatZodiacDegree(cusp.signDegree)}\nАбсолютна довгота: ${cusp.longitude.toFixed(4)}°`}</title>
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className={cn("stroke-[var(--chart-house-line)]", isHighlightedHouse ? "stroke-[2.4]" : "stroke-[1.1] opacity-75")}
              />
              <text
                x={label.x}
                y={label.y}
                className={cn(
                  "fill-[var(--chart-house)] font-bold [dominant-baseline:middle] [text-anchor:middle]",
                  isHighlightedHouse ? "text-[14px]" : "text-[12px]"
                )}
              >
                {houseRomanNumerals[cusp.house - 1] ?? cusp.house}
              </text>
            </g>
          );
        })}

        {chart?.aspects
          .filter((aspect) => isPointVisible(visiblePointKeys, aspect.bodyA) && isPointVisible(visiblePointKeys, aspect.bodyB))
          .slice(0, printMode ? undefined : 24)
          .map((aspect) => {
            const pointA = pointsByKey.get(aspect.bodyA);
            const pointB = pointsByKey.get(aspect.bodyB);

            if (!pointA || !pointB) {
              return null;
            }

            const a = toXY(pointA.longitude, aspectRadius);
            const b = toXY(pointB.longitude, aspectRadius);
            const isRelated = !activePointKey || aspect.bodyA === activePointKey || aspect.bodyB === activePointKey;
            const observationHref = !printMode && observationContext ? knowledgeSeedHref(aspectKnowledgeSeed(aspect), observationContext.sourceProfileId) : undefined;

            const content = (
              <g className={observationHref ? "cursor-pointer" : "cursor-help"} key={`${aspect.bodyA}-${aspect.bodyB}-${aspect.type}`}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="stroke-transparent stroke-[12]"
                  style={{ pointerEvents: "stroke" }}
                >
                  <title>{`${formatAspectTitle(aspect, pointsByKey)}${observationHref ? "\nСтворити спостереження у новій вкладці" : ""}`}</title>
                </line>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className={cn(
                    "pointer-events-none",
                    getAspectStrokeClass(aspect.type),
                    isRelated ? "stroke-[1.7] opacity-80" : "stroke-[1] opacity-10"
                  )}
                />
              </g>
            );
            return observationHref ? <a key={`${aspect.bodyA}-${aspect.bodyB}-${aspect.type}`} href={observationHref} target="_blank" rel="noopener noreferrer" tabIndex={0} aria-label={`Створити спостереження: ${formatAspectTitle(aspect, pointsByKey)} (нова вкладка)`} onClick={(event) => event.stopPropagation()}>{content}</a> : content;
          })}

        {angleMarkers.map((anglePoint) => {
          const tail = toXY(anglePoint.longitude, outerRadius + 28);
          const head = toXY(anglePoint.longitude, outerRadius + 3);
          const label = toXY(anglePoint.longitude, outerRadius + 44);
          const fullAnglePoint = pointsByKey.get(anglePoint.key);
          const isActive = activePointKey === anglePoint.key;

          return (
            <g
              className="cursor-pointer outline-none"
              key={`angle-${anglePoint.key}`}
              role={printMode ? undefined : "button"}
              tabIndex={printMode ? undefined : 0}
              onBlur={() => setHoveredPointKey(null)}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedPointKey(anglePoint.key);
              }}
              onFocus={() => setHoveredPointKey(anglePoint.key)}
              onMouseEnter={() => setHoveredPointKey(anglePoint.key)}
              onMouseLeave={() => setHoveredPointKey(null)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedPointKey(anglePoint.key);
                }
              }}
            >
              {fullAnglePoint && !printMode ? <title>{formatPointTooltip(fullAnglePoint, chart)}</title> : null}
              <line
                x1={tail.x}
                y1={tail.y}
                x2={head.x}
                y2={head.y}
                markerEnd={`url(#${markerId})`}
                className={cn(isActive ? "stroke-[3]" : "stroke-[2]", getAngleStrokeClass(anglePoint.key))}
              />
              <text
                x={label.x}
                y={label.y}
                className={cn(
                  "text-[12px] font-bold uppercase [dominant-baseline:middle] [text-anchor:middle]",
                  getAngleFillClass(anglePoint.key)
                )}
              >
                {planetGlyphs[anglePoint.key] ?? pointLabelUk(anglePoint.key, anglePoint.label)}
              </text>
            </g>
          );
        })}

        {pointMarkers.map((chartPoint) => {
          const markerRadius = pointMarkerRadii.get(chartPoint.key) ?? outerPointRadius;
          const position = toXY(chartPoint.longitude, markerRadius);
          const isActive = activePointKey === chartPoint.key;

          return (
            <g
              className="cursor-pointer outline-none"
              key={chartPoint.key}
              role={printMode ? undefined : "button"}
              tabIndex={printMode ? undefined : 0}
              onBlur={() => setHoveredPointKey(null)}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedPointKey(chartPoint.key);
              }}
              onFocus={() => setHoveredPointKey(chartPoint.key)}
              onMouseEnter={() => setHoveredPointKey(chartPoint.key)}
              onMouseLeave={() => setHoveredPointKey(null)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedPointKey(chartPoint.key);
                }
              }}
            >
              {!printMode ? <title>{formatPointTooltip(chartPoint, chart)}</title> : null}
              <text
                x={position.x}
                y={position.y}
                className={cn(
                  "stroke-background stroke-[3] text-[17px] font-bold transition-colors [dominant-baseline:middle] [paint-order:stroke] [text-anchor:middle]",
                  isActive ? "fill-astro-coral" : "fill-foreground"
                )}
              >
                {planetGlyphs[chartPoint.key] ?? chartPoint.label.slice(0, 2)}
              </text>
              {isRetrogradePoint(chartPoint) ? (
                <text
                  x={position.x + 10}
                  y={position.y - 10}
                  className="fill-astro-coral stroke-background stroke-[2] text-[9px] font-bold [dominant-baseline:middle] [paint-order:stroke] [text-anchor:middle]"
                >
                  R
                </text>
              ) : null}
            </g>
          );
        })}

        {!chart ? (
          <text
            x={center}
            y={center}
            className="fill-muted-foreground text-base font-semibold [dominant-baseline:middle] [text-anchor:middle]"
          >
            Очікує дані
          </text>
        ) : null}
      </svg>

      {chart && !printMode ? (
        <div className="mt-3 grid min-h-16 gap-3 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            {activePoint ? (
              <>
                <p className="truncate text-sm font-semibold">
                  <span className="mr-2 text-lg text-primary">{planetGlyphs[activePoint.key] ?? "•"}</span>
                  {pointLabelUk(activePoint.key, activePoint.label)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {signLabelsUk[activePoint.sign] ?? activePoint.sign} {formatZodiacDegree(activePoint.signDegree)}
                  {activePoint.house ? ` · ${activePoint.house} дім` : ""}
                  {` · ${formatMotion(activePoint)}`}
                  {highlightedHouses.size > 0 ? ` · управляє: ${[...highlightedHouses].join(", ")}` : ""}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {ascendant
                  ? `AC ${signLabelsUk[ascendant.sign] ?? ascendant.sign} ${formatZodiacDegree(ascendant.signDegree)}`
                  : "AC n/a"}
                {midheaven
                  ? ` · MC ${signLabelsUk[midheaven.sign] ?? midheaven.sign} ${formatZodiacDegree(midheaven.signDegree)}`
                  : " · MC n/a"}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {activePoint && observationContext ? <ObservationLink showBeta href={knowledgeSeedHref(pointKnowledgeSeed(activePoint, observationContext.birthTimeKnown), observationContext.sourceProfileId)} label={pointLabelUk(activePoint.key, activePoint.label)} /> : null}
            <Badge variant="outline" className="border-[var(--aspect-harmonious)]/50 text-[var(--aspect-harmonious)]">
              Гармонійні
            </Badge>
            <Badge variant="outline" className="border-[var(--aspect-tense)]/40 text-[var(--aspect-tense)]">
              Напружені
            </Badge>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AspectList({ aspects }: { aspects: Aspect[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">Аспекти</h3>
      {aspects.length > 0 ? (
        <div className="space-y-1">
          {aspects.slice(0, 8).map((aspect) => (
            <div
              className="flex min-h-9 items-center justify-between gap-3 border-b text-sm last:border-b-0"
              key={`${aspect.bodyA}-${aspect.bodyB}-${aspect.type}`}
            >
              <span>
                {planetGlyphs[aspect.bodyA] ?? aspect.bodyA} {aspectLabels[aspect.type] ?? aspect.type}{" "}
                {planetGlyphs[aspect.bodyB] ?? aspect.bodyB}
              </span>
              <strong className={getAspectTextClass(aspect.type)}>{aspect.orb.toFixed(2)}°</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Очікує розрахунок</p>
      )}
    </div>
  );
}

function getAspectStrokeClass(type: string): string {
  switch (type) {
    case "semisextile":
    case "trine":
    case "sextile":
      return "stroke-[var(--aspect-harmonious)]";
    case "square":
    case "opposition":
    case "quincunx":
      return "stroke-[var(--aspect-tense)]";
    default:
      return "stroke-primary";
  }
}

function getAspectTextClass(type: string): string {
  switch (type) {
    case "semisextile":
    case "trine":
    case "sextile":
      return "text-[var(--aspect-harmonious)]";
    case "square":
    case "opposition":
    case "quincunx":
      return "text-[var(--aspect-tense)]";
    default:
      return "text-primary";
  }
}

function getAspectMatrixCellClass(type: string): string {
  switch (type) {
    case "trine":
    case "sextile":
      return "bg-astro-coral/15 text-astro-coral";
    case "square":
    case "opposition":
      return "bg-[var(--aspect-tense)]/15 text-[var(--aspect-tense)]";
    default:
      return "bg-primary/10 text-primary";
  }
}

function formatAspectTitle(aspect: Aspect, pointsByKey: Map<string, ChartPoint>): string {
  const pointA = pointsByKey.get(aspect.bodyA);
  const pointB = pointsByKey.get(aspect.bodyB);
  const angularDistance =
    pointA && pointB ? angularDistanceDegrees(pointA.longitude, pointB.longitude) : aspect.exactAngle + aspect.orb;

  return `${pointLabelUk(aspect.bodyA, pointA?.label)} — ${aspectLabels[aspect.type] ?? aspect.type} — ${pointLabelUk(
    aspect.bodyB,
    pointB?.label
  )}\nГрадусна відстань: ${angularDistance.toFixed(2)}°\nТочний кут: ${aspect.exactAngle.toFixed(
    0
  )}°\nОрбіс: ${aspect.orb.toFixed(2)}°`;
}

function getDignityTextClass(type: string): string {
  switch (type) {
    case "domicile":
    case "exaltation":
    case "affinity":
      return "text-primary";
    case "detriment":
    case "fall":
    case "enmity":
      return "text-destructive";
    default:
      return "text-muted-foreground";
  }
}

function formatDispositorChain(dignity: EssentialDignity): string {
  const chain = dignity.chain.map((key) => planetGlyphs[key] ?? key).join(" → ");
  return dignity.cycle ? `${chain} ↺` : chain;
}

function getAngleStrokeClass(key: string): string {
  switch (key) {
    case "mc":
    case "ic":
      return "stroke-astro-coral";
    default:
      return "stroke-primary";
  }
}

function getAngleFillClass(key: string): string {
  switch (key) {
    case "mc":
    case "ic":
      return "fill-astro-coral";
    default:
      return "fill-primary";
  }
}
