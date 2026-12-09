// Renders the backup card images (APWA_Card_First_Last.png) and checks that every QR code in them scans.
// Skips the work when nothing that affects the images has changed. Use --force to render anyway.
// Run after build.mjs. Locally, set CHROME_PATH to a Chrome or Edge executable.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

const ROOT = path.resolve(import.meta.dirname, '..');
const P = p => path.join(ROOT, p);
const officers = JSON.parse(fs.readFileSync(P('build/officers.out.json'), 'utf8'));
const inputs = ['build/card-image.out.html', 'build/render.mjs', 'assets/logo.png', 'APWA_Northern_Nevada_QR.png', 'Sponsor_QR_NorthernBranch.png'];
const outName = o => 'APWA_Card_' + o.name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') + '.png';
const hash = crypto.createHash('sha256');
for (const f of inputs) hash.update(fs.readFileSync(P(f)));
const digest = hash.digest('hex');
const stamp = P('build/render.hash');
const have = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : '';
const missing = officers.some(o => !fs.existsSync(P(outName(o))));
if (have === digest && !missing && !process.argv.includes('--force')) { console.log('card images are up to date'); process.exit(0); }

// jsQR is picky about dense codes at some sizes, so try a few scales (with a plain black/white threshold).
function decode(buf) {
  const png = PNG.sync.read(buf);
  for (const s of [1, 1.5, 2, 2.5, 1.25, 3]) {
    const W = Math.floor(png.width / s), H = Math.floor(png.height / s), n = Math.max(1, Math.round(s));
    const c = new Uint8ClampedArray(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let L = 0, k = 0;
      for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) {
        const y = Math.min(png.height - 1, Math.floor(j * s) + dy), x = Math.min(png.width - 1, Math.floor(i * s) + dx), q = (y * png.width + x) * 4;
        L += 0.299 * png.data[q] + 0.587 * png.data[q + 1] + 0.114 * png.data[q + 2]; k++;
      }
      const t = (j * W + i) * 4, v = L / k < 170 ? 0 : 255;
      c[t] = c[t + 1] = c[t + 2] = v; c[t + 3] = 255;
    }
    const r = jsQR(c, W, H);
    if (r) return r.data;
  }
  return null;
}
const listserv = decode(fs.readFileSync(P('APWA_Northern_Nevada_QR.png')));
const sponsor = decode(fs.readFileSync(P('Sponsor_QR_NorthernBranch.png')));
if (!listserv || !sponsor) throw new Error('could not read the listserv or sponsor QR source image');

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--allow-file-access-from-files'] });
let failed = 0;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  const url = pathToFileURL(P('build/card-image.out.html')).href;
  for (const o of officers) {
    await page.goto('about:blank');
    await page.goto(url + '#' + o.slug, { waitUntil: 'networkidle0' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    const file = outName(o);
    await page.screenshot({ path: P(file) });
    const rects = await page.$$eval('.tile', ts => ts.map(t => { const r = t.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const want = [o.vcard, listserv, sponsor];
    const got = [];
    for (const [i, r] of rects.entries()) {
      let text = null;
      for (const pad of [10, 20, 4, 30]) {
        const buf = await page.screenshot({ clip: { x: r.x - pad, y: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad } });
        text = decode(Buffer.from(buf));
        if (text) break;
      }
      got.push(text === want[i] ? 'ok' : (text ? 'WRONG' : 'unreadable'));
    }
    const ok = got.length === 3 && got.every(g => g === 'ok');
    if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + file + '  contact:' + got[0] + ' listserv:' + got[1] + ' sponsor:' + got[2]);
  }
} finally { await browser.close(); }
const keep = new Set(officers.map(outName));
for (const f of fs.readdirSync(ROOT)) if (/^APWA_Card_.*\.png$/.test(f) && !keep.has(f)) { fs.unlinkSync(P(f)); console.log('removed', f); }
if (failed) { console.error(failed + ' card image(s) have a QR code that did not scan'); process.exit(1); }
fs.writeFileSync(stamp, digest + '\n');
console.log('card images done');
