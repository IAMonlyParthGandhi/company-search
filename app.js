// Draws the page. The search itself is in search.js.
import { readCompanies, createSearch, MAX_LENGTH } from "./search.js";

const BATCH_SIZE = 20; // how many companies to show at first, and per "Show more"

const find = (id) => document.getElementById(id);
const input = find("search");
const stateFilter = find("state");
const statusFilter = find("status");
const resultsBox = find("results");

let companies = [];
let csvHeader = "";
let search;
let results = []; // [{ company, group }] after the search and the filters
let shown = BATCH_SIZE;

// ---------- Small helpers ----------

// Make an element with a class and some text.
// textContent (not innerHTML) means typed or CSV text can never run as code.
function make(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function makeButton(text, onClick) {
  const button = make("button", "", text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

// "23-10-1997" -> "23 Oct 1997"
function formatDate(ddmmyyyy) {
  const [day, month, year] = ddmmyyyy.split("-").map(Number);
  const options = { day: "numeric", month: "short", year: "numeric" };
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", options);
}

// 42900000 -> "₹4,29,00,000"
const formatRupees = (amount) => "₹" + Number(amount).toLocaleString("en-IN");

const countOf = (number, one, many) => (number === 1 ? `1 ${one}` : `${number} ${many}`);

// ---------- Search and filter ----------

function update() {
  const typed = input.value.trim();
  const matches = typed ? search(typed) : companies.map((company) => ({ company, group: "" }));

  const inState = ({ company }) => !stateFilter.value || company.state === stateFilter.value;
  const inStatus = ({ company }) => !statusFilter.value || company.status === statusFilter.value;
  results = matches.filter(inState).filter(inStatus);
  shown = BATCH_SIZE;

  // Each count says how many you would get by picking that option.
  fillFilter(stateFilter, "All states", "state", matches.filter(inStatus));
  fillFilter(statusFilter, "All statuses", "status", matches.filter(inState));

  find("clear-filters").hidden = !stateFilter.value && !statusFilter.value;
  find("long-note").hidden = typed.length <= MAX_LENGTH;
  saveToLink(typed);
  draw(typed, matches.length);
}

function fillFilter(select, allLabel, column, matches) {
  const chosen = select.value;
  const values = [...new Set(companies.map((company) => company[column]))].sort();
  const options = values.map((value) => {
    const count = matches.filter(({ company }) => company[column] === value).length;
    return new Option(`${value} (${count})`, value);
  });
  select.replaceChildren(new Option(allLabel, ""), ...options);
  select.value = chosen;
}

function clearFilters() {
  stateFilter.value = "";
  statusFilter.value = "";
  update();
}

function searchFor(text) {
  input.value = text;
  clearFilters();
}

// Keeps the search in the page address, so a link can be shared.
function saveToLink(typed) {
  const params = new URLSearchParams();
  if (typed) params.set("q", typed.slice(0, MAX_LENGTH));
  if (stateFilter.value) params.set("state", stateFilter.value);
  if (statusFilter.value) params.set("status", statusFilter.value);
  history.replaceState(null, "", params.size ? "?" + params : location.pathname);
}

function readFromLink() {
  const params = new URLSearchParams(location.search);
  input.value = params.get("q") || "";
  stateFilter.value = params.get("state") || "";
  statusFilter.value = params.get("status") || "";
}

// ---------- Drawing ----------

function draw(typed, matchCount) {
  const visible = Math.min(shown, results.length);
  resultsBox.replaceChildren();

  let lastGroup = "";
  for (const { company, group } of results.slice(0, visible)) {
    if (group !== lastGroup) resultsBox.append(make("h2", "", group));
    lastGroup = group;
    resultsBox.append(drawCompany(company));
  }
  if (results.length === 0) resultsBox.append(drawEmpty(typed, matchCount));

  const total = countOf(results.length, "company", "companies");
  find("summary").textContent = visible < results.length ? `Showing ${visible} of ${total}` : total;
  find("show-more").hidden = visible === results.length;
  find("download-results").disabled = results.length === 0;
}

function drawCompany(company) {
  const card = make("article", "company");

  const top = make("div", "company-top");
  const statusClass = company.status.toLowerCase().replaceAll(" ", "-");
  top.append(make("h3", "", company.name), make("span", "status " + statusClass, company.status));
  card.append(top);

  if (company.old_name) card.append(make("p", "formerly", "Formerly: " + company.old_name));

  // Other companies have this exact name, so say what is different about this one.
  if (company.sameNameCount > 1) {
    const note = make("p", "same-name");
    note.append(make("strong", "", `${company.state}, since ${formatDate(company.incorporated)}`));
    note.append(make("span", "", `1 of ${company.sameNameCount} companies with this name`));
    card.append(note);
  }

  const facts = make("dl", "facts");
  const addFact = (label, value) => {
    const fact = make("div", "");
    fact.append(make("dt", "", label), make("dd", "", value));
    facts.append(fact);
  };
  addFact("State", company.state);
  addFact("Incorporated", formatDate(company.incorporated));
  addFact("Paid-up capital", formatRupees(company.paid_up_capital_inr));
  addFact("Company number", company.company_number);
  card.append(facts);
  return card;
}

// Two different reasons for an empty list, each with its own way out.
function drawEmpty(typed, matchCount) {
  const box = make("div", "empty");
  if (matchCount > 0) {
    box.append(
      make("h2", "", "Your filters hide every match"),
      make("p", "", `${countOf(matchCount, "company matches", "companies match")} without the state and status filters.`),
      makeButton("Clear filters", clearFilters)
    );
  } else {
    const shortText = typed.length > 40 ? typed.slice(0, 40) + "…" : typed;
    const tips = make("ul", "");
    tips.append(
      make("li", "", "Type just the first word of the name."),
      make("li", "", "Try the name the company had before."),
      make("li", "", "Use part of the company number, such as its last 6 digits.")
    );
    box.append(
      make("h2", "", `No company matches “${shortText}”`),
      tips,
      makeButton("Show all companies", () => searchFor(""))
    );
  }
  return box;
}

// ---------- Download ----------

function downloadResults() {
  const lines = [csvHeader, ...results.map(({ company }) => company.csvLine)];
  const file = new Blob([lines.join("\n") + "\n"], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "company-results.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ---------- Start ----------

function connectControls() {
  input.addEventListener("input", update);
  stateFilter.addEventListener("change", update);
  statusFilter.addEventListener("change", update);
  find("clear-filters").addEventListener("click", clearFilters);
  find("download-results").addEventListener("click", downloadResults);
  find("show-more").addEventListener("click", () => {
    shown += BATCH_SIZE;
    draw(input.value.trim(), results.length);
  });
  // Results update as you type, so Enter only closes the phone keyboard.
  find("form").addEventListener("submit", (event) => {
    event.preventDefault();
    input.blur();
  });
  for (const button of document.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => searchFor(button.dataset.example));
  }
}

try {
  const response = await fetch("companies.csv");
  if (!response.ok) throw new Error("companies.csv: " + response.status);
  const csvText = await response.text();
  csvHeader = csvText.split(/\r?\n/)[0];
  companies = readCompanies(csvText);
  search = createSearch(companies);
  // Fill the filters once first, so a shared link can choose from them.
  fillFilter(stateFilter, "All states", "state", []);
  fillFilter(statusFilter, "All statuses", "status", []);
  readFromLink();
  connectControls();
  update();
} catch (error) {
  console.error(error);
  find("summary").textContent = "The company list did not load. Please refresh the page.";
}
