import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, text) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text }) });

test('new notes are published and listed; publish is idempotent', async () => {
  const app = createApp();
  await post(app, 'a');
  const { notes } = await (await call(app, '/api/notes')).json();
  assert.equal(notes.length, 1);
  assert.equal(notes[0].published, true);
  for (let i = 0; i < 2; i++) {
    const r = await call(app, '/api/notes/1/publish', { method: 'POST' });
    assert.equal(r.status, 200);
    const { note } = await r.json();
    assert.equal(note.id, 1);
    assert.equal(note.published, true);
  }
});

test('publish unknown, non-integer and deleted ids give 404', async () => {
  const app = createApp();
  await post(app, 'a');
  await call(app, '/api/notes/1', { method: 'DELETE' });
  for (const id of ['1', '99', 'abc', '1.5']) {
    const r = await call(app, `/api/notes/${id}/publish`, { method: 'POST' });
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'not found' });
  }
});
