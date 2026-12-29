# Company search

Search 600 made-up Indian companies by name, old name or company number, even with a spelling mistake. Filter by state and status, and download the list as CSV.

Plain HTML, CSS and JavaScript. There is nothing to install or build.

## Files

- `index.html`: the page
- `style.css`: the design, with all colours at the top
- `app.js`: draws the page, filters and downloads
- `search.js`: the search
- `companies.csv`: the data
- `lib/`: Fuse.js 7.5.0 and the Inter font, with their licences
- `tests/try-searches.mjs`: prints the top results for a list of searches
- `_config.yml`: tells GitHub Pages which files to leave off the site

## How the search works

1. Text is tidied first: lowercase, Pvt becomes Private, Ltd becomes Limited, brackets and extra spaces are ignored.
2. If it looks like a company number, a full or partial match is used. A close match is tried only if that finds nothing.
3. For names, the order is exact match, current name, old name, then close spellings.
4. The first three are plain comparisons. Fuse.js finds the close spellings.
5. If nothing has all the words, companies matching any of them appear as "Close matches".

## Run it on your computer

Browsers block `companies.csv` when `index.html` is opened by double-clicking. Start a small server in this folder instead, then open http://localhost:8000

    python3 -m http.server 8000

## Put it on GitHub Pages

Settings, Pages, Deploy from a branch, `main`, `/ (root)`. All paths are relative, so it works at `/company-search/`.
