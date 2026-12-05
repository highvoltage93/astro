"use client";

import { Archive, ChevronDown, FolderOpen, LockKeyhole, LogOut, MapPin, RefreshCw, Search, UnlockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { AccountMenuLinks } from "./account-menu-links";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SavedForecastsCard, SavedForecastsDrawer } from "@/components/forecast-archive";
import { ConsultationsCard } from "@/components/consultations";
import { getCurrentUser, listBirthProfiles, listCalculationProfiles, saveBirthProfile, searchPlaces } from "@/lib/api";
import { legacyCalculationRules, profileReference } from "@/lib/calculation-profiles";
import type { CalculationProfile } from "@/lib/calculation-profiles";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-storage";
import type { AuthUser, NatalPreviewPayload, PlaceSearchResult, SavedBirthProfile } from "@/lib/chart-types";
import { cn } from "@/lib/utils";
import { birthTimezoneOffsetHours, fixedTimezoneFromHours } from "@/lib/birth-timezone";
import { BirthDateInput, BirthTimeInput } from "@/components/birth-inputs";
import { CitySearchHelp } from "@/components/city-search-help";

type DashboardFormState = {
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
  lunarNodeType: "true" | "mean";
  zodiac: NatalPreviewPayload["zodiac"];
};

const initialDashboardForm: DashboardFormState = {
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
  lunarNodeType: "mean",
  zodiac: "tropical"
};

const houseSystems = [
  ["koch", "Koch"],
  ["placidus", "Placidus"],
  ["whole-sign", "Цілознакова"], ["equal", "Рівнодомна"], ["campanus", "Кампанус"],
  ["regiomontanus", "Регіомонтан"], ["porphyry", "Порфирій"]
] as const;

const formatSavedProfileCreatedAt = (createdAt: string): string =>
  new Intl.DateTimeFormat("uk-UA", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(createdAt));

