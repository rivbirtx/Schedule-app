import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pixelCozyRoom } from '../../src/components/cozy-room.js';

test('Pixel Cozy Room punya layer terpisah untuk jendela, monitor, dan uap kopi', () => {
  const out = pixelCozyRoom().toString();
  for (const layer of ['back', 'window', 'front', 'monitor', 'steam']) {
    assert.ok(out.includes(`cozy__layer--${layer}`), `layer ${layer} hilang`);
  }
  assert.ok(out.includes('cz-rain'));
  assert.ok(out.includes('cz-steam'));
  assert.ok(out.includes('cz-eyes-blink'));
});

test('markup deterministik (render ulang menghasilkan HTML yang sama)', () => {
  assert.equal(pixelCozyRoom().toString(), pixelCozyRoom().toString());
});

test('dekoratif: ada label aksesibilitas, bukan panel, dan tidak memakai data task', () => {
  const out = pixelCozyRoom().toString();
  assert.ok(out.includes('role="img"'));
  assert.ok(out.includes('aria-hidden="true"'));
  assert.ok(!out.includes('px-panel'), 'ruangan dipasang di dalam panel agenda, bukan panel sendiri');
});
