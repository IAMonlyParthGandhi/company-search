// All of the search logic lives here. app.js only draws what this file returns.
import Fuse from "./lib/fuse.min.js";

// Fuse.js is only used for misspelt text. Everything else is a plain comparison.
const NAME_SETTINGS = {
  keys: ["cleanName", "cleanOldName"],
  ignoreLocation: true, // a match can be anywhere in the name
  threshold: 0.35, // 0 = letters must match perfectly, 1 = anything matches
  useTokenSearch: true, // compare word by word, so word order does not matter
};
const NUMBER_SETTINGS = {
  keys: ["company_number"],
  ignoreLocation: true,
  threshold: 0.2, // stricter, because all the numbers look alike
};

// The longest name is 45 letters. Very long text makes Fuse slow, so stop at 100.
export const MAX_LENGTH = 100;

// "Manthan  Logistics (India) Pvt. Ltd." -> "manthan logistics india private limited"
export function clean(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\bpvt\b/g, "private")
    .replace(/\bltd\b/g, "limited");
}

// Turns the CSV text into a list of companies, A to Z.
export function readCompanies(csvText) {
  const [header, ...lines] = csvText.trim().split(/\r?\n/);
  const columns = header.split(",");

  const companies = lines.map((line) => {
    const values = line.split(",");
    // Our file has no commas inside values. Fail loudly if that ever changes.
    if (values.length !== columns.length) throw new Error("Unexpected comma in: " + line);
    const company = Object.fromEntries(columns.map((column, i) => [column, values[i]]));
    company.csvLine = line; // kept for "Download results"
    company.cleanName = clean(company.name);
    company.cleanOldName = clean(company.old_name);
    return company;
  });

  for (const company of companies) {
    company.sameNameCount = companies.filter((other) => other.cleanName === company.cleanName).length;
  }

  // Same name? Then by state, then oldest first, so look-alikes sit side by side.
  const year = (company) => company.incorporated.slice(-4);
  return companies.sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.state.localeCompare(b.state) ||
      year(a).localeCompare(year(b))
  );
}

export function createSearch(companies) {
  const everyWord = new Fuse(companies, { ...NAME_SETTINGS, tokenMatch: "all" });
  const anyWord = new Fuse(companies, NAME_SETTINGS);
  const numbers = new Fuse(companies, NUMBER_SETTINGS);

  // Give each company in a list the heading it appears under.
  const label = (group, list) => list.map((company) => ({ company, group }));
  const items = (fuseResults) => fuseResults.map((result) => result.item);

  function searchNumbers(number) {
    const found = companies.filter((company) => company.company_number.includes(number));
    if (found.length > 0) {
      return label(found[0].company_number === number ? "Exact match" : "Company number", found);
    }
    return label("Close company numbers", items(numbers.search(number)));
  }

  function searchNames(query) {
    const words = query.split(" ");
    // Every typed word starts some word in the name: "logi manth" finds Manthan Logistics.
    const hasAllWords = (name) =>
      words.every((word) => name.split(" ").some((part) => part.startsWith(word)));

    // Each step only looks at companies that the steps before it did not find.
    let left = companies;
    const take = (test) => {
      const found = left.filter(test);
      left = left.filter((company) => !found.includes(company));
      return found;
    };

    const results = [
      ...label("Exact match", take((company) => company.cleanName === query)),
      ...label("Exact match", take((company) => company.cleanOldName === query)),
      ...label("Current name", take((company) => hasAllWords(company.cleanName))),
      ...label("Old name", take((company) => hasAllWords(company.cleanOldName))),
      ...label("Close spellings", items(everyWord.search(query)).filter((c) => left.includes(c))),
    ];
    if (results.length > 0) return results;

    // Nothing has all the words, so accept companies that match any of them.
    return label("Close matches", items(anyWord.search(query)));
  }

  // Returns [{ company, group }], best first.
  return function search(typed) {
    const query = clean(typed.slice(0, MAX_LENGTH));
    if (!query) return [];
    // Company numbers have digits and never more than 3 letters in a row. Names have no digits.
    const isNumber = /\d/.test(query) && !/[a-z]{4}/.test(query);
    return isNumber ? searchNumbers(query.toUpperCase().replaceAll(" ", "")) : searchNames(query);
  };
}
