import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));

test('GET /api/notes/:id reads a note back with its tags', async () => {
  const app = createApp();
  await call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text: 'a', tags: ['x'] }) });
  const r = await call(app, '/api/notes/1');
  assert.equal(r.status, 200);
  const { note } = await r.json();
  assert.equal(note.text, 'a');
  assert.deepEqual(note.tags, ['x']);
});

test('GET /api/notes/:id is 404 for unknown or non-integer ids', async () => {
  const app = createApp();
  for (const id of ['999', 'abc', '1.5']) {
    const r = await call(app, '/api/notes/' + id);
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'not found' });
  }
});
