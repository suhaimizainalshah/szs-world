/* SZS's World: the "Paste a list" panel, shading by how many people, city pins, and maps you can reopen.
   Saved PNGs carry the map's details inside them (a PNG text chunk), so the picture itself can be opened again
   to keep editing. Map files (.json) and share links (#map=…) do the same. Everything happens in the browser. */
(function () {
const $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const X = window.SZSExtra = { cities: [], counts: new Map(), showCounts: false };
let CITY_DATA = null, last = null;
const loadCities = async () => CITY_DATA ||= (await (await fetch("cities.json")).json()).cities;
const refresh = () => { try { renderGenList(); } catch {} try { updateTitlePreview(); } catch {} clearTimeout(window.__pmT); window.__pmT = setTimeout(() => renderGenPreview(), 60); };

/* ---------- drawing: shading by count, and city pins ---------- */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
X.shade = (iso3, visited, unvisit) => { if (!X.showCounts || !X.counts.size) return null; const n = X.counts.get(iso3); if (!n) return null; const max = Math.max(...X.counts.values()); return mix(unvisit, visited, .35 + .65 * (max > 1 ? (n - 1) / (max - 1) : 1)); };
X.paint = (ctx, proj, W, H, dark) => {
  const pins = X.cities.filter(c => genSelected.has(c.iso)); if (!pins.length && !(X.showCounts && X.counts.size)) return;
  const r = Math.max(3, W / 210), fs = Math.max(9, W / 70); ctx.font = `700 ${fs}px system-ui, sans-serif`; ctx.textBaseline = "middle";
  const pts = pins.map(c => ({ c, p: proj([c.lon, c.lat]) })).filter(x => x.p), boxes = [];
  const hit = b => b.x < 2 || b.x + b.w > W - 2 || boxes.some(o => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
  for (const { p } of pts) boxes.push({ x: p[0] - r, y: p[1] - r, w: r * 2, h: r * 2 }); // labels never cover a pin
  for (const { p } of pts) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fillStyle = dark ? "#ffd29a" : "#7a2e00"; ctx.fill(); ctx.lineWidth = Math.max(1, r / 2.5); ctx.strokeStyle = "#fff"; ctx.stroke(); }
  if (pts.length <= 30) for (const { c, p } of pts.sort((a, b) => b.c.count - a.c.count)) { // the busiest places are labelled first
    const t = X.showCounts && c.count > 1 ? `${c.name} ${c.count}` : c.name, w = ctx.measureText(t).width, h = fs * 1.15;
    const right = { x: p[0] + r + 3, y: p[1] - h / 2, w, h }, left = { x: p[0] - r - 3 - w, y: p[1] - h / 2, w, h }, b = !hit(right) ? right : !hit(left) ? left : null;
    if (!b) continue; boxes.push(b); // no room on either side: the pin stays, without a label
    ctx.textAlign = "left"; ctx.lineWidth = 3; ctx.strokeStyle = dark ? "rgba(0,0,0,.7)" : "rgba(255,255,255,.85)"; ctx.strokeText(t, b.x, p[1]); ctx.fillStyle = dark ? "#fff" : "#1e1c17"; ctx.fillText(t, b.x, p[1]); }
  if (X.showCounts && X.counts.size) { const max = Math.max(...X.counts.values()), total = [...X.counts.values()].reduce((a, b) => a + b, 0), t = `${total} ${total === 1 ? "person" : "people"} · up to ${max} per country`;
    ctx.font = `600 ${fs}px system-ui, sans-serif`; const w = ctx.measureText(t).width + 16; ctx.fillStyle = dark ? "rgba(0,0,0,.55)" : "rgba(255,255,255,.8)"; ctx.fillRect(8, H - fs * 2 - 8, w, fs * 2); ctx.fillStyle = dark ? "#fff" : "#1e1c17"; ctx.fillText(t, 16, H - fs - 8); }
};

/* ---------- the "Paste a list" panel ---------- */
function showTab(t) { $("#gen-tab-tick").setAttribute("aria-selected", String(t === "tick")); $("#gen-tab-paste").setAttribute("aria-selected", String(t === "paste"));
  $("#gen-tick-panel").hidden = t !== "tick"; $("#gen-paste-panel").hidden = t !== "paste"; if (t === "paste") $("#gen-paste").focus(); }
async function findPlaces() {
  const text = $("#gen-paste").value; if (!text.trim()) return say("Paste some text first: a list of places, or a meeting chat.");
  $("#gen-find").disabled = true; $("#gen-find").textContent = "Finding…";
  try { last = SZSPlaces.find(text, ALL_COUNTRIES, await loadCities()); } catch (e) { say("Couldn’t read the city list: " + e.message); }
  $("#gen-find").disabled = false; $("#gen-find").textContent = "Find places"; if (!last) return; drawResults();
}
function drawResults() {
  const r = last, C = [...r.countries.values()].sort((a, b) => b.count - a.count), ct = [...r.cities.values()].sort((a, b) => b.count - a.count), un = [...r.unsure.values()];
  const row = (id, checked, label, n, extra = "") => `<label class="gp-row"><input type="checkbox" data-k="${esc(id)}" ${checked ? "checked" : ""}><span>${label}</span>${n > 1 ? `<b class="gp-n" title="Mentioned on ${n} lines">×${n}</b>` : ""}${extra}</label>`;
  const flag = iso => ALL_COUNTRIES[iso]?.flag || "", name = iso => ALL_COUNTRIES[iso]?.name || iso;
  $("#gen-results").innerHTML = (C.length || ct.length || un.length ? "" : `<p class="gp-empty">No places found. Try one place per line, such as “Lagos, Nigeria”.</p>`) +
    (C.length ? `<h3 class="gp-h">Countries (${C.length})</h3>${C.map(c => row("c:" + c.iso, true, `${flag(c.iso)} ${esc(name(c.iso))}`, c.count)).join("")}` : "") +
    (ct.length ? `<h3 class="gp-h">Cities, shown as pins (${ct.length})</h3>${ct.map(c => row("t:" + c.name + "|" + c.iso, true, `📍 ${esc(c.name)} <small>${esc(name(c.iso))}</small>`, c.count)).join("")}` : "") +
    (un.length ? `<h3 class="gp-h">Not sure: tick if these are places (${un.length})</h3>${un.map(u => row(u.kind === "city" ? "t:" + (CITY_DATA[u.city]?.[0]) + "|" + u.iso : "c:" + u.iso, false, `“${esc(u.words)}” → ${esc(u.kind === "city" ? CITY_DATA[u.city]?.[0] + ", " + name(u.iso) : name(u.iso))}`, u.count)).join("")}` : "");
  $("#gen-apply").hidden = $("#gen-replace").hidden = !(C.length || ct.length || un.length);
  say(`Found ${C.length} countr${C.length === 1 ? "y" : "ies"} and ${ct.length} cit${ct.length === 1 ? "y" : "ies"} in ${r.lines} line${r.lines === 1 ? "" : "s"}${un.length ? `, and ${un.length} to check` : ""}.`);
}
function apply(replace) {
  const r = last; if (!r) return; const ticked = [...document.querySelectorAll("#gen-results input:checked")].map(i => i.dataset.k);
  if (replace) { genSelected = new Set(); X.cities = []; X.counts = new Map(); }
  const allC = [...r.countries.values(), ...[...r.unsure.values()].filter(u => u.kind !== "city").map(u => ({ iso: u.iso, count: u.count }))];
  for (const k of ticked) {
    if (k.startsWith("c:")) { const iso = k.slice(2); genSelected.add(iso); const n = (allC.find(c => c.iso === iso)?.count) || 1; X.counts.set(iso, (replace ? 0 : X.counts.get(iso) || 0) + n); }
    if (k.startsWith("t:")) { const [nm, iso] = k.slice(2).split("|"); const src = [...r.cities.values()].find(c => c.name === nm && c.iso === iso) || (() => { const d = CITY_DATA.find(c => c[0] === nm && c[1] === iso); return d && { name: d[0], iso: d[1], lat: d[2], lon: d[3], count: [...r.unsure.values()].find(u => CITY_DATA[u.city]?.[0] === nm)?.count || 1 }; })();
      if (!src) continue; genSelected.add(iso); if (!r.countries.has(iso)) X.counts.set(iso, (X.counts.get(iso) || 0) + src.count);
      const have = X.cities.find(c => c.name === src.name && c.iso === iso); if (have) have.count += src.count; else X.cities.push({ name: src.name, iso, lat: src.lat, lon: src.lon, count: src.count }); }
  }
  X.showCounts = $("#gen-shade").checked; refresh(); say(`${replace ? "Replaced with" : "Added"} ${ticked.length} place${ticked.length === 1 ? "" : "s"}. The map now has ${genSelected.size} countr${genSelected.size === 1 ? "y" : "ies"}.`);
}

/* ---------- maps you can reopen: inside the PNG, a map file, or a link ---------- */
function state() { return { app: "szs-world-map", v: 1, name: cleanName($("#gen-name").value), countries: [...genSelected], cities: X.cities.map(c => [c.name, c.iso, c.lat, c.lon, c.count]), counts: Object.fromEntries(X.counts), showCounts: X.showCounts }; }
function load(s) {
  if (!s || s.app !== "szs-world-map") throw new Error("That isn’t a saved SZS’s World map.");
  $("#gen-name").value = cleanName(s.name || ""); genSelected = new Set((s.countries || []).filter(c => ALL_COUNTRIES[c]));
  X.cities = (s.cities || []).filter(c => Array.isArray(c) && ALL_COUNTRIES[c[1]] && isFinite(c[2]) && isFinite(c[3])).map(([name, iso, lat, lon, count]) => ({ name: String(name).slice(0, 60), iso, lat: +lat, lon: +lon, count: Math.max(1, +count || 1) }));
  X.counts = new Map(Object.entries(s.counts || {}).filter(([k, v]) => ALL_COUNTRIES[k] && +v > 0).map(([k, v]) => [k, +v])); X.showCounts = !!s.showCounts; $("#gen-shade").checked = X.showCounts; refresh();
}
const crc32 = (() => { const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); return b => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))), unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
// a PNG text chunk "szs-world-map" holding the map as base64 JSON, added just before the end of the image
X.stamp = dataUrl => { try {
  const bin = Uint8Array.from(atob(dataUrl.split(",")[1]), c => c.charCodeAt(0)), text = new TextEncoder().encode("szs-world-map\0" + b64(JSON.stringify(state())));
  const chunk = new Uint8Array(12 + text.length), dv = new DataView(chunk.buffer); dv.setUint32(0, text.length); chunk.set([116, 69, 88, 116], 4); chunk.set(text, 8); dv.setUint32(8 + text.length, crc32(chunk.subarray(4, 8 + text.length)));
  const out = new Uint8Array(bin.length + chunk.length), end = bin.length - 12; out.set(bin.subarray(0, end)); out.set(chunk, end); out.set(bin.subarray(end), end + chunk.length);
  let s = ""; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768)); return "data:image/png;base64," + btoa(s); } catch { return dataUrl; } };
