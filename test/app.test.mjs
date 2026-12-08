import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

const call = (app, path, init) => app(new Request(`http://x${path}`, init));

test('health', async () => {
  assert.deepEqual(await (await call(createApp(), '/api/health')).json(), { ok: true });
});

test('add and list notes', async () => {
  const app = createApp();
  const r = await call(app, '/api/notes', { method: 'POST', body: JSON.stringify({ text: ' hello ' }) });
  assert.equal(r.status, 201);
  const { notes } = await (await call(app, '/api/notes')).json();
  assert.equal(notes[0].text, 'hello');
});

test('an empty note is refused', async () => {
  const r = await call(createApp(), '/api/notes', { method: 'POST', body: '{}' });
  assert.equal(r.status, 400);
});
