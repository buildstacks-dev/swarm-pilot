import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, body) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify(body) });

test('GET /api/tags counts, sorted by count then name', async () => {
  const app = createApp();
  assert.deepEqual(await (await call(app, '/api/tags')).json(), { tags: [] });
  await post(app, { text: '1', tags: ['a'] });
  await post(app, { text: '2', tags: ['a', 'b'] });
  await post(app, { text: '3', tags: ['b', 'c'] });
  assert.deepEqual((await (await call(app, '/api/tags')).json()).tags, [
    { tag: 'a', count: 2 }, { tag: 'b', count: 2 }, { tag: 'c', count: 1 },
  ]);
});

test('/ lists notes with tag links, escaped; ?tag filters', async () => {
  const app = createApp();
  await post(app, { text: '<script>', tags: ['a'] });
  await post(app, { text: 'other', tags: ['b'] });
  const html = await (await call(app, '/')).text();
  assert.ok(html.includes('&lt;script&gt;') && !html.includes('<script>'));
  assert.ok(html.includes('other') && html.includes('href="/?tag=a"'));
  const f = await (await call(app, '/?tag=a')).text();
  assert.ok(f.includes('&lt;script&gt;') && !f.includes('other'));
});
