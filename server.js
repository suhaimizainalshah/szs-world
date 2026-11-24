#!/usr/bin/env node
'use strict';
/*
 * SZS's World: tiny backend (no dependencies, Node 18+)
 *
 *   node server.js
 *
 * What it does
 *   1. Serves the website files in this folder.
 *   2. GET  /api/entries  → returns your saved country list (anyone can read it).
 *   3. PUT  /api/entries  → saves a new list to a file. Needs the header
 *                           X-Edit-Token to equal the EDIT_TOKEN environment variable.
 *
 * Environment variables
 *   EDIT_TOKEN   (required to save) your passcode. If it is not set, saving is disabled.
 *   PORT         default 3000
 *   TRUST_PROXY  set to 1 when your host puts a proxy in front of the app, so the passcode
 *                throttle sees each visitor's real address instead of the proxy's.
 *   DATA_DIR     where the saved list lives. Default ./data
 *                On a host like Render/Railway/Fly, point this at a persistent disk,
 *                otherwise the file is wiped on every redeploy.
 */

const http   = require('http');
const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

const PORT       = Number(process.env.PORT) || 3000;
const ROOT       = __dirname;
const DATA_DIR   = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const DATA_FILE  = path.join(DATA_DIR, 'entries.json');
const PREV_FILE  = path.join(DATA_DIR, 'entries.previous.json');
const EDIT_TOKEN = process.env.EDIT_TOKEN || '';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';   // set to 1 when hosted behind a proxy (Render, Railway, Fly, nginx…)

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
// Never served, even though they sit in the same folder
const PRIVATE = new Set(['server.js', 'package.json', 'package-lock.json', 'README.md', 'DEPLOY.md']);

// ---------- helpers ----------
function sendJSON(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readSaved() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return { entries: raw.entries || null, updatedAt: raw.updatedAt || null };
  } catch { return { entries: null, updatedAt: null }; }
}

// Only accept {"AAA": {type:'visited'|'work', label:'…'}, …}
function validate(entries) {
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return null;
  const out = {};
  let n = 0;
  for (const [code, v] of Object.entries(entries)) {
    if (!/^[A-Z]{3}$/.test(code) || !v || typeof v !== 'object') return null;
    out[code] = { type: v.type === 'work' ? 'work' : 'visited', label: typeof v.label === 'string' ? v.label.slice(0, 200) : '' };
    if (++n > 260) return null;
  }
  return n ? out : null;
}

function writeSaved(entries) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, PREV_FILE);          // keep one step of history
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ updatedAt: new Date().toISOString(), entries }, null, 2));
  fs.renameSync(tmp, DATA_FILE);                                                   // atomic swap, no half-written file
}

function tokenMatches(given) {
  if (!EDIT_TOKEN) return false;
  const a = crypto.createHash('sha256').update(String(given || '')).digest();
  const b = crypto.createHash('sha256').update(EDIT_TOKEN).digest();
  return crypto.timingSafeEqual(a, b);
}

function clientIP(req) {
  if (TRUST_PROXY) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff;
  }
  return req.socket.remoteAddress || 'unknown';
}

// Slow down passcode guessing: 8 wrong tries per 10 minutes per address
const failures = new Map();
function tooManyFailures(ip) {
  const f = failures.get(ip);
  if (!f) return false;
  if (Date.now() > f.until) { failures.delete(ip); return false; }
  return f.count >= 8;
}
function noteFailure(ip) {
  const f = failures.get(ip);
  if (!f || Date.now() > f.until) failures.set(ip, { count: 1, until: Date.now() + 10 * 60 * 1000 });
  else f.count++;
}

function readBody(req, limit = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// ---------- API ----------
async function handleAPI(req, res) {
  if (req.method === 'GET') return sendJSON(res, 200, readSaved());

  if (req.method === 'PUT') {
    const ip = clientIP(req);
    if (!EDIT_TOKEN) return sendJSON(res, 403, { error: 'Saving is disabled: set the EDIT_TOKEN environment variable.' });
    if (tooManyFailures(ip)) return sendJSON(res, 429, { error: 'Too many wrong passcodes. Try again later.' });
    if (!tokenMatches(req.headers['x-edit-token'])) { noteFailure(ip); return sendJSON(res, 401, { error: 'Wrong passcode.' }); }
    try {
      const body = JSON.parse(await readBody(req));
      const clean = validate(body && body.entries);
      if (!clean) return sendJSON(res, 400, { error: 'Invalid country list.' });
      writeSaved(clean);
      return sendJSON(res, 200, { ok: true, count: Object.keys(clean).length });
    } catch (e) {
      return sendJSON(res, e.message === 'too large' ? 413 : 400, { error: 'Could not read that request.' });
    }
  }

  res.writeHead(405, { Allow: 'GET, PUT' }); res.end();
}

// ---------- static files ----------
function serveStatic(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  const inside = file.startsWith(ROOT + path.sep);
  const base = path.basename(file);
  const blocked = !inside || PRIVATE.has(base) || base.startsWith('.') ||
                  file.startsWith(DATA_DIR + path.sep) || file.includes(path.sep + 'node_modules' + path.sep);
  const type = MIME[path.extname(file).toLowerCase()];
  if (blocked || !type) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': base === 'index.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}

http.createServer((req, res) => {
  const pathname = (req.url || '').split('?')[0];
  if (pathname === '/api/entries') return handleAPI(req, res).catch(() => sendJSON(res, 500, { error: 'Server error.' }));
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res);
}).listen(PORT, () => {
  console.log(`SZS's World running on http://localhost:${PORT}`);
  console.log(`Saved list: ${DATA_FILE}`);
  if (!EDIT_TOKEN) console.log('⚠  EDIT_TOKEN is not set: the site works, but saving to the server is disabled.');
});
