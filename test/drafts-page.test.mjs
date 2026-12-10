import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request('http://x' + path, init));
const post = (app, body) => call(app, '/api/notes', { method: 'POST', body: JSON.stringify(body) });

test('a draft is hidden from / and /?tag= until published', async () => {
  const app = createApp();
  await post(app, { text: 'secret draft', tags: ['wip'], draft: true });
  for (const path of ['/', '/?tag=wip']) {
    assert.ok(!(await (await call(app, path)).text()).includes('secret draft'));
  }
  assert.equal((await call(app, '/api/notes/1/publish', { method: 'POST' })).status, 200);
  for (const path of ['/', '/?tag=wip']) {
    assert.ok((await (await call(app, path)).text()).includes('secret draft'));
  }
});

test('a note created without draft appears on / right away', async () => {
  const app = createApp();
  await post(app, { text: 'plain note', tags: ['a'] });
  assert.ok((await (await call(app, '/')).text()).includes('plain note'));
  assert.ok((await (await call(app, '/?tag=a')).text()).includes('plain note'));
});
