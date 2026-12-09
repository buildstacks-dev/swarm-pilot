import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, body) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify(body) });
const put = (app, id, body) => call(app, '/api/notes/' + id + '/tags', { method: 'PUT', body: JSON.stringify(body) });
const list = async (app) => (await (await call(app, '/api/notes')).json()).notes;

test('tags default to [] and are normalized on create', async () => {
  const app = createApp();
  assert.deepEqual((await (await post(app, { text: 'a' })).json()).note.tags, []);
  const r = await post(app, { text: 'b', tags: ['Work', ' ideas ', 'work'] });
  assert.deepEqual((await r.json()).note.tags, ['work', 'ideas']);
});

test('PUT replaces tags and an empty array clears them', async () => {
  const app = createApp();
  await post(app, { text: 'a', tags: ['x'] });
  const r = await put(app, 1, { tags: ['y', 'z'] });
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).note.tags, ['y', 'z']);
  assert.deepEqual((await (await put(app, 1, { tags: [] })).json()).note.tags, []);
  assert.deepEqual((await list(app))[0].tags, []);
});

const bad = {
  'not an array': 'work',
  'non-string': ['ok', 5],
  'empty after trimming': ['  '],
  'too long': ['a'.repeat(31)],
  'bad characters': ['no_good'],
  'leading dash': ['-x'],
  'more than 10': Array.from({ length: 11 }, (_, i) => 't' + i),
};
for (const [name, tags] of Object.entries(bad)) {
  test('tags refused: ' + name, async () => {
    const app = createApp();
    await post(app, { text: 'a', tags: ['keep'] });
    const r = await put(app, 1, { tags });
    assert.equal(r.status, 400);
    assert.ok((await r.json()).error);
    assert.deepEqual((await list(app))[0].tags, ['keep']);
    assert.equal((await post(app, { text: 'b', tags })).status, 400);
    assert.equal((await list(app)).length, 1);
  });
}

test('PUT tags on unknown id is 404', async () => {
  assert.equal((await put(createApp(), 9, { tags: [] })).status, 404);
});

test('GET /api/notes?tag= filters by tag', async () => {
  const app = createApp();
  await post(app, { text: '1', tags: ['a'] });
  await post(app, { text: '2', tags: ['a', 'b'] });
  await post(app, { text: '3', tags: ['b'] });
  const ids = async (q) => (await (await call(app, '/api/notes' + q)).json()).notes.map((n) => n.id);
  assert.deepEqual(await ids('?tag=a'), [1, 2]);
  assert.deepEqual(await ids('?tag=b'), [2, 3]);
  assert.deepEqual(await ids('?tag=%20A%20'), [1, 2]);
  assert.deepEqual(await ids('?tag=nope'), []);
  assert.deepEqual(await ids(''), [1, 2, 3]);
  const res = await call(app, '/api/notes?tag=bad!');
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid tag' });
  assert.equal((await call(app, '/api/notes?tag=')).status, 400);
});
