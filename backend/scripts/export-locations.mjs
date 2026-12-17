// Regenerates backend/data/locations.json from the country-state-city package.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(resolve(process.cwd(), "package.json"));
const { Country, State, City } = require("country-state-city");

const countries = Country.getAllCountries().map((c) => [c.name, c.isoCode]);
const states = State.getAllStates().map((s) => [s.name, s.isoCode, s.countryCode]);
const cities = City.getAllCities().map((c) => [c.name, c.stateCode, c.countryCode]);

const outPath = resolve(dirname(fileURLToPath(import.meta.url)), "../data/locations.json");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify({ countries, states, cities }));
console.log(
  `Wrote ${outPath}: ${countries.length} countries, ${states.length} states, ${cities.length} cities`
);
