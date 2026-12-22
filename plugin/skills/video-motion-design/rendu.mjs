// Usage : node rendu.mjs page.html sortie.mp4 [--images 1,5,9] [--sans-son]
// La page doit exposer : un <canvas id="c">, DUREE (secondes), draw(t) et, en option, COUPES (secondes).
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const images = args.includes('--images') ? args[args.indexOf('--images') + 1].split(',').map(Number) : null;
const [page, sortie] = args;
if (!page || !sortie) throw new Error('Usage : node rendu.mjs page.html sortie.mp4 [--images 1,5,9]');
if (typeof WebSocket === 'undefined') throw new Error('Node 22 ou plus récent est requis.');

const CHROMES = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'];
const navigateur = CHROMES.find(p => p && existsSync(p));
if (!navigateur) throw new Error('Chrome ou Chromium introuvable : définir CHROME_PATH.');
if (!images && spawnSync('ffmpeg', ['-version']).status !== 0) throw new Error('ffmpeg introuvable : lancer installer.sh.');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmp = mkdtempSync(join(tmpdir(), 'motion-'));
const chrome = spawn(navigateur, ['--headless=new', '--no-sandbox', '--allow-file-access-from-files',
  '--remote-debugging-port=0', `--user-data-dir=${tmp}/profil`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });

// Piste rythmique synthétique à 120 BPM, avec un souffle avant chaque coupe.
function musique(duree, coupes) {
  const SR = 44100, N = Math.round(SR * duree), a = new Float64Array(N);
  const add = (at, len, f) => { const s = Math.floor(at * SR); for (let i = 0; i < len * SR && s + i < N; i++) if (s + i >= 0) a[s + i] += f(i / SR); };
  let g = 1; const bruit = () => ((g = (g * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let t = 0; t < duree - 0.5; t += 0.5) {
    add(t, 0.3, x => 0.7 * Math.sin(2 * Math.PI * (45 * x + 6 * (1 - Math.exp(-x * 30)))) * Math.exp(-x * 14));
    add(t + 0.25, 0.06, x => 0.14 * bruit() * Math.exp(-x * 80));
    const f = [55, 55, 65.4, 49][Math.floor(t / 2) % 4];
    add(t + 0.25, 0.22, x => 0.22 * Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 8));
  }
  for (const c of coupes) add(c - 0.2, 0.2, x => 0.22 * bruit() * (x / 0.2) ** 3);
  const w = Buffer.alloc(44 + N * 2);
  w.write('RIFF', 0); w.writeUInt32LE(36 + N * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16);
  w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 2, 28);
  w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(N * 2, 40);
  a.forEach((v, i) => w.writeInt16LE(Math.round(Math.tanh(v) * 30000), 44 + i * 2));
  return w;
}

try {
  const fichier = join(tmp, 'profil', 'DevToolsActivePort');
  for (let i = 0; i < 200 && !existsSync(fichier); i++) await sleep(100);
  await sleep(500);
  const port = readFileSync(fichier, 'utf8').split('\n')[0];
  const cible = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page');
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0; const attente = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); attente.get(m.id)?.(m); };
  const envoi = (method, params = {}) => new Promise(r => { attente.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expression => {
    const m = await envoi('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (m.result.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails).slice(0, 600));
    return m.result.result.value;
  };
  await envoi('Page.enable');
  const [chemin, requete = ''] = page.split('?');
  await envoi('Page.navigate', { url: pathToFileURL(resolve(chemin)).href + `?rendu&${requete}` });
  await sleep(500);
  for (let i = 0; !(await ev('document.readyState === "complete" && typeof draw === "function"')); i++) {
    if (i > 100) throw new Error('La page ne définit pas draw(t).');
    await sleep(100);
  }
  await ev('document.fonts.load("800 100px Geist").then(() => document.fonts.ready).then(() => true)');
  const duree = await ev('DUREE');
  const image = async t => Buffer.from((await ev(`draw(${t}); document.getElementById('c').toDataURL('image/jpeg', .93)`)).split(',')[1], 'base64');

  if (images) {
    for (const t of images) writeFileSync(sortie.replace(/(\.\w+)?$/, `-${t}s.jpg`), await image(t));
  } else {
    const son = join(tmp, 'son.wav');
    const sansSon = args.includes('--sans-son');
    if (!sansSon) writeFileSync(son, musique(duree, await ev('typeof COUPES === "undefined" ? [] : COUPES')));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-',
      ...(sansSon ? [] : ['-i', son, '-c:a', 'aac']),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', '-t', String(duree), sortie],
      { stdio: ['pipe', 'inherit', 'inherit'] });
    const fin = new Promise(r => ff.on('close', r));
    for (let f = 0; f < Math.round(duree * 30); f++) {
      const b = await image(f / 30);
      if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    const code = await fin;
    if (code !== 0) throw new Error(`ffmpeg a échoué (code ${code}).`);
  }
  console.log('Terminé :', sortie);
  ws.close();
} finally {
  chrome.kill(); await sleep(800);
  try { rmSync(tmp, { recursive: true, force: true }); } catch {}
}
