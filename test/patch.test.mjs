import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const patch = (app, id, body) => call(app, '/api/notes/' + id, { method: 'PATCH', body: JSON.stringify(body) });

test('PATCH replaces trimmed text, keeps tags and createdAt', async () => {
  const app = createApp();
  const { note: old } = await (await call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text: 'a', tags: ['x'] }) })).json();
  const r = await patch(app, 1, { text: '  new  ' });
  assert.equal(r.status, 200);
  const { note } = await r.json();
  assert.deepEqual(note, { ...old, text: 'new' });
  const got = await (await call(app, '/api/notes/1')).json();
  assert.deepEqual(got.note, note);
});

test('PATCH 400 on empty or missing text, 404 on unknown id', async () => {
  const app = createApp();
  await call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text: 'a' }) });
  for (const b of [{ text: '   ' }, {}, { text: 5 }]) {
    const r = await patch(app, 1, b);
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: 'text is required' });
  }
  for (const id of ['2', 'abc']) {
    const r = await patch(app, id, { text: 'x' });
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'not found' });
  }
});