function readPng(buf) { const b = new Uint8Array(buf), dv = new DataView(buf); if (b[0] !== 0x89 || b[1] !== 0x50) return null;
  for (let o = 8; o + 8 <= b.length;) { const len = dv.getUint32(o), type = String.fromCharCode(...b.subarray(o + 4, o + 8));
    if (type === "tEXt") { const t = new TextDecoder("latin1").decode(b.subarray(o + 8, o + 8 + len)); if (t.startsWith("szs-world-map\0")) return JSON.parse(unb64(t.slice(14))); }
    if (type === "IEND") break; o += 12 + len; } return null; }
async function openFile(f) { try { const buf = await f.arrayBuffer(), s = /\.json$/i.test(f.name) || f.type === "application/json" ? JSON.parse(new TextDecoder().decode(buf)) : readPng(buf);
  if (!s) throw new Error("This picture doesn’t contain a saved map. Only PNGs saved from SZS’s World can be reopened."); load(s); showTab("tick"); say(`Opened “${s.name || "your map"}”: ${genSelected.size} countries${X.cities.length ? `, ${X.cities.length} cities` : ""}. Keep editing, then save again.`); }
  catch (e) { say(e.message); } }
const link = () => `${location.origin}${location.pathname}#map=${b64(JSON.stringify(state())).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
function fromHash() { const m = location.hash.match(/^#map=([\w-]+)$/); if (!m) return; try { const s = JSON.parse(unb64(m[1].replace(/-/g, "+").replace(/_/g, "/"))); openGenModal(); load(s); say(`Opened a shared map: ${genSelected.size} countries.`); } catch { say("That map link couldn’t be read."); } }
const say = t => { const e = $("#gen-paste-status"); if (e) { e.textContent = ""; setTimeout(() => e.textContent = t, 20); } };

/* ---------- wiring ---------- */
$("#gen-tab-tick").onclick = () => showTab("tick"); $("#gen-tab-paste").onclick = () => showTab("paste");
$("#gen-tabs").onkeydown = e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const t = $("#gen-tab-tick").getAttribute("aria-selected") === "true" ? "paste" : "tick"; showTab(t); $("#gen-tab-" + t).focus(); } };
$("#gen-find").onclick = findPlaces; $("#gen-apply").onclick = () => apply(false); $("#gen-replace").onclick = () => apply(true);
$("#gen-paste").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) findPlaces(); };
$("#gen-shade").onchange = e => { X.showCounts = e.target.checked; refresh(); };
$("#gen-clear-all")?.addEventListener("click", () => { X.cities = []; X.counts = new Map(); refresh(); });
$("#gen-reset")?.addEventListener("click", () => { X.cities = []; X.counts = new Map(); refresh(); });
$("#gen-save-file").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(state(), null, 1)], { type: "application/json" })); a.download = `${nameSlug()}-map.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); say("Map file saved. Open it here any time to keep editing."); };
$("#gen-share").onclick = async () => { const l = link(); try { await navigator.clipboard.writeText(l); say(`Link copied (${l.length} characters). Anyone opening it sees this map and can edit their own copy.`); } catch { prompt("Copy this link:", l); } };
$("#gen-open").onclick = () => $("#gen-open-in").click(); $("#gen-open-in").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) openFile(f); };
const mo = document.getElementById("gen-modal"); mo.addEventListener("dragover", e => e.preventDefault()); mo.addEventListener("drop", e => { const f = e.dataTransfer?.files?.[0]; if (f && /\.(png|json)$/i.test(f.name)) { e.preventDefault(); openFile(f); } });
addEventListener("hashchange", fromHash); fromHash();
})();