export function AstroDashboard() {
  const router = useRouter();
  const [form, setForm] = useState<DashboardFormState>(initialDashboardForm);
  // Keep the location's IANA zone separate so unlocking restores automatic DST rules.
  const [lockedTimezoneHours, setLockedTimezoneHours] = useState<string | null>(null);
  const automaticTimezoneHours = birthTimezoneOffsetHours(form.birthDate, form.birthTime, form.birthTimeKnown, form.timezone);
  const fixedTimezone = lockedTimezoneHours === null ? null : fixedTimezoneFromHours(lockedTimezoneHours);
  const timezoneInvalid = lockedTimezoneHours === null ? automaticTimezoneHours === null : fixedTimezone === null;
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isForecastArchiveOpen, setIsForecastArchiveOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [savedProfiles, setSavedProfiles] = useState<SavedBirthProfile[]>([]);
  const [savedProfilesStatus, setSavedProfilesStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [savedProfilesError, setSavedProfilesError] = useState<string | null>(null);
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [placeSearchStatus, setPlaceSearchStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState<string | null>(null);
  const [placeSearchAttempt, setPlaceSearchAttempt] = useState(0);
  const placeRequest = useRef<AbortController | null>(null);
  const placeField = useRef<HTMLDivElement | null>(null);
  const [calculationStatus, setCalculationStatus] = useState<"idle" | "loading" | "error">("idle");
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [calculationProfiles, setCalculationProfiles] = useState<CalculationProfile[]>([]);
  const [calculationProfileId, setCalculationProfileId] = useState("legacy");
  const [profilesStatus, setProfilesStatus] = useState<"loading" | "ready" | "error">("loading");
  const [profilesError, setProfilesError] = useState<string | null>(null);
  const [profilesReload, setProfilesReload] = useState(0);
  const profileSettingsTouched = useRef(false);
  const profileSelection = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    placeRequest.current = controller;
    const query = placeQuery?.trim() ?? "";
    if (query.length < 2) {
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
      return () => controller.abort();
    }
    setPlaceSearchStatus("loading");
    setPlaceError(null);
    const timeout = window.setTimeout(() => {
      void searchPlaces(query, controller.signal).then((response) => {
        if (controller.signal.aborted) return;
        setPlaceResults(response.results);
        setPlaceSearchStatus("ready");
      }).catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPlaceResults([]);
        setPlaceError(error instanceof Error ? error.message : "Не вдалося знайти місто.");
        setPlaceSearchStatus("error");
      });
    }, 350);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [placeQuery, placeSearchAttempt]);

  const closePlaceSuggestions = (): void => {
    placeRequest.current?.abort();
    setPlaceQuery(null);
    setPlaceResults([]);
    setPlaceError(null);
    setPlaceSearchStatus("idle");
  };

  useEffect(() => {
    if (placeQuery === null) return;
    // Safari does not necessarily focus a suggestion button before firing blur.
    const dismissOutside = (event: Event) => {
      if (!(event.target instanceof Node) || !placeField.current || placeField.current.contains(event.target)) return;
      placeRequest.current?.abort();
      setPlaceQuery(null);
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("focusin", dismissOutside, true);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("focusin", dismissOutside, true);
    };
  }, [placeQuery]);

  useEffect(() => {
    if (!authToken || !authUser) return;
    let active = true;
    setProfilesStatus("loading"); setProfilesError(null);
    void listCalculationProfiles(authToken).then((response) => {
      if (!active) return;
      setCalculationProfiles(response.profiles);
      const initialSelection = profileSelection.current === null;
      const selectedId = profileSelection.current ?? response.defaultProfileId ?? "legacy";
      const profile = response.profiles.find((item) => item.id === selectedId);
      if (selectedId !== "legacy" && (!profile || profile.schemaVersion !== 1)) {
        throw new Error("Вибраний профіль недоступний або має непідтримувану версію. Вибери інший профіль.");
      }
      profileSelection.current = selectedId;
      setCalculationProfileId(profile?.id ?? "legacy");
      if (initialSelection && profile && !profileSettingsTouched.current) {
        setForm((current) => ({ ...current, houseSystem: profile.config.houseSystem, zodiac: profile.config.zodiac, lunarNodeType: profile.config.calculationRules.lunarNodeType ?? "true" }));
      }
      setProfilesStatus("ready");
    }).catch((requestError: unknown) => {
      if (!active) return;
      setProfilesStatus("error");
      setProfilesError(requestError instanceof Error ? requestError.message : "Не вдалося завантажити профілі розрахунку.");
    });
    return () => { active = false; };
  }, [authToken, authUser, profilesReload]);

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

  useEffect(() => {
    const storedToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

    if (!storedToken) {
      router.replace("/login");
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
        router.replace("/login");
      });
  }, [router]);

  const updateForm = <Field extends keyof DashboardFormState>(
    field: Field,
    value: DashboardFormState[Field]
  ): void => {
    if (field === "houseSystem" || field === "zodiac" || field === "lunarNodeType") profileSettingsTouched.current = true;
    setForm((current) => ({
      ...current,
      [field]: value
    }));

    if (field === "birthplaceName") {
      placeRequest.current?.abort();
      setPlaceQuery(String(value));
      setPlaceResults([]);
      setPlaceError(null);
      setPlaceSearchStatus("idle");
    }
  };

  const searchBirthplace = (): void => {
    if (form.birthplaceName.trim().length < 2) {
      setPlaceError("Введи щонайменше 2 символи для пошуку міста.");
      setPlaceSearchStatus("error");
      return;
    }

    placeRequest.current?.abort();
    setPlaceResults([]);
    setPlaceQuery(form.birthplaceName);
    setPlaceSearchAttempt((attempt) => attempt + 1);
  };

  const selectBirthplace = (place: PlaceSearchResult): void => {
    closePlaceSuggestions();
    setForm((current) => ({
      ...current,
      birthplaceName: place.displayName,
      countryCode: place.countryCode ?? "",
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      timezone: place.timezone ?? current.timezone
    }));
    setPlaceResults([]);
    setPlaceError(null);
    setPlaceSearchStatus("idle");
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (profilesStatus !== "ready") return;
    const profile = calculationProfiles.find((item) => item.id === calculationProfileId);
    if (calculationProfileId !== "legacy" && (!profile || profile.schemaVersion !== 1)) {
      setCalculationStatus("error"); setCalculationError("Вибери доступний профіль розрахунку."); return;
    }
    setCalculationStatus("loading");
    setCalculationError(null);

    try {
      if (timezoneInvalid) {
        throw new Error("Перевір часовий пояс: зсув від −12 до +14 годин із точністю до хвилини.");
      }
      const result = await saveBirthProfile(
        {
          displayName: form.displayName,
          birthplaceName: form.birthplaceName,
          countryCode: form.countryCode || undefined,
          birthDate: form.birthDate,
          birthTime: form.birthTimeKnown ? form.birthTime : form.birthTime || "12:00:00",
          birthTimeKnown: form.birthTimeKnown,
          timezone: fixedTimezone ?? form.timezone,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          houseSystem: form.houseSystem,
          zodiac: form.zodiac,
          calculationRules: { ...(profile?.config.calculationRules ?? legacyCalculationRules()), lunarNodeType: form.lunarNodeType },
          calculationProfile: profile && form.houseSystem === profile.config.houseSystem && form.zodiac === profile.config.zodiac && form.lunarNodeType === (profile.config.calculationRules.lunarNodeType ?? "true")
            ? profileReference(profile) : undefined,
          pointOrbs: profile?.config.pointOrbs,
          visiblePointKeys: profile?.config.visiblePointKeys
        },
        authToken
      );

      router.push(`/workspace?chartId=${encodeURIComponent(result.birthProfile.id)}`);
    } catch (requestError) {
      setCalculationStatus("error");
      setCalculationError(requestError instanceof Error ? requestError.message : "Не вдалося розрахувати карту");
    }
  };

  const openSavedProfile = (profile: SavedBirthProfile): void => {
    router.push(`/workspace?chartId=${encodeURIComponent(profile.id)}`);
  };

  const logout = (): void => {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setAuthToken(null);
    setAuthUser(null);
    router.replace("/login");
  };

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
      <div className="mx-auto max-w-[1480px] space-y-4 sm:space-y-5">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase text-primary">ZORIA ASTROPROCESSOR</p>
            <h1 className="text-2xl font-semibold tracking-normal sm:text-3xl">Дешборд</h1>
          </div>
          <DashboardAccountMenu
            isOpen={isUserMenuOpen}
            status={authStatus}
            user={authUser}
            onLogout={logout}
            onOpenChange={setIsUserMenuOpen}
            onOpenSavedForecasts={() => { setIsUserMenuOpen(false); setIsForecastArchiveOpen(true); }}
          />
        </header>

        {isForecastArchiveOpen && authToken ? <SavedForecastsDrawer token={authToken} onClose={() => setIsForecastArchiveOpen(false)} /> : null}

        <section className="space-y-4">
          <Card className="min-w-0">
            <CardHeader className="space-y-1">
              <CardDescription className="font-semibold uppercase text-primary">Новий розрахунок</CardDescription>
              <CardTitle>Швидкий розрахунок карти</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12" onSubmit={submit}>
                <div className="grid min-w-0 gap-2 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_auto] lg:col-span-12">
                  <DashboardField label="Профіль розрахунку">
                    <Select value={calculationProfileId} disabled={profilesStatus === "loading" || calculationStatus === "loading"} onValueChange={(id) => {
                      // Ignore an empty native-select synchronization event inside the form.
                      if (!id) return;
                      const profile = calculationProfiles.find((item) => item.id === id);
                      if (id !== "legacy" && !profile) {
                        setProfilesError("Профіль недоступний. Онови список профілів або вибери інший."); setProfilesStatus("error"); return;
                      }
                      if (profile && profile.schemaVersion !== 1) {
                        setProfilesError("Ця версія профілю не підтримується."); setProfilesStatus("error"); return;
                      }
                      setCalculationProfileId(id);
                      profileSelection.current = id;
                      setProfilesError(null); setProfilesStatus("ready");
                      setForm((current) => ({ ...current,
                        houseSystem: profile?.config.houseSystem ?? initialDashboardForm.houseSystem,
                        lunarNodeType: profile ? profile.config.calculationRules.lunarNodeType ?? "true" : "mean",
                        zodiac: profile?.config.zodiac ?? initialDashboardForm.zodiac
                      }));
                      profileSettingsTouched.current = true;
                    }}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="legacy">Базові налаштування ZORIA ASTROPROCESSOR</SelectItem>
                        {calculationProfiles.map((profile) => <SelectItem key={profile.id} value={profile.id}>{profile.name} · v{profile.revision}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </DashboardField>
                  <div className="flex items-end">
                    <Button type="button" size="icon" variant="secondary" disabled={profilesStatus === "loading" || calculationStatus === "loading"}
                      title="Оновити профілі" aria-label="Оновити профілі" onClick={() => setProfilesReload((value) => value + 1)}><RefreshCw className={profilesStatus === "loading" ? "animate-spin" : undefined} /></Button>
                  </div>
                </div>
                {profilesError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive sm:col-span-2 lg:col-span-12">
                  <span>{profilesError}</span>
                  <Button type="button" variant="secondary" onClick={() => {
                    profileSelection.current = "legacy";
                    setCalculationProfileId("legacy"); setProfilesError(null); setProfilesStatus("ready");
                  }}>Продовжити з базовими правилами</Button>
                </div> : null}
                <DashboardField className="sm:col-span-2 lg:col-span-3" label="Назва карти">
                  <Input value={form.displayName} onChange={(event) => updateForm("displayName", event.target.value)} />
                </DashboardField>
                <DashboardField className="sm:col-span-1 lg:col-span-2" label="Дата">
                  <BirthDateInput value={form.birthDate} onValueChange={(value) => updateForm("birthDate", value)} />
                </DashboardField>
                <DashboardField className="sm:col-span-1 lg:col-span-2" label="Час">
                  <BirthTimeInput
                    disabled={!form.birthTimeKnown}
                    value={form.birthTime}
                    onValueChange={(value) => updateForm("birthTime", value)}
                  />
                </DashboardField>
                <DashboardField className="sm:col-span-2 lg:col-span-3" label="Місце" cityHelp>
                  <div className="relative" ref={placeField}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        closePlaceSuggestions();
                        placeField.current?.querySelector("input")?.focus();
                      }
                    }}>
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <Input
                      aria-label="Місто народження"
                      autoComplete="off"
                      value={form.birthplaceName}
                      onChange={(event) => updateForm("birthplaceName", event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowDown" && placeResults.length) {
                          event.preventDefault();
                          placeField.current?.querySelector<HTMLButtonElement>("[data-place-suggestions] button")?.focus();
                        } else if (event.key === "Enter") {
                          event.preventDefault();
                          searchBirthplace();
                        }
                      }}
                    />
                    <Button
                      variant="secondary"
                      type="button"
                      disabled={placeSearchStatus === "loading"}
                      onClick={searchBirthplace}
                    >
                      <Search />
                      {placeSearchStatus === "loading" ? "Шукаю" : "Пошук"}
                    </Button>
                  </div>
                  {placeSearchStatus !== "idle" ? (
                    <div data-place-suggestions className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg"
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                        const options = Array.from(event.currentTarget.querySelectorAll("button"));
                        const index = options.indexOf(document.activeElement as HTMLButtonElement);
                        if (index < 0) return;
                        event.preventDefault();
                        const next = index + (event.key === "ArrowDown" ? 1 : -1);
                        if (next < 0) placeField.current?.querySelector("input")?.focus();
                        else options[Math.min(next, options.length - 1)]?.focus();
                      }}>
                      <DashboardPlaceSearchPanel error={placeError} results={placeResults} status={placeSearchStatus} onSelect={selectBirthplace} />
                    </div>
                  ) : null}
                  </div>
                </DashboardField>
                <label className="flex min-h-10 items-center gap-3 rounded-md border bg-muted/30 px-3 py-2 text-sm sm:col-span-2 lg:col-span-2 lg:self-end">
                  <Checkbox
                    checked={form.birthTimeKnown}
                    onCheckedChange={(checked) => updateForm("birthTimeKnown", checked === true)}
                  />
                  <span>Час відомий</span>
                </label>

                <DashboardField className="lg:col-span-2" label="Широта">
                  <Input value={form.latitude} onChange={(event) => updateForm("latitude", event.target.value)} />
                </DashboardField>
                <DashboardField className="lg:col-span-2" label="Довгота">
                  <Input value={form.longitude} onChange={(event) => updateForm("longitude", event.target.value)} />
                </DashboardField>
                <DashboardField className="sm:col-span-2 lg:col-span-3" label="Часовий пояс · години від UTC">
                  <div className="flex min-w-0 gap-2">
                    <Input
                      aria-label="Зсув від UTC у годинах"
                      aria-invalid={timezoneInvalid}
                      inputMode="decimal"
                      value={lockedTimezoneHours ?? (automaticTimezoneHours === null ? "" : String(automaticTimezoneHours))}
                      onChange={(event) => setLockedTimezoneHours(event.target.value)}
                    />
                    <Button
                      className="shrink-0"
                      size="icon"
                      variant={lockedTimezoneHours === null ? "secondary" : "default"}
                      type="button"
                      aria-pressed={lockedTimezoneHours !== null}
                      aria-label={lockedTimezoneHours === null ? "Зафіксувати часовий пояс" : "Автоматичний часовий пояс за місцем і датою"}
                      title={lockedTimezoneHours === null ? "Зафіксувати часовий пояс" : "Автоматичний часовий пояс за місцем і датою"}
                      disabled={lockedTimezoneHours === null && automaticTimezoneHours === null}
                      onClick={() => setLockedTimezoneHours(lockedTimezoneHours === null ? String(automaticTimezoneHours) : null)}
                    >
                      {lockedTimezoneHours === null ? <UnlockKeyhole /> : <LockKeyhole />}
                    </Button>
                  </div>
                </DashboardField>
                <DashboardField className="lg:col-span-2" label="Система домів">
                  <Select value={form.houseSystem} onValueChange={(value) => updateForm("houseSystem", value)}>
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
                </DashboardField>
                <DashboardField className="lg:col-span-2" label="Зодіак">
                  <Select
                    value={form.zodiac}
                    onValueChange={(value) => updateForm("zodiac", value as NatalPreviewPayload["zodiac"])}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tropical">Тропічний</SelectItem>
                      <SelectItem value="sidereal">Сидеричний</SelectItem>
                    </SelectContent>
                  </Select>
                </DashboardField>
                <DashboardField className="lg:col-span-2" label="Місячні вузли">
                  <Select value={form.lunarNodeType} onValueChange={(value: "true" | "mean") => updateForm("lunarNodeType", value)}>
                    <SelectTrigger aria-label="Тип місячних вузлів"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="true">Істинний вузол</SelectItem><SelectItem value="mean">Середній вузол</SelectItem></SelectContent>
                  </Select>
                </DashboardField>
                <div className="flex items-end sm:col-span-2 lg:col-span-3">
                  <Button className="w-full" disabled={calculationStatus === "loading" || profilesStatus !== "ready"} type="submit">
                    {calculationStatus === "loading" ? <RefreshCw className="animate-spin" /> : null}
                    {calculationStatus === "loading" ? "Розраховую" : "Розрахувати"}
                  </Button>
                </div>
                {calculationStatus === "error" ? (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2 lg:col-span-12">
                    {calculationError ?? "Не вдалося розрахувати карту"}
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <SavedProfilesDashboardCard
            error={savedProfilesError}
            profiles={savedProfiles}
            status={savedProfilesStatus}
            onOpen={openSavedProfile}
            onRefresh={refreshSavedProfiles}
          />
          {authToken ? <SavedForecastsCard token={authToken} /> : null}
          {authToken ? <ConsultationsCard token={authToken} /> : null}
        </section>
      </div>
    </main>
  );
}

