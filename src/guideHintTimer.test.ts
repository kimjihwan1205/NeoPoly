import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guideHintDeadline, guideHintFraction } from './guideHintTimer';
import { ONBOARDING_STORAGE_KEY, markOnboardingHintDismissed } from './onboarding';

function memoryStorage(record?: object) {
  const data = new Map<string, string>();
  if (record) data.set(ONBOARDING_STORAGE_KEY, JSON.stringify(record));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

test('first display starts a single two-minute countdown, including older undismissed visits', () => {
  const storage = memoryStorage({ visited: true });
  const start = Date.parse('2026-12-01T00:00:00Z');
  const deadline = guideHintDeadline(storage, start);
  assert.equal(deadline, start + 120_000);
  assert.equal(guideHintFraction(deadline, start), 1);
  assert.equal(guideHintDeadline(storage, start + 60_000), deadline);
  assert.equal(guideHintFraction(deadline, start + 60_000), 0.5);
  assert.equal(guideHintFraction(deadline, start + 120_000), 0);
  assert.equal(guideHintDeadline(storage, start + 150_000), deadline);
  assert.equal(guideHintFraction(deadline, start + 150_000), 0);
});

test('opening or dismissing the guide prevents any new countdown', () => {
  const storage = memoryStorage();
  markOnboardingHintDismissed(storage);
  const old = storage.getItem(ONBOARDING_STORAGE_KEY);
  assert.equal(guideHintDeadline(storage), 0);
  assert.equal(storage.getItem(ONBOARDING_STORAGE_KEY), old);
});

test('invalid deadlines and unavailable storage still give a bounded timer', () => {
  const blocked = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  assert.equal(guideHintDeadline(blocked, 1_000), 121_000);
  assert.equal(guideHintDeadline(memoryStorage({ hintExpiresAt: 'invalid' }), 1_000), 121_000);
  assert.equal(guideHintDeadline(memoryStorage({ hintExpiresAt: 999_999 }), 1_000), 121_000);
});
