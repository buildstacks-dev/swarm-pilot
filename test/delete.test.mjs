import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, text, tags) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text, tags }) });

test('DELETE removes the note from list, read and tag counts', async () => {
  const app = createApp();
  await post(app, 'a', ['x']);
  await post(app, 'b', ['x', 'y']);
  const r = await call(app, '/api/notes/1', { method: 'DELETE' });
  assert.equal(r.status, 204);
  assert.equal(await r.text(), '');
  assert.equal((await call(app, '/api/notes/1')).status, 404);
  const { notes } = await (await call(app, '/api/notes')).json();
  assert.deepEqual(notes.map((n) => n.id), [2]);
  const { tags } = await (await call(app, '/api/tags')).json();
  assert.deepEqual(tags, [{ tag: 'x', count: 1 }, { tag: 'y', count: 1 }]);
});

test('DELETE twice, unknown or non-integer ids give 404', async () => {
  const app = createApp();
  await post(app, 'a');
  assert.equal((await call(app, '/api/notes/1', { method: 'DELETE' })).status, 204);
  for (const id of ['1', '999', 'abc', '1.5']) {
    const r = await call(app, '/api/notes/' + id, { method: 'DELETE' });
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'not found' });
  }
});

test('ids are not reused after a delete', async () => {
  const app = createApp();
  await post(app, 'a');
  await post(app, 'b');
  await call(app, '/api/notes/1', { method: 'DELETE' });
  const { note } = await (await post(app, 'c')).json();
  assert.equal(note.id, 3);
});
