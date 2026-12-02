import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildClubEmail } from './clubEmailTemplate';

describe('club email content', () => {
  test('preserves Vietnamese content and line breaks', () => {
    assert.ok(buildClubEmail('Thông báo CLB\n\nHẹn gặp bạn!').includes('Thông báo CLB<br><br>Hẹn gặp bạn!'));
  });
  test('treats entered HTML as text rather than executable markup', () => {
    const result = buildClubEmail('<script>alert("x")</script> & <img src=x>');
    assert.ok(result.includes('&lt;script&gt;'));
    assert.ok(!result.includes('<script>'));
    assert.ok(!result.includes('<img src=x>'));
    assert.ok(result.includes('&amp;'));
  });
});