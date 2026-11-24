# SZS's World: saving your edits for good

The site works two ways. It picks the right one automatically.

| Where it's hosted | What "Save" does | Who sees your edits |
|---|---|---|
| Plain static hosting (GitHub Pages, Netlify, opening the folder) | Saves in **your browser** | Only you, only on that browser |
| With `server.js` running | Saves to a **file on the server** | Everyone, on every device |

## Run it with saving switched on

Needs Node 18 or newer. No `npm install` is needed.

```bash
cd szs-world
EDIT_TOKEN="pick-a-long-passcode" node server.js
# open http://localhost:3000
```

Open **Edit my countries**, type your passcode into the *Edit passcode* box, and every change is
saved to `data/entries.json`. Without the passcode the map still updates as you type, but only as a
private preview.

## Environment variables

| Name | Purpose |
|---|---|
| `EDIT_TOKEN` | Your passcode. **If it isn't set, saving is disabled.** Use something long. |
| `PORT` | Default `3000`. Most hosts set this for you. |
| `DATA_DIR` | Where the saved list lives. On Render/Railway/Fly, point this at a **persistent disk**, otherwise the file is erased at each redeploy. |
| `TRUST_PROXY` | Set to `1` when your host puts a proxy in front of the app, so the passcode throttle sees real visitor addresses. |

## Good to know

- The previous version of the list is kept as `entries.previous.json` beside the saved file.
- `server.js`, `package.json` and the data folder are never served to visitors.
- Wrong passcodes are throttled (8 attempts per 10 minutes per address).
- **Export JSON** in the editor downloads your list. To make a list the new built-in default for
  everyone, copy its entries into `DEFAULT_ENTRIES` near the top of the script in `index.html`.
- `index.html` runs the site, with `places.js` (the place finder), `paste-map.js` (the map maker’s paste, save and share features) and `cities.json` (the city list).
