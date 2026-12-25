/** Decides what a player owns from the list Google Play returns. */

export interface Entitlements {
  isPro: boolean;
  adsRemoved: boolean;
  /** Launches in a row where Play was reachable but did not list a purchase we had. */
  missedSyncs: number;
}

interface PurchaseRecord {
  productIdentifier?: string;
  purchaseState?: string;
}

/**
 * The billing plugin returns an empty list both for a refund and for a failed query. Taking PRO away on the
 * first empty list would lock out paying players, so it must stay missing this many launches in a row.
 */
export const REVOKE_AFTER_MISSES = 3;

/** Android reports "1" for a completed purchase; anything else is pending. iOS leaves the field out. */
export const isCompleted = (p: PurchaseRecord): boolean => p.purchaseState === undefined || p.purchaseState === '1';

export function resolveEntitlements(
  cached: Entitlements,
  purchases: PurchaseRecord[],
  skus: { pro: string; removeAds: string },
  storeReachable: boolean
): Entitlements {
  const owned = new Set(purchases.filter(isCompleted).map((p) => p.productIdentifier));
  const isPro = owned.has(skus.pro);
  const found = { isPro, adsRemoved: isPro || owned.has(skus.removeAds) };
  const lostSomething = (cached.isPro && !found.isPro) || (cached.adsRemoved && !found.adsRemoved);
  if (!lostSomething) return { ...found, missedSyncs: 0 };

  const missedSyncs = cached.missedSyncs + (storeReachable ? 1 : 0);
  if (missedSyncs >= REVOKE_AFTER_MISSES) return { ...found, missedSyncs: 0 };
  return {
    isPro: cached.isPro || found.isPro,
    adsRemoved: cached.adsRemoved || found.adsRemoved,
    missedSyncs,
  };
}
