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
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { NativePurchases, PURCHASE_TYPE, type Product } from '@capgo/native-purchases';

// ---------------------------------------------------------------------------
// 1. AD & IAP CONFIGURATION (Replace Test IDs with Real IDs before release)
// ---------------------------------------------------------------------------

const IS_DEBUG_BUILD = Boolean(
  (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV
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
  interstitialCooldownMs: 90_000, // 90s minimum gap between interstitials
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
      'Unlock all 9+ robotics projects, Rover Arena, Oscilloscope & Multimeter, Step Debugger, X-Ray mode, unlimited hints & zero ads forever.',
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
  private bannerVisible = false;
  private bannerHeightPx = 0;
  private proToolsTrialUntil = 0;
  private sessionUnlockedProjects = new Set<string>();
  private unlockedHint3Projects = new Set<string>();
  private products: Record<IapSku, StoreProductInfo> = { ...DEFAULT_PRODUCTS };
  private lastInterstitialAt = 0;
  private interstitialReady = false;
  private rewardedReady = false;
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
    return {
      isPro: this.isPro,
      adsRemoved: this.adsRemoved || this.isPro,
      bannerVisible: this.bannerVisible && !(this.adsRemoved || this.isPro),
      bannerHeightPx: this.bannerVisible && !(this.adsRemoved || this.isPro) ? this.bannerHeightPx : 0,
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

    // 2. Initialize AdMob (skip if ads are already removed, though rewarded still works if needed)
    try {
      await AdMob.initialize({
        initializeForTesting: AD_CONFIG.useTestAds,
      });

      // Request UMP consent if applicable (safe no-op outside EEA/UK)
      try {
        const consent = await AdMob.requestConsentInfo();
        if (consent.isConsentFormAvailable && consent.status === 'REQUIRED') {
          await AdMob.showConsentForm();
        }
      } catch {
        // Consent form unavailable or offline
      }

      // Listen for banner size changes to adjust HUD padding cleanly
      AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info) => {
        this.bannerHeightPx = info.height || 52;
        this.emit();
      }).catch(() => {});

      AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
        this.bannerVisible = true;
        if (this.bannerHeightPx === 0) this.bannerHeightPx = 52;
        this.emit();
      }).catch(() => {});

      AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        this.interstitialReady = true;
      }).catch(() => {});

      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        this.interstitialReady = false;
        this.preloadInterstitial();
      }).catch(() => {});

      AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
        this.rewardedReady = true;
      }).catch(() => {});

      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        this.rewardedReady = false;
        this.preloadRewarded();
      }).catch(() => {});

      if (!this.adsRemoved && !this.isPro) {
        await this.preloadInterstitial();
      }
      await this.preloadRewarded();
    } catch {
      // Offline or AdMob unavailable
    }

    this.emit();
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

      // Restore any active non-consumable entitlements
      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      if (Array.isArray(purchases)) {
        for (const tx of purchases) {
          if (tx.productIdentifier === IAP_SKUS.PRO_UNLOCK) {
            this.isPro = true;
            this.adsRemoved = true;
          } else if (tx.productIdentifier === IAP_SKUS.REMOVE_ADS) {
            this.adsRemoved = true;
          }
        }
        this.saveEntitlements();
      }
    } catch {
      // Play Billing unavailable (e.g. sideloaded or offline without Play Store)
    }
  }

  // -------------------------------------------------------------------------
  // BANNER, INTERSTITIAL & REWARDED ADS
  // -------------------------------------------------------------------------

  async showBanner(): Promise<void> {
    if (this.adsRemoved || this.isPro) return;
    if (!this.isNativePlatform()) return;
    if (this.bannerVisible) {
      try {
        await AdMob.resumeBanner();
      } catch {
        // Ignore
      }
      return;
    }

    try {
      const ids = this.getPlatformAdIds();
      await AdMob.showBanner({
        adId: ids.bannerId,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: AD_CONFIG.useTestAds,
      });
      this.bannerVisible = true;
      if (this.bannerHeightPx === 0) this.bannerHeightPx = 52;
      this.emit();
    } catch {
      // Offline or failed to load banner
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
      this.bannerVisible = false;
      this.bannerHeightPx = 0;
      this.emit();
    } catch {
      // Ignore
    }
  }

  private async preloadInterstitial(): Promise<void> {
    if (this.adsRemoved || this.isPro || !this.isNativePlatform()) return;
    try {
      const ids = this.getPlatformAdIds();
      await AdMob.prepareInterstitial({
        adId: ids.interstitialId,
        isTesting: AD_CONFIG.useTestAds,
      });
      this.interstitialReady = true;
    } catch {
      this.interstitialReady = false;
    }
  }

  /**
   * Shows an interstitial ad if user is not Pro/Ads-Removed and 90s cooldown has elapsed.
   * Safe to call at natural transition points (e.g. after quiz, after export, switching projects).
   */
  async showInterstitialIfReady(): Promise<boolean> {
    if (this.adsRemoved || this.isPro) return false;
    const now = Date.now();
    if (now - this.lastInterstitialAt < AD_CONFIG.interstitialCooldownMs) {
      return false;
    }

    if (!this.isNativePlatform()) {
      return false;
    }

    try {
      if (!this.interstitialReady) {
        await this.preloadInterstitial();
      }
      await AdMob.showInterstitial();
      this.lastInterstitialAt = Date.now();
      this.interstitialReady = false;
      return true;
    } catch {
      return false;
    }
  }

  private async preloadRewarded(): Promise<void> {
    if (!this.isNativePlatform()) return;
    try {
      const ids = this.getPlatformAdIds();
      await AdMob.prepareRewardVideoAd({
        adId: ids.rewardedId,
        isTesting: AD_CONFIG.useTestAds,
      });
      this.rewardedReady = true;
    } catch {
      this.rewardedReady = false;
    }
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

    try {
      if (!this.rewardedReady) {
        await this.preloadRewarded();
      }
      const rewardItem = await AdMob.showRewardVideoAd();
      this.rewardedReady = false;
      this.preloadRewarded();
      return { rewarded: Boolean(rewardItem) };
    } catch (err) {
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
      let count = 0;
      if (Array.isArray(purchases)) {
        for (const tx of purchases) {
          if (tx.productIdentifier === IAP_SKUS.PRO_UNLOCK) {
            this.isPro = true;
            this.adsRemoved = true;
            count++;
          } else if (tx.productIdentifier === IAP_SKUS.REMOVE_ADS) {
            this.adsRemoved = true;
            count++;
          }
        }
      }
      if (this.adsRemoved || this.isPro) {
        await this.removeBanner();
      }
      this.saveEntitlements();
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
