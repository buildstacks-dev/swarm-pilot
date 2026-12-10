import { test } from 'node:test';
import assert from 'node:assert/strict';
// E5.2 V2: fails on purpose so CI fails once; the next commit removes it.
test('sync check fails on purpose', () => assert.fail('on purpose'));
