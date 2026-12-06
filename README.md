<img src="icons/logo.svg" alt="SZS's World logo" width="80" height="80">

# SZS’s World

An interactive travel map of the countries I have visited, lived, studied, worked or volunteered in, with a **map maker** anyone can use to make their own, including straight from a list or a meeting chat.

**Live site:** add your GitHub Pages address here.

## Features
### The map
- Hover or tap a country to see what I did there; pins mark the cities where I lived, worked, studied or volunteered.
- A searchable country list, notes, and light and dark themes.
- **Edit my countries:** one country per line (`Spain`, `Switzerland | work`, `Switzerland | work | Volunteered — Geneva`). Saved in the browser, or for everyone when `server.js` runs (see `DEPLOY.md`).

### Make your own map
- **Tick countries** from a searchable list, or **paste a list**: places one per line, or a whole **Zoom, Teams or Meet chat**. It finds:
  - country names, including in many languages (“Alemania”, “Jerman”) through the browser’s built-in translations
  - short forms (UK, USA, UAE) and nationalities (“I’m Singaporean”)
  - US states, UK nations, Australian states and Canadian provinces
  - about 1,200 major cities, shown as pins, which also count their country

  Senders’ names in a chat are skipped, so a person called Jordan isn’t read as a country. Words that are also everyday words (“turkey”, “china”, “Nice”) count only after a place word such as “from” or “in”; otherwise they’re offered as *not sure*, for you to tick.
- **Shade by how many people:** busier countries in a deeper colour, with each city’s count, which is useful in a call when everyone says where they are.
- **Download** a PNG or PDF.
- **Keep editing later:** a PNG saved here carries the map inside it, so the picture itself can be opened again (**Open a saved map**, or drop it onto the map maker). A **map file** (`.json`) works the same way, and **Copy share link** gives a link that opens the same map on the site.

## Running it
Open `index.html` through any static host (GitHub Pages, Netlify), or run `node server.js` to save edits for everyone. See `DEPLOY.md`.

## Files
| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The site |
| `places.js` | The place finder: turns pasted text into countries and cities |
| `paste-map.js` | Paste a list, shading, city pins, saved maps and share links |
| `cities.json` | Major cities with coordinates (Natural Earth) |
| `countries-110m.json` | Country shapes (world-atlas, from Natural Earth) |
| `vendor/` | D3 and TopoJSON |
| `server.js` | Optional: saves edits to a file for everyone |
| `icons/`, `favicon.ico` | Logo and icons |

## Privacy
No accounts, analytics or cookies. Edits and map names are kept in your browser unless the optional server is running. Pasted text is read on your device and never sent anywhere.

## Licence
This project is licensed under the MIT licence — see `LICENSE`. Third-party code and data keep their own licences: see `THIRD_PARTY_NOTICES.md`.