function DashboardAccountMenu({
  isOpen,
  status,
  user,
  onLogout,
  onOpenChange,
  onOpenSavedForecasts
}: {
  isOpen: boolean;
  status: "idle" | "loading" | "ready" | "error";
  user: AuthUser;
  onLogout: () => void;
  onOpenChange: (isOpen: boolean) => void;
  onOpenSavedForecasts: () => void;
}) {
  return (
    <div className="relative min-w-0 lg:min-w-64">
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
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-full min-w-0 rounded-lg border bg-card p-1 text-card-foreground shadow-xl sm:min-w-64 lg:w-72"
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
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="menuitem" type="button" onClick={onOpenSavedForecasts}
          >
            <Archive className="h-4 w-4" />
            Збережені прогнози
          </button>
          <button
            className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            role="menuitem"
            type="button"
            onClick={onLogout}
          >
            <LogOut className="h-4 w-4" />
            Вийти
          </button>
        </div>
      ) : null}
    </div>
  );
}

function DashboardField({
  children,
  className,
  label,
  cityHelp = false
}: {
  children: ReactNode;
  className?: string;
  label: string;
  cityHelp?: boolean;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {cityHelp ? <div className="flex items-center gap-1"><Label>{label}</Label><CitySearchHelp /></div> : <Label>{label}</Label>}
      {children}
    </div>
  );
}

