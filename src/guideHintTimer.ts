import { useEffect, useState } from 'react';
import { readJSON, writeJSON } from './localStore';
import { ONBOARDING_STORAGE_KEY, shouldShowOnboardingHint } from './onboarding';

export const GUIDE_HINT_DURATION = 120_000;

/** Start on first display, not on arrival at an unrelated deep link. */
export function guideHintDeadline(storage: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()): number {
  const record = readJSON<{ dismissedAt?: string; hintExpiresAt?: number }>(ONBOARDING_STORAGE_KEY, {}, storage);
  if (typeof record.dismissedAt === 'string') return 0;
  const deadline = record.hintExpiresAt;
  if (typeof deadline === 'number' && Number.isFinite(deadline) && deadline > 0 && deadline <= now + GUIDE_HINT_DURATION) {
    return deadline;
  }
  const hintExpiresAt = now + GUIDE_HINT_DURATION;
  writeJSON(ONBOARDING_STORAGE_KEY, { ...record, hintExpiresAt }, storage);
  return hintExpiresAt;
}

export function guideHintFraction(deadline: number, now = Date.now()): number {
  return Math.max(0, Math.min(1, (deadline - now) / GUIDE_HINT_DURATION));
}

export function useGuideHintDeadline(visible: boolean, onExpire: () => void): number | null {
  const [deadline, setDeadline] = useState<number | null>(null);
  useEffect(() => {
    if (!visible || deadline !== null) return;
    try {
      setDeadline(guideHintDeadline(window.localStorage));
    } catch {
      // Some browsers deny even accessing localStorage. Keep this visit timed.
      setDeadline(Date.now() + GUIDE_HINT_DURATION);
    }
  }, [visible, deadline]);

  useEffect(() => {
    if (!visible || deadline === null) return;
    const checkExpiry = () => {
      if (Date.now() >= deadline || !shouldShowOnboardingHint()) onExpire();
    };
    const timer = window.setTimeout(onExpire, Math.max(0, deadline - Date.now()));
    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pageshow', checkExpiry);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkExpiry);
      window.removeEventListener('pageshow', checkExpiry);
    };
  }, [deadline, visible, onExpire]);
  return visible && deadline !== null && deadline > Date.now() ? deadline : null;
}
