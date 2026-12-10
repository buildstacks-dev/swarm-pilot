// The staging check: starts the app as staging runs it and walks the core user journey over HTTP:
// create a note, then list it. Exits non-zero (and the deploy is marked failed) if the journey breaks.
import { spawn } from 'node:child_process';

const port = 3100 + Math.floor(Math.random() * 500);
const app = spawn(process.execPath, ['src/server.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
const base = `http://127.0.0.1:${port}`;
const fail = (msg) => { console.error(`staging check FAILED: ${msg}`); app.kill(); process.exit(1); };

try {
  for (let i = 0; i < 50; i++) { try { await fetch(`${base}/api/notes`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const text = `staging check ${Date.now()}`;
  const created = await fetch(`${base}/api/notes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
  if (created.status !== 201) fail(`create a note: ${created.status}`);
  const { note } = await created.json();
  const list = await fetch(`${base}/api/notes`);
  if (list.status !== 200) fail(`list notes: ${list.status}`);
  const body = await list.json();
  const notes = body.notes ?? body;
  if (!Array.isArray(notes) || !notes.some((n) => n.id === note.id && n.text === text)) fail('the note just created is not in the list');
  console.log(`staging check passed: created note ${note.id} and found it in the list`);
} catch (e) {
  fail(e.message);
}
app.kill();
