# Asset Bible Viewer (Interactive Web App)

Local-first, dependency-free web app for browsing an Asset Bible:
**Scene → Pack → Asset mapping**, with search, filters, and tag chips.

## Run

Open `index.html` in a browser.

If your browser blocks `fetch()` from `file://`, run a local server:

- Python:
  - `python -m http.server 8000`
  - open `http://localhost:8000`

## Import your real Asset Bible

Click **Import JSON** and select a file that matches the schema in `assetBible.sample.json`.

Imported data is stored in your browser (localStorage). Use **Export JSON** to share.

## Data schema

Top-level:
- `meta`: object (optional)
- `scenes`: array of `{ id, name, beat, notes }`
- `assets`: array of `{ sceneId, name, pack, category, priority, tags[], notes }`
