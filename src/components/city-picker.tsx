import { ChevronDown, Globe, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cities, type City } from "@/lib/panchang";
import { useHydrated, useVault } from "@/lib/store";

type GeoSearchResult = {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
};

export function useSelectedCity(): {
  city: City;
  allCities: City[];
} {
  const cityId = useVault((s) => s.city);
  const customCities = useVault((s) => s.customCities);
  const hydrated = useHydrated();
  const allCities = useMemo<City[]>(
    () => (hydrated ? [...customCities, ...cities] : cities),
    [hydrated, customCities],
  );
  const city =
    allCities.find((c) => c.id === (hydrated ? cityId : "jaipur")) ?? cities[0];
  return { city, allCities };
}

export function CityPickerCard({
  compact = false,
  headerSlot,
}: {
  compact?: boolean;
  headerSlot?: React.ReactNode;
}) {
  const setCity = useVault((s) => s.setCity);
  const customCities = useVault((s) => s.customCities);
  const addCustomCity = useVault((s) => s.addCustomCity);
  const removeCustomCity = useVault((s) => s.removeCustomCity);
  const { city, allCities } = useSelectedCity();
  const states = useMemo(
    () => Array.from(new Set(allCities.map((c) => c.state))),
    [allCities],
  );

  const [open, setOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [selectedState, setSelectedState] = useState("सभी");
  const [geoResults, setGeoResults] = useState<GeoSearchResult[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualState, setManualState] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [manualErr, setManualErr] = useState("");

  const normalizedQuery = cityQuery.trim().toLowerCase();
  const visibleCities = useMemo(() => {
    const byState =
      selectedState === "सभी"
        ? allCities
        : allCities.filter((c) => c.state === selectedState);
    if (!normalizedQuery) return byState;
    return byState.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.state.toLowerCase().includes(normalizedQuery) ||
        c.id.toLowerCase().includes(normalizedQuery),
    );
  }, [allCities, selectedState, normalizedQuery]);

  const handleSearchOnlineCity = async (rawQuery?: string) => {
    const q = (rawQuery ?? cityQuery).trim();
    if (q.length < 2) {
      setGeoResults([]);
      setGeoError("कम से कम 2 अक्षर लिखें।");
      return;
    }
    setGeoLoading(true);
    setGeoError("");
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q,
      )}&count=6&language=hi&format=json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("lookup-failed");
      const data = (await res.json()) as { results?: GeoSearchResult[] };
      const list = Array.isArray(data.results) ? data.results : [];
      setGeoResults(list);
      if (list.length === 0) {
        setGeoError("इस नाम का शहर ऑनलाइन नहीं मिला — नीचे निर्देशांक से सीधे जोड़ सकते हैं।");
      }
    } catch {
      setGeoError("ऑनलाइन खोज के लिए इंटरनेट जांचें (या नीचे कस्टम निर्देशांक से जोड़ें)।");
    } finally {
      setGeoLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const q = cityQuery.trim();
    if (q.length < 2) {
      setGeoResults([]);
      setGeoError("");
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSearchOnlineCity(q);
    }, 450);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityQuery, open]);

  const handleAddManualCity = (e: React.FormEvent) => {
    e.preventDefault();
    setManualErr("");
    const name = manualName.trim();
    const lat = Number(manualLat.trim());
    const lon = Number(manualLon.trim());
    if (!name) {
      setManualErr("शहर या गाँव का नाम लिखें।");
      return;
    }
    if (!Number.isFinite(lat) || lat < -85 || lat > 85) {
      setManualErr("सही अक्षांश (Latitude: -85 से 85, जैसे 26.91) लिखें।");
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setManualErr("सही देशांतर (Longitude: -180 से 180, जैसे 75.78) लिखें।");
      return;
    }
    addCustomCity({
      name,
      state: manualState.trim() || "भारत",
      lat,
      lon,
      timeZone: "Asia/Kolkata",
    });
    setManualName("");
    setManualState("");
    setManualLat("");
    setManualLon("");
    setManualOpen(false);
    setCityQuery("");
    setGeoResults([]);
    setOpen(false);
  };

  return (
    <div
      className={
        compact
          ? "overflow-hidden rounded-xl bg-surface-2/70 ring-1 ring-line/70"
          : "card-elevated overflow-hidden"
      }
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2/50"
      >
        <span className="inline-flex min-w-0 items-center gap-2 text-xs font-medium text-fg">
          <MapPin className="size-3.5 shrink-0 text-accent" />
          <span className="truncate">
            स्थान: <strong className="text-accent">{city.name}</strong> ({city.state})
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-muted ring-1 ring-line/70">
          <span>{open ? "बंद करें" : "शहर बदलें / खोजें"}</span>
          <ChevronDown
            className={`size-3.5 transition-transform duration-200 ${
              open ? "rotate-180 text-accent" : ""
            }`}
          />
        </span>
      </button>

      {headerSlot}

      {open ? (
        <div className="space-y-3 border-t border-line/60 px-3.5 py-3">
          {/* Search & Add Any City */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="कोई भी शहर खोजें (उदा. मुकाम, सूरत, Nokha)…"
                  className="w-full rounded-xl bg-surface py-2 pr-3 pl-8 text-xs text-fg ring-1 ring-line outline-none focus:ring-accent sm:text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleSearchOnlineCity()}
                disabled={geoLoading || cityQuery.trim().length < 2}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-fg shadow-xs disabled:opacity-45"
              >
                <Globe className="size-3.5" />
                <span>{geoLoading ? "खोज…" : "जोड़ें"}</span>
              </button>
            </div>

            {geoResults.length > 0 ? (
              <div className="space-y-1 rounded-xl border border-gold/30 bg-surface p-2">
                <p className="px-1 text-[10px] font-semibold text-gold">
                  ऑनलाइन शहर परिणाम (जोड़ने हेतु टैप करें):
                </p>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {geoResults.map((g) => {
                    const region = [g.admin1, g.country].filter(Boolean).join(", ");
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          addCustomCity({
                            name: g.name,
                            state: g.admin1 || g.country || "कस्टम शहर",
                            lat: g.latitude,
                            lon: g.longitude,
                            timeZone: g.timezone || "Asia/Kolkata",
                          });
                          setCityQuery("");
                          setGeoResults([]);
                          setOpen(false);
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg bg-surface-2/80 px-2.5 py-1.5 text-left text-xs ring-1 ring-line transition-colors hover:border-accent hover:bg-accent/10"
                      >
                        <span className="min-w-0 truncate">
                          <strong className="text-fg">{g.name}</strong>
                          {region ? (
                            <span className="ml-1 text-[10px] text-muted">· {region}</span>
                          ) : null}
                        </span>
                        <Plus className="size-3.5 shrink-0 text-accent" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : geoError ? (
              <p className="text-[11px] text-muted">{geoError}</p>
            ) : null}
          </div>

          {/* Saved Custom Cities */}
          {customCities.length > 0 ? (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold text-gold">आपके जोड़े गए शहर:</p>
              <div className="flex flex-wrap gap-1.5">
                {customCities.map((c) => {
                  const on = c.id === city.id;
                  return (
                    <span
                      key={c.id}
                      className={`inline-flex items-center gap-1 rounded-full py-1 pr-1.5 pl-3 text-xs font-medium ring-1 ${
                        on
                          ? "bg-accent text-accent-fg ring-accent"
                          : "bg-surface text-fg ring-gold/35"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCity(c.id);
                          setOpen(false);
                        }}
                      >
                        ★ {c.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`${c.name} हटाएँ`}
                        onClick={() => removeCustomCity(c.id)}
                        className="grid size-5 place-items-center rounded-full hover:bg-black/15"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* State Filters & City Pills */}
          <div className="flex flex-wrap gap-1">
            {["सभी", ...states].map((st) => {
              const active = selectedState === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedState(st)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active ? "bg-accent text-accent-fg" : "bg-surface text-muted hover:text-fg"
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
            {visibleCities.map((c) => {
              const on = c.id === city.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCity(c.id);
                    setOpen(false);
                  }}
                  className={`min-h-8 rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95 ${
                    on
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "bg-surface text-fg ring-1 ring-line/60 hover:bg-line"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
            {visibleCities.length === 0 ? (
              <p className="text-[11px] text-muted">
                सूची में यह शहर नहीं है — ऊपर &quot;जोड़ें&quot; से ऑनलाइन जोड़ें।
              </p>
            ) : null}
          </div>

          {/* Offline Lat/Lon Custom City Fallback */}
          <div className="border-t border-line/50 pt-2">
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              <Plus className="size-3" />
              <span>{manualOpen ? "कस्टम निर्देशांक छुपाएँ" : "अक्षांश / देशांतर से नया शहर जोड़ें"}</span>
            </button>
            {manualOpen ? (
              <form
                onSubmit={handleAddManualCity}
                className="mt-2 space-y-2 rounded-xl bg-surface p-2.5 ring-1 ring-line/70"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="शहर / गाँव का नाम *"
                    required
                    className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                  />
                  <input
                    value={manualState}
                    onChange={(e) => setManualState(e.target.value)}
                    placeholder="राज्य (जैसे राजस्थान)"
                    className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    placeholder="अक्षांश (Lat, जैसे 26.91) *"
                    required
                    className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    value={manualLon}
                    onChange={(e) => setManualLon(e.target.value)}
                    placeholder="देशांतर (Lon, जैसे 75.78) *"
                    required
                    className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                  />
                </div>
                {manualErr ? <p className="text-[11px] text-bad">{manualErr}</p> : null}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-full bg-accent px-3.5 py-1 text-xs font-semibold text-accent-fg"
                  >
                    सहेजें व चुनें
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