function DashboardPlaceSearchPanel({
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
  if (status === "loading") {
    return <p role="status" className="px-3 py-2 text-sm text-muted-foreground">Шукаю міста...</p>;
  }
  if (status === "idle") {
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
    <div className="grid gap-1">
      {results.map((place) => (
        <button
          className="grid gap-1 rounded-md px-3 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          key={`${place.provider}-${place.providerId}`}
          type="button"
          onMouseDown={(event) => event.preventDefault()}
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

function SavedProfilesDashboardCard({
  error,
  profiles,
  status,
  onOpen,
  onRefresh
}: {
  error: string | null;
  profiles: SavedBirthProfile[];
  status: "idle" | "loading" | "ready" | "error";
  onOpen: (profile: SavedBirthProfile) => void;
  onRefresh: () => Promise<void>;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardDescription className="font-semibold uppercase text-primary">Saved charts</CardDescription>
          <CardTitle>Збережені карти</CardTitle>
        </div>
        <Button size="icon" variant="secondary" type="button" aria-label="Оновити список" onClick={() => void onRefresh()}>
          <RefreshCw className={cn(status === "loading" && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {status === "loading" ? (
          <p className="text-sm text-muted-foreground">Завантажую збережені карти...</p>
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
          <div className="grid gap-2 md:hidden">
            {profiles.map((profile) => (
              <button
                className="grid min-w-0 gap-3 rounded-lg border bg-background p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                key={profile.id}
                type="button"
                onClick={() => onOpen(profile)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                  <span className="truncate text-sm font-semibold">{profile.displayName}</span>
                </span>
                <span className="grid gap-1 text-xs text-muted-foreground">
                  <span>{profile.birthDate} · {profile.birthTimeKnown ? profile.birthTime : "час невідомий"}</span>
                  <span className="truncate">{profile.birthplaceName}</span>
                  <span>Створено: {formatSavedProfileCreatedAt(profile.createdAt)}</span>
                </span>
                <span className="inline-flex min-h-9 items-center justify-center rounded-md bg-secondary px-3 text-sm font-medium text-secondary-foreground">
                  Відкрити карту
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {profiles.length > 0 ? (
          <div className="hidden overflow-auto rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Карта</TableHead>
                  <TableHead>Дата народження</TableHead>
                  <TableHead>Місце</TableHead>
                  <TableHead>Створено</TableHead>
                  <TableHead className="w-28 text-right">Дія</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((profile) => (
                  <TableRow key={profile.id}>
                    <TableCell className="min-w-56 font-medium">
                      <span className="flex min-w-0 items-center gap-2">
                        <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                        <span className="truncate">{profile.displayName}</span>
                      </span>
                    </TableCell>
                    <TableCell className="min-w-40 text-muted-foreground">
                      {profile.birthDate} · {profile.birthTimeKnown ? profile.birthTime : "час невідомий"}
                    </TableCell>
                    <TableCell className="min-w-64 text-muted-foreground">{profile.birthplaceName}</TableCell>
                    <TableCell className="min-w-44 text-muted-foreground">
                      {formatSavedProfileCreatedAt(profile.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="secondary" type="button" onClick={() => onOpen(profile)}>
                        Відкрити
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
