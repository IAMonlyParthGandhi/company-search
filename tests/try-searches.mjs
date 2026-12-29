// Prints the top results for each search below.  Run: node tests/try-searches.mjs
import { readFileSync } from "node:fs";
import { readCompanies, createSearch } from "../search.js";

const SEARCHES = [
  "blupeak textils",
  "logistics manthan",
  "Manthan Logistics Pvt Ltd",
  "Harbourly Electricals",
  "100685",
  "zzzz",
];

const csv = readFileSync(new URL("../companies.csv", import.meta.url), "utf8");
const search = createSearch(readCompanies(csv));

for (const typed of process.argv.length > 2 ? process.argv.slice(2) : SEARCHES) {
  const results = search(typed);
  console.log(`\n"${typed}": ${results.length} found`);
  for (const { company, group } of results.slice(0, 8)) {
    const formerly = company.old_name ? ` (formerly ${company.old_name})` : "";
    console.log(`  [${group}] ${company.name}${formerly} | ${company.state} | ${company.incorporated} | ${company.status} | ${company.company_number}`);
  }
}
