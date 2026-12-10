import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, body) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify(body) });

test('draft is hidden from list, tag filter and counts, but fetchable; publish reveals it', async () => {
  const app = createApp();
  const r = await post(app, { text: 'x', tags: ['t'], draft: true });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).note.published, false);
  assert.deepEqual((await (await call(app, '/api/notes')).json()).notes, []);
  assert.deepEqual((await (await call(app, '/api/notes?tag=t')).json()).notes, []);
  assert.deepEqual((await (await call(app, '/api/tags')).json()).tags, []);
  assert.equal((await call(app, '/api/notes/1')).status, 200);
  await call(app, '/api/notes/1/publish', { method: 'POST' });
  assert.equal((await (await call(app, '/api/notes')).json()).notes.length, 1);
  assert.equal((await (await call(app, '/api/notes?tag=t')).json()).notes.length, 1);
  assert.deepEqual((await (await call(app, '/api/tags')).json()).tags, [{ tag: 't', count: 1 }]);
});

test('no draft or draft:false is published and listed', async () => {
  const app = createApp();
  for (const body of [{ text: 'a' }, { text: 'b', draft: false }]) {
    const { note } = await (await post(app, body)).json();
    assert.equal(note.published, true);
  }
  assert.equal((await (await call(app, '/api/notes')).json()).notes.length, 2);
});

test('non-boolean draft gives 400', async () => {
  const app = createApp();
  for (const draft of ['yes', 1, null, []]) {
    const r = await post(app, { text: 'a', draft });
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: 'draft must be a boolean' });
  }
});
