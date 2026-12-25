import { expect, it } from 'vitest';
import { Entitlements, resolveEntitlements, REVOKE_AFTER_MISSES } from '../src/utils/entitlements';

const skus = { pro: 'pro', removeAds: 'ads' };
const none: Entitlements = { isPro: false, adsRemoved: false, missedSyncs: 0 };
const pro: Entitlements = { isPro: true, adsRemoved: true, missedSyncs: 0 };
const buy = (productIdentifier: string, purchaseState?: string) => ({ productIdentifier, purchaseState });

it('unlocks completed purchases only', () => {
  expect(resolveEntitlements(none, [buy('pro', '1')], skus, true)).toEqual(pro);
  expect(resolveEntitlements(none, [buy('ads')], skus, true)).toEqual({ ...none, adsRemoved: true });
  expect(resolveEntitlements(none, [buy('pro', '2')], skus, true)).toEqual(none);
});

it('turns PRO off after a refund, but only after several launches', () => {
  let state = pro;
  for (let i = 1; i < REVOKE_AFTER_MISSES; i++) {
    state = resolveEntitlements(state, [], skus, true);
    expect(state).toEqual({ ...pro, missedSyncs: i });
  }
  expect(resolveEntitlements(state, [], skus, true)).toEqual(none);
});

it('keeps Remove Ads when only PRO was refunded', () => {
  expect(resolveEntitlements({ ...pro, missedSyncs: 2 }, [buy('ads', '1')], skus, true)).toEqual({ ...none, adsRemoved: true });
});

it('never takes PRO away while the store is unreachable, and a hit resets the count', () => {
  let state = pro;
  for (let i = 0; i < 10; i++) state = resolveEntitlements(state, [], skus, false);
  expect(state).toEqual(pro);
  expect(resolveEntitlements({ ...pro, missedSyncs: 2 }, [buy('pro', '1')], skus, true)).toEqual(pro);
});
