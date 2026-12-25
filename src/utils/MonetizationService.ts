/**
 * MonetizationService.ts
 * Unified AdMob (Banner, Interstitial, Rewarded) + Google Play In-App Purchases
 * manager for ArduinoLab 3D using @capacitor-community/admob & @capgo/native-purchases.
 *
 * Uses Google's official AdMob Test IDs by default.
 * Replace AD_CONFIG.android / AD_CONFIG.ios with your real AdMob IDs and set
 * `useTestAds: false` before your production Play Store release.
 */

import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { NativePurchases, PURCHASE_TYPE, type Product } from '@capgo/native-purchases';
import { isCompleted, resolveEntitlements } from './entitlements';

// ---------------------------------------------------------------------------
// 1. AD & IAP CONFIGURATION (Replace Test IDs with Real IDs before release)
// ---------------------------------------------------------------------------

const IS_DEBUG_BUILD = Boolean(
  (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV ||
    (typeof window !== 'undefined' &&
      (window as unknown as { AndroidBuildInfo?: { isDebug?: () => boolean } }).AndroidBuildInfo?.isDebug?.())
);

const TEST_ANDROID_AD_IDS = {
  appId: 'ca-app-pub-3940256099942544~3347511713',
  bannerId: 'ca-app-pub-3940256099942544/6300978111',
  interstitialId: 'ca-app-pub-3940256099942544/1033173712',
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',
};

const PROD_ANDROID_AD_IDS = {
  appId: 'ca-app-pub-1811294933992844~4191289072',
  bannerId: 'ca-app-pub-1811294933992844/5312799051',
  interstitialId: 'ca-app-pub-1811294933992844/2572240592',
  rewardedId: 'ca-app-pub-1811294933992844/9876015542',
};

export const AD_CONFIG = {
  /** Uses Google Test IDs in dev/debug builds and real IDs in production release builds. */
  useTestAds: IS_DEBUG_BUILD,
  /** Minimum gap between interstitial ads (2.5 min keeps retention high & policy clean). */
  interstitialCooldownMs: 150_000,
  /** Never show an interstitial during the first 60s of a session. */
  sessionGraceMs: 60_000,
  /** Cap interstitials per session to protect UX and prevent ad fatigue. */
  maxInterstitialsPerSession: 6,
  /** AdMob preloaded full-screen ads expire after ~60 min; refresh after 55 min. */
  adExpiryMs: 55 * 60 * 1000,
  /** Base retry backoff after a failed load (doubles up to 180s). */
  baseRetryBackoffMs: 15_000,
  maxRetryBackoffMs: 180_000,
  android: IS_DEBUG_BUILD ? TEST_ANDROID_AD_IDS : PROD_ANDROID_AD_IDS,
  ios: {
    appId: 'ca-app-pub-3940256099942544~1458002511',
    bannerId: 'ca-app-pub-3940256099942544/2934735716',
    interstitialId: 'ca-app-pub-3940256099942544/4411468910',
    rewardedId: 'ca-app-pub-3940256099942544/1712485313',
  },
};

export const IAP_SKUS = {
  PRO_UNLOCK: 'arduinolab_pro_unlock',
  REMOVE_ADS: 'arduinolab_remove_ads',
} as const;

export type IapSku = (typeof IAP_SKUS)[keyof typeof IAP_SKUS];

export interface StoreProductInfo {
  id: IapSku;
  title: string;
  description: string;
  priceString: string;
}

export interface MonetizationState {
  isPro: boolean;
  adsRemoved: boolean;
  bannerVisible: boolean;
  bannerHeightPx: number;
  privacyOptionsRequired: boolean;
  proToolsTrialUntil: number;
  sessionUnlockedProjects: string[];
  unlockedHint3Projects: string[];
  products: Record<IapSku, StoreProductInfo>;
  isNative: boolean;
}

const ENTITLEMENTS_KEY = 'arduinolab3d_entitlements_v1';
const PRO_TOOLS_TRIAL_MS = 30 * 60 * 1000; // 30 minutes per rewarded ad

const DEFAULT_PRODUCTS: Record<IapSku, StoreProductInfo> = {
  [IAP_SKUS.PRO_UNLOCK]: {
    id: IAP_SKUS.PRO_UNLOCK,
    title: 'ArduinoLab 3D PRO (Lifetime)',
    description:
      'Unlock all 15+ robotics projects, Rover Arena, Oscilloscope & Multimeter, Step Debugger, X-Ray mode, unlimited hints & zero ads forever.',
    priceString: '₹149 / $2.99',
  },
  [IAP_SKUS.REMOVE_ADS]: {
    id: IAP_SKUS.REMOVE_ADS,
    title: 'Remove Ads Forever',
    description: 'Removes all banner and interstitial ads across the entire app.',
    priceString: '₹79 / $1.49',
  },
};

type StateListener = (state: MonetizationState) => void;

// ---------------------------------------------------------------------------
// 2. MONETIZATION SERVICE SINGLETON
// ---------------------------------------------------------------------------

class MonetizationManager {
  private initialized = false;
  private isPro = false;
  private adsRemoved = false;
  private missedSyncs = 0;
  private bannerVisible = false;
  private bannerHeightPx = 0;
  private bannerLoading = false;
  private bannerCreated = false;
  private bannerPausedByVisibility = false;
  private bannerRetryAfter = 0;
  private privacyOptionsRequired = false;
  private canRequestAds = true;
  private adMobReady = false;
  private sessionStartAt = Date.now();
  private proToolsTrialUntil = 0;
  private sessionUnlockedProjects = new Set<string>();
  private unlockedHint3Projects = new Set<string>();
  private products: Record<IapSku, StoreProductInfo> = { ...DEFAULT_PRODUCTS };

  private lastInterstitialAt = 0;
  private interstitialShownCount = 0;
  private interstitialReady = false;
  private interstitialLoadedAt = 0;
  private interstitialLoading: Promise<void> | null = null;
  private interstitialFailCount = 0;
  private interstitialRetryAfter = 0;

  private rewardedReady = false;
  private rewardedLoadedAt = 0;
  private rewardedLoading: Promise<void> | null = null;
  private rewardedFailCount = 0;
  private rewardedRetryAfter = 0;

  private visibilityBound = false;
  private listeners = new Set<StateListener>();

  constructor() {
    this.loadPersistedEntitlements();
  }

  private isNativePlatform(): boolean {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  private getPlatformAdIds() {
    const platform = Capacitor.getPlatform();
    return platform === 'ios' ? AD_CONFIG.ios : AD_CONFIG.android;
  }

  private loadPersistedEntitlements(): void {
    try {
      const raw = localStorage.getItem(ENTITLEMENTS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      this.isPro = Boolean(parsed.isPro);
      this.adsRemoved = Boolean(parsed.adsRemoved || parsed.isPro);
      this.missedSyncs = Number(parsed.missedSyncs) || 0;
      if (typeof parsed.proToolsTrialUntil === 'number') {
        this.proToolsTrialUntil = parsed.proToolsTrialUntil;
      }
      if (Array.isArray(parsed.unlockedHint3Projects)) {
        this.unlockedHint3Projects = new Set(parsed.unlockedHint3Projects);
      }
      if (Array.isArray(parsed.sessionUnlockedProjects)) {
        this.sessionUnlockedProjects = new Set(parsed.sessionUnlockedProjects);
      }
    } catch {
      // Ignore corrupted local storage
    }
  }

  private saveEntitlements(): void {
    try {
      localStorage.setItem(
        ENTITLEMENTS_KEY,
        JSON.stringify({
          isPro: this.isPro,
          adsRemoved: this.adsRemoved,
          missedSyncs: this.missedSyncs,
          proToolsTrialUntil: this.proToolsTrialUntil,
          unlockedHint3Projects: Array.from(this.unlockedHint3Projects),
          sessionUnlockedProjects: Array.from(this.sessionUnlockedProjects),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  getState(): MonetizationState {
    const adsBlocked = this.adsRemoved || this.isPro;
    const activeBannerHeight = this.bannerVisible && !adsBlocked ? this.bannerHeightPx : 0;
    return {
      isPro: this.isPro,
      adsRemoved: adsBlocked,
      bannerVisible: this.bannerVisible && !adsBlocked,
      bannerHeightPx: activeBannerHeight,
      privacyOptionsRequired: this.privacyOptionsRequired,
      proToolsTrialUntil: this.proToolsTrialUntil,
      sessionUnlockedProjects: Array.from(this.sessionUnlockedProjects),
      unlockedHint3Projects: Array.from(this.unlockedHint3Projects),
      products: this.products,
      isNative: this.isNativePlatform(),
    };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    try {
      const root = document.documentElement;
      const showBannerSpace = snapshot.bannerVisible && snapshot.bannerHeightPx > 0;
      root.style.setProperty(
        '--ad-banner-height',
        showBannerSpace ? `${snapshot.bannerHeightPx}px` : '0px'
      );
      root.style.setProperty('--ad-banner-gap', showBannerSpace ? '6px' : '0px');
      if (showBannerSpace) {
        root.setAttribute('data-ad-banner', 'visible');
      } else {
        root.removeAttribute('data-ad-banner');
      }
    } catch {
      // Ignore outside browser DOM
    }
    this.listeners.forEach((fn) => fn(snapshot));
  }

  // -------------------------------------------------------------------------
  // ENTITLEMENT HELPERS
  // -------------------------------------------------------------------------

  isProjectUnlocked(projectId: string, difficulty: string): boolean {
    if (this.isPro) return true;
    if (difficulty === 'Sandbox' || difficulty === 'Beginner') return true;
    return this.sessionUnlockedProjects.has(projectId);
  }

  hasProToolsAccess(): boolean {
    if (this.isPro) return true;
    return Date.now() < this.proToolsTrialUntil;
  }

  getProToolsTrialRemainingMin(): number {
    if (this.isPro) return Infinity;
    const rem = this.proToolsTrialUntil - Date.now();
    return rem > 0 ? Math.ceil(rem / 60_000) : 0;
  }

  hasHint3Access(projectId: string): boolean {
    if (this.isPro) return true;
    return this.unlockedHint3Projects.has(projectId);
  }

  // -------------------------------------------------------------------------
  // INITIALIZATION (AdMob + Google Play Billing)
  // -------------------------------------------------------------------------

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (!this.isNativePlatform()) {
      this.emit();
      return;
    }

    // 1. Sync Google Play Billing purchases & product catalog
    await this.syncNativePurchases();

    // 2. Gather Google UMP Consent FIRST (required before requesting ads in EEA/UK)
    try {
      let consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
        consent = await AdMob.showConsentForm();
      }
      this.canRequestAds = consent.canRequestAds !== false;
      this.privacyOptionsRequired = consent.privacyOptionsRequirementStatus === 'REQUIRED';
    } catch {
      // Offline or UMP unavailable — allow non-restricted requests gracefully
      this.canRequestAds = true;
    }

    // 3. Initialize AdMob ONLY after consent state is finalized
    if (!this.canRequestAds) {
      this.emit();
      return;
    }

    try {
      await AdMob.initialize({
        initializeForTesting: AD_CONFIG.useTestAds,
      });
      this.adMobReady = true;

      // Banner lifecycle listeners (avoid false visible state & layout jump)
      AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info) => {
        if (typeof info.height === 'number' && info.height > 0) {
          this.bannerLoading = false;
          this.bannerCreated = true;
          this.bannerVisible = true;
          this.bannerHeightPx = info.height;
          this.emit();
        } else if (info.height === 0) {
          this.bannerLoading = false;
          this.bannerVisible = false;
          this.bannerHeightPx = 0;
          this.emit();
        }
      }).catch(() => {});

      AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
        this.bannerLoading = false;
        this.bannerCreated = true;
        this.bannerVisible = true;
        if (this.bannerHeightPx === 0) this.bannerHeightPx = 56;
        this.emit();
      }).catch(() => {});

      AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
        this.bannerLoading = false;
        this.bannerCreated = false;
        this.bannerPausedByVisibility = false;
        this.bannerVisible = false;
        this.bannerHeightPx = 0;
        this.bannerRetryAfter = Date.now() + AD_CONFIG.baseRetryBackoffMs;
        this.emit();
      }).catch(() => {});

      // Interstitial lifecycle listeners (NO blind auto-reload on dismiss!)
      AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        this.interstitialReady = true;
        this.interstitialLoadedAt = Date.now();
        this.interstitialFailCount = 0;
        this.interstitialRetryAfter = 0;
      }).catch(() => {});

      AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
        this.interstitialReady = false;
        this.scheduleInterstitialBackoff();
      }).catch(() => {});

      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        this.interstitialReady = false;
        this.interstitialLoadedAt = 0;
      }).catch(() => {});

      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        this.interstitialReady = false;
        this.interstitialLoadedAt = 0;
      }).catch(() => {});

      // Rewarded lifecycle listeners (NO blind auto-reload on dismiss!)
      AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
        this.rewardedReady = true;
        this.rewardedLoadedAt = Date.now();
        this.rewardedFailCount = 0;
        this.rewardedRetryAfter = 0;
      }).catch(() => {});

      AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
        this.rewardedReady = false;
        this.scheduleRewardedBackoff();
      }).catch(() => {});

      AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
        this.rewardedReady = false;
        this.rewardedLoadedAt = 0;
      }).catch(() => {});

      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        this.rewardedReady = false;
        this.rewardedLoadedAt = 0;
      }).catch(() => {});

      this.bindVisibilityLifecycle();
      // NOTE: Do NOT preload Interstitial or Rewarded on cold start!
      // Loading only on user intent dramatically improves AdMob Show Rate (11–17% -> 55–85%+).
    } catch {
      // Offline or AdMob unavailable
    }

    this.emit();
  }

  private bindVisibilityLifecycle(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    const retryBannerIfMissing = () => {
      if (!this.isNativePlatform() || !this.adMobReady || this.adsRemoved || this.isPro) return;
      if (!this.bannerVisible && !this.bannerLoading && Date.now() >= this.bannerRetryAfter) {
        this.showBanner().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (!this.isNativePlatform() || !this.adMobReady || this.adsRemoved || this.isPro) return;
      if (document.hidden) {
        if (this.bannerVisible || this.bannerCreated) {
          this.bannerPausedByVisibility = true;
          AdMob.hideBanner().catch(() => {});
        }
      } else if (this.bannerPausedByVisibility || this.bannerCreated) {
        this.bannerPausedByVisibility = false;
        // resumeBanner() sets native RelativeLayout back to View.VISIBLE and emits SizeChanged
        AdMob.resumeBanner().catch(() => {
          this.bannerCreated = false;
          retryBannerIfMissing();
        });
      } else {
        retryBannerIfMissing();
      }
    });
    if (typeof window !== 'undefined') {
      window.addEventListener('online', retryBannerIfMissing);
    }
  }

  private scheduleInterstitialBackoff(): void {
    this.interstitialFailCount = Math.min(this.interstitialFailCount + 1, 5);
    const delay = Math.min(
      AD_CONFIG.baseRetryBackoffMs * Math.pow(2, this.interstitialFailCount - 1),
      AD_CONFIG.maxRetryBackoffMs
    );
    this.interstitialRetryAfter = Date.now() + delay;
  }

  private scheduleRewardedBackoff(): void {
    this.rewardedFailCount = Math.min(this.rewardedFailCount + 1, 5);
    const delay = Math.min(
      AD_CONFIG.baseRetryBackoffMs * Math.pow(2, this.rewardedFailCount - 1),
      AD_CONFIG.maxRetryBackoffMs
    );
    this.rewardedRetryAfter = Date.now() + delay;
  }

  /** Opens Google's GDPR/UMP Privacy Options form (required when privacyOptionsRequired is true). */
  async showPrivacyOptionsForm(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isNativePlatform()) {
      return { ok: true };
    }
    try {
      await AdMob.showPrivacyOptionsForm();
      const info = await AdMob.requestConsentInfo();
      this.canRequestAds = info.canRequestAds !== false;
      this.privacyOptionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
      this.emit();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to open privacy preferences.',
      };
    }
  }

  private async syncNativePurchases(): Promise<void> {
    try {
      const { isBillingSupported } = await NativePurchases.isBillingSupported();
      if (!isBillingSupported) return;

      // Fetch real localized prices from Google Play
      const { products } = await NativePurchases.getProducts({
        productIdentifiers: [IAP_SKUS.PRO_UNLOCK, IAP_SKUS.REMOVE_ADS],
        productType: PURCHASE_TYPE.INAPP,
      });

      if (Array.isArray(products)) {
        products.forEach((p: Product) => {
          if (p.identifier === IAP_SKUS.PRO_UNLOCK || p.identifier === IAP_SKUS.REMOVE_ADS) {
            this.products[p.identifier] = {
              id: p.identifier,
              title: p.title || DEFAULT_PRODUCTS[p.identifier].title,
              description: p.description || DEFAULT_PRODUCTS[p.identifier].description,
              priceString: p.priceString || DEFAULT_PRODUCTS[p.identifier].priceString,
            };
          }
        });
      }

      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      // A product list only arrives when Play answered, so an empty purchase list can be trusted a little more.
      this.applyPurchases(purchases ?? [], (products?.length ?? 0) > 0);
    } catch {
      // Play Billing unavailable (e.g. sideloaded or offline without Play Store)
    }
  }

  private applyPurchases(purchases: { productIdentifier?: string; purchaseState?: string }[], storeReachable: boolean): void {
    const next = resolveEntitlements(
      { isPro: this.isPro, adsRemoved: this.adsRemoved, missedSyncs: this.missedSyncs },
      purchases,
      { pro: IAP_SKUS.PRO_UNLOCK, removeAds: IAP_SKUS.REMOVE_ADS },
      storeReachable
    );
    this.isPro = next.isPro;
    this.adsRemoved = next.adsRemoved;
    this.missedSyncs = next.missedSyncs;
    this.saveEntitlements();
  }

  // -------------------------------------------------------------------------
  // BANNER, INTERSTITIAL & REWARDED ADS
  // -------------------------------------------------------------------------

  async showBanner(): Promise<void> {
    if (this.adsRemoved || this.isPro || !this.canRequestAds || !this.adMobReady) return;
    if (!this.isNativePlatform()) return;
    if (this.bannerVisible || this.bannerCreated) {
      this.bannerPausedByVisibility = false;
      try {
        await AdMob.resumeBanner();
        return;
      } catch {
        this.bannerCreated = false;
      }
    }
    if (this.bannerLoading) return;
    this.bannerLoading = true;

    try {
      const ids = this.getPlatformAdIds();
      await AdMob.showBanner({
        adId: ids.bannerId,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: AD_CONFIG.useTestAds,
      });
      this.bannerCreated = true;
      // Actual bannerVisible / bannerHeightPx updates happen inside BannerAdPluginEvents.Loaded
    } catch {
      this.bannerLoading = false;
      this.bannerCreated = false;
      this.bannerVisible = false;
      this.bannerHeightPx = 0;
      this.emit();
    }
  }

  async hideBanner(): Promise<void> {
    if (!this.isNativePlatform()) return;
    try {
      await AdMob.hideBanner();
      this.bannerVisible = false;
      this.emit();
    } catch {
      // Ignore
    }
  }

  async removeBanner(): Promise<void> {
    if (!this.isNativePlatform()) return;
    try {
      await AdMob.removeBanner();
      this.bannerCreated = false;
      this.bannerPausedByVisibility = false;
      this.bannerVisible = false;
      this.bannerHeightPx = 0;
      this.emit();
    } catch {
      // Ignore
    }
  }

  private isInterstitialFresh(): boolean {
    if (!this.interstitialReady) return false;
    if (Date.now() - this.interstitialLoadedAt > AD_CONFIG.adExpiryMs) {
      this.interstitialReady = false;
      this.interstitialLoadedAt = 0;
      return false;
    }
    return true;
  }

  private isInterstitialEligible(): boolean {
    if (this.adsRemoved || this.isPro || !this.canRequestAds || !this.adMobReady) return false;
    if (!this.isNativePlatform()) return false;
    if (this.interstitialShownCount >= AD_CONFIG.maxInterstitialsPerSession) return false;
    const now = Date.now();
    if (now - this.sessionStartAt < AD_CONFIG.sessionGraceMs) return false;
    if (now - this.lastInterstitialAt < AD_CONFIG.interstitialCooldownMs) return false;
    return true;
  }

  /**
   * Call ONLY when the user reaches an engaged moment (e.g. opening Project Hub, Share modal,
   * or starting a quiz) past the grace period & cooldown so the ad is actually shown soon after.
   */
  prepareInterstitialOnIntent(): void {
    if (!this.isInterstitialEligible()) return;
    if (this.isInterstitialFresh() || this.interstitialLoading) return;
    if (Date.now() < this.interstitialRetryAfter) return;
    this.preloadInterstitial().catch(() => {});
  }

  private preloadInterstitial(): Promise<void> {
    if (this.adsRemoved || this.isPro || !this.canRequestAds || !this.adMobReady || !this.isNativePlatform()) {
      return Promise.resolve();
    }
    if (this.interstitialLoading) return this.interstitialLoading;

    this.interstitialLoading = (async () => {
      try {
        const ids = this.getPlatformAdIds();
        await AdMob.prepareInterstitial({
          adId: ids.interstitialId,
          isTesting: AD_CONFIG.useTestAds,
        });
        this.interstitialReady = true;
        this.interstitialLoadedAt = Date.now();
        this.interstitialFailCount = 0;
        this.interstitialRetryAfter = 0;
      } catch {
        this.interstitialReady = false;
        this.scheduleInterstitialBackoff();
      } finally {
        this.interstitialLoading = null;
      }
    })();

    return this.interstitialLoading;
  }

  /**
   * Shows an interstitial ONLY if already loaded, fresh, past grace period & cooldown.
   * Never blocks/delays UI with an on-demand network load (avoids policy-risky late popups).
   */
  async showInterstitialIfReady(): Promise<boolean> {
    if (!this.isInterstitialEligible()) return false;
    if (!this.isInterstitialFresh()) return false;

    try {
      await AdMob.showInterstitial();
      this.lastInterstitialAt = Date.now();
      this.interstitialShownCount++;
      this.interstitialReady = false;
      this.interstitialLoadedAt = 0;
      return true;
    } catch {
      this.interstitialReady = false;
      this.interstitialLoadedAt = 0;
      return false;
    }
  }

  private isRewardedFresh(): boolean {
    if (!this.rewardedReady) return false;
    if (Date.now() - this.rewardedLoadedAt > AD_CONFIG.adExpiryMs) {
      this.rewardedReady = false;
      this.rewardedLoadedAt = 0;
      return false;
    }
    return true;
  }

  /**
   * Call when the user opens a surface with a Rewarded Ad option (Pro/Trial modal, locked project,
   * or Hint 3 gate). Keeps show rate high and ensures instant playback when tapped.
   */
  prepareRewardedOnIntent(): void {
    if (this.isPro || !this.canRequestAds || !this.adMobReady || !this.isNativePlatform()) return;
    if (this.isRewardedFresh() || this.rewardedLoading) return;
    if (Date.now() < this.rewardedRetryAfter) return;
    this.preloadRewarded().catch(() => {});
  }

  private preloadRewarded(): Promise<void> {
    if (!this.canRequestAds || !this.adMobReady || !this.isNativePlatform()) {
      return Promise.resolve();
    }
    if (this.rewardedLoading) return this.rewardedLoading;

    this.rewardedLoading = (async () => {
      try {
        const ids = this.getPlatformAdIds();
        await AdMob.prepareRewardVideoAd({
          adId: ids.rewardedId,
          isTesting: AD_CONFIG.useTestAds,
        });
        this.rewardedReady = true;
        this.rewardedLoadedAt = Date.now();
        this.rewardedFailCount = 0;
        this.rewardedRetryAfter = 0;
      } catch {
        this.rewardedReady = false;
        this.scheduleRewardedBackoff();
      } finally {
        this.rewardedLoading = null;
      }
    })();

    return this.rewardedLoading;
  }

  /**
   * Shows a Rewarded Video Ad and resolves `true` if the user earned the reward.
   * In web preview mode, simulates a quick reward grant so flows can be tested.
   */
  async showRewardedAd(): Promise<{ rewarded: boolean; error?: string }> {
    if (this.isPro) {
      return { rewarded: true };
    }

    if (!this.isNativePlatform()) {
      // Browser/Web dev preview simulation
      return { rewarded: true };
    }

    if (!this.canRequestAds || !this.adMobReady) {
      return {
        rewarded: false,
        error: 'Ads are unavailable right now. Please check your internet or privacy settings.',
      };
    }

    try {
      if (!this.isRewardedFresh()) {
        await this.preloadRewarded();
      }
      if (!this.rewardedReady) {
        return {
          rewarded: false,
          error: 'Ad is loading slowly or unavailable right now. Please try again in a moment.',
        };
      }
      const rewardItem = await AdMob.showRewardVideoAd();
      this.rewardedReady = false;
      this.rewardedLoadedAt = 0;
      return { rewarded: Boolean(rewardItem) };
    } catch (err) {
      this.rewardedReady = false;
      this.rewardedLoadedAt = 0;
      return {
        rewarded: false,
        error: err instanceof Error ? err.message : 'Ad unavailable right now. Check internet connection.',
      };
    }
  }

  // -------------------------------------------------------------------------
  // REWARD ACTIONS
  // -------------------------------------------------------------------------

  async unlockProjectWithAd(projectId: string): Promise<{ ok: boolean; error?: string }> {
    const res = await this.showRewardedAd();
    if (!res.rewarded) return { ok: false, error: res.error };
    this.sessionUnlockedProjects.add(projectId);
    this.saveEntitlements();
    this.emit();
    return { ok: true };
  }

  async unlockProToolsTrialWithAd(): Promise<{ ok: boolean; error?: string }> {
    const res = await this.showRewardedAd();
    if (!res.rewarded) return { ok: false, error: res.error };
    this.proToolsTrialUntil = Date.now() + PRO_TOOLS_TRIAL_MS;
    this.saveEntitlements();
    this.emit();
    return { ok: true };
  }

  async unlockHint3WithAd(projectId: string): Promise<{ ok: boolean; error?: string }> {
    const res = await this.showRewardedAd();
    if (!res.rewarded) return { ok: false, error: res.error };
    this.unlockedHint3Projects.add(projectId);
    this.saveEntitlements();
    this.emit();
    return { ok: true };
  }

  // -------------------------------------------------------------------------
  // IN-APP PURCHASES (Google Play Billing)
  // -------------------------------------------------------------------------

  async purchaseProduct(sku: IapSku): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
    if (!this.isNativePlatform()) {
      // Browser preview: grant entitlement locally so UI/UX can be tested end-to-end
      this.applyPurchaseEntitlement(sku);
      return { ok: true };
    }

    try {
      const tx = await NativePurchases.purchaseProduct({
        productIdentifier: sku,
        productType: PURCHASE_TYPE.INAPP,
        quantity: 1,
        autoAcknowledgePurchases: true,
      });
      if (tx?.productIdentifier && !isCompleted(tx)) {
        return { ok: false, error: 'Payment is pending. It unlocks after the payment completes and you reopen the app.' };
      }
      if (tx && tx.productIdentifier) {
        this.applyPurchaseEntitlement(sku);
        return { ok: true };
      }
      return { ok: false, error: 'Purchase could not be verified.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/cancel/i.test(msg)) {
        return { ok: false, cancelled: true };
      }
      return { ok: false, error: msg || 'Purchase failed. Please try again.' };
    }
  }

  async restorePurchases(): Promise<{ ok: boolean; restoredCount: number; error?: string }> {
    if (!this.isNativePlatform()) {
      this.loadPersistedEntitlements();
      this.emit();
      return { ok: true, restoredCount: this.isPro ? 1 : this.adsRemoved ? 1 : 0 };
    }

    try {
      await NativePurchases.restorePurchases();
      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      const owned = (purchases ?? []).filter(isCompleted);
      // Restoring only ever adds: a refund is noticed by the check at launch.
      this.applyPurchases(owned, false);
      const count = owned.filter((tx) => Object.values<string>(IAP_SKUS).includes(tx.productIdentifier)).length;
      if (this.adsRemoved || this.isPro) {
        await this.removeBanner();
      }
      this.emit();
      return { ok: true, restoredCount: count };
    } catch (err) {
      return {
        ok: false,
        restoredCount: 0,
        error: err instanceof Error ? err.message : 'Unable to restore purchases.',
      };
    }
  }

  private applyPurchaseEntitlement(sku: IapSku): void {
    if (sku === IAP_SKUS.PRO_UNLOCK) {
      this.isPro = true;
      this.adsRemoved = true;
    } else if (sku === IAP_SKUS.REMOVE_ADS) {
      this.adsRemoved = true;
    }
    this.saveEntitlements();
    this.removeBanner();
    this.emit();
  }
}

export const monetizationService = new MonetizationManager();
