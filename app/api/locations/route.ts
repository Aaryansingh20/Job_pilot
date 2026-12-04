import type { NextRequest } from "next/server";
import { City, Country, State } from "country-state-city";

export interface LocationSuggestion {
  label: string;
  type: "city" | "state" | "country";
  countryCode: string;
}

interface LocationIndex {
  countries: { name: string; lower: string; isoCode: string }[];
  states: {
    name: string;
    lower: string;
    isoCode: string;
    countryCode: string;
    countryName: string;
    label: string;
  }[];
  cities: {
    name: string;
    lower: string;
    stateCode: string;
    countryCode: string;
    label: string;
    labelLower: string;
  }[];
}

let cachedIndex: LocationIndex | null = null;

function getLocationIndex(): LocationIndex {
  if (cachedIndex) return cachedIndex;

  const allCountries = Country.getAllCountries();
  const countryNameByCode = new Map<string, string>();
  const countries = allCountries.map((c) => {
    countryNameByCode.set(c.isoCode, c.name);
    return {
      name: c.name,
      lower: c.name.toLowerCase(),
      isoCode: c.isoCode,
    };
  });

  const allStates = State.getAllStates();
  const stateNameByKey = new Map<string, string>();
  const states = allStates.map((s) => {
    const countryName = countryNameByCode.get(s.countryCode) ?? s.countryCode;
    stateNameByKey.set(`${s.countryCode}:${s.isoCode}`, s.name);
    return {
      name: s.name,
      lower: s.name.toLowerCase(),
      isoCode: s.isoCode,
      countryCode: s.countryCode,
      countryName,
      label: `${s.name}, ${countryName}`,
    };
  });

  const allCities = City.getAllCities();
  const cities = allCities.map((city) => {
    const stateName =
      stateNameByKey.get(`${city.countryCode}:${city.stateCode}`) ?? "";
    const countryName =
      countryNameByCode.get(city.countryCode) ?? city.countryCode;
    const parts = [city.name, stateName, countryName].filter(Boolean);
    const label = parts.join(", ");
    return {
      name: city.name,
      lower: city.name.toLowerCase(),
      stateCode: city.stateCode,
      countryCode: city.countryCode,
      label,
      labelLower: label.toLowerCase(),
    };
  });

  cachedIndex = { countries, states, cities };
  return cachedIndex;
}

export async function GET(request: NextRequest) {
  try {
    const rawQ = (request.nextUrl.searchParams.get("q") ?? "").trim();
    if (!rawQ) {
      return Response.json(
        { locations: [] satisfies LocationSuggestion[] },
        { status: 200 }
      );
    }

    const index = getLocationIndex();
    const parts = rawQ
      .toLowerCase()
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    const primary = parts[0] ?? rawQ.toLowerCase();
    const secondary = parts[1] ?? "";

    const prefixMatches: LocationSuggestion[] = [];
    const containsMatches: LocationSuggestion[] = [];
    const seen = new Set<string>();

    const pushResult = (
      target: LocationSuggestion[],
      item: LocationSuggestion
    ) => {
      const key = item.label.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      target.push(item);
    };

    // 1. Countries
    for (const c of index.countries) {
      if (prefixMatches.length >= 12) break;
      if (c.lower.startsWith(primary)) {
        pushResult(prefixMatches, {
          label: c.name,
          type: "country",
          countryCode: c.isoCode,
        });
      } else if (c.lower.includes(primary) && containsMatches.length < 12) {
        pushResult(containsMatches, {
          label: c.name,
          type: "country",
          countryCode: c.isoCode,
        });
      }
    }

    // 2. States
    for (const s of index.states) {
      if (prefixMatches.length >= 12) break;
      if (secondary && !s.countryName.toLowerCase().includes(secondary)) {
        continue;
      }
      if (s.lower.startsWith(primary)) {
        pushResult(prefixMatches, {
          label: s.label,
          type: "state",
          countryCode: s.countryCode,
        });
      } else if (s.lower.includes(primary) && containsMatches.length < 12) {
        pushResult(containsMatches, {
          label: s.label,
          type: "state",
          countryCode: s.countryCode,
        });
      }
    }

    // 3. Cities
    for (const city of index.cities) {
      if (prefixMatches.length >= 12) break;
      if (secondary && !city.labelLower.includes(secondary)) {
        continue;
      }
      if (city.lower.startsWith(primary)) {
        pushResult(prefixMatches, {
          label: city.label,
          type: "city",
          countryCode: city.countryCode,
        });
      } else if (
        city.lower.includes(primary) &&
        containsMatches.length < 12
      ) {
        pushResult(containsMatches, {
          label: city.label,
          type: "city",
          countryCode: city.countryCode,
        });
      }
    }

    const locations = [...prefixMatches, ...containsMatches].slice(0, 12);

    return Response.json(
      { locations },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=3600",
        },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to search locations";
    return Response.json({ error: message, locations: [] }, { status: 500 });
  }
}
