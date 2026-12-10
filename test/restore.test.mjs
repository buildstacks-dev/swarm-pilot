import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, text, tags) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text, tags }) });

test('delete then restore brings the note back with tags and counts', async () => {
  const app = createApp();
  await post(app, 'a', ['x']);
  await post(app, 'b', ['x', 'y']);
  const before = (await (await call(app, '/api/notes/1')).json()).note;
  await call(app, '/api/notes/1', { method: 'DELETE' });
  const r = await call(app, '/api/notes/1/restore', { method: 'POST' });
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).note, before);
  const { notes } = await (await call(app, '/api/notes')).json();
  assert.deepEqual(notes.map((n) => n.id), [1, 2]);
  const { tags } = await (await call(app, '/api/tags')).json();
  assert.deepEqual(tags, [{ tag: 'x', count: 2 }, { tag: 'y', count: 1 }]);
});

test('restore twice, a live note, unknown and bad ids give 404', async () => {
  const app = createApp();
  await post(app, 'a');
  assert.equal((await call(app, '/api/notes/1/restore', { method: 'POST' })).status, 404);
  await call(app, '/api/notes/1', { method: 'DELETE' });
  assert.equal((await call(app, '/api/notes/1/restore', { method: 'POST' })).status, 200);
  const r = await call(app, '/api/notes/1/restore', { method: 'POST' });
  assert.equal(r.status, 404);
  assert.deepEqual(await r.json(), { error: 'not found' });
  for (const id of ['99', 'abc', '1.5']) assert.equal((await call(app, `/api/notes/${id}/restore`, { method: 'POST' })).status, 404);
});
