/**
 * ProUpgradeModal.tsx
 * ArduinoLab 3D PRO Store & Rewarded Trial Modal.
 * Supports:
 * - Lifetime PRO Unlock (arduinolab_pro_unlock): All 9+ projects, Pro Tools, Zero Ads
 * - Remove Ads Only (arduinolab_remove_ads): Removes Banner & Interstitial ads
 * - Optional Rewarded Ad action (unlock a locked project or 30-min Pro Tools trial)
 * - Restore Purchases button (Google Play Billing)
 */

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Cpu,
  Crown,
  Eye,
  Play,
  RefreshCw,
  ShieldOff,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  IAP_SKUS,
  IapSku,
  MonetizationState,
  monetizationService,
} from '../utils/MonetizationService';
import { NativeBridge } from '../utils/NativeBridge';
import { audioSynth } from '../engine/AudioSynth';
import { t } from '../i18n';

export interface RewardGateContext {
  kind: 'project' | 'pro-tools' | 'hint3';
  projectId?: string;
  title: string;
  subtitle: string;
  onUnlocked?: () => void;
}

interface ProUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  monetization: MonetizationState;
  gateContext?: RewardGateContext | null;
}

const PRO_FEATURES = [
  {
    icon: Bot,
    label: 'All 15+ Robotics Projects & 3D Rover Arena',
    detail: 'Parking Radar, Barrier Gate, Obstacle Rover, Weather Station & more',
  },
  {
    icon: Activity,
    label: 'Live Oscilloscope & Virtual Multimeter',
    detail: 'Probe pins for DC voltage, continuity & live PWM waveforms',
  },
  {
    icon: Cpu,
    label: 'Step-by-Step C++ Debugger & Breakpoints',
    detail: 'Pause execution, inspect variables & step line-by-line',
  },
  {
    icon: Eye,
    label: 'X-Ray Breadboard & Unlimited Hints / Auto-Wire',
    detail: 'Inspect internal rail continuity + full C++ skeleton hints',
  },
  {
    icon: ShieldOff,
    label: 'Zero Ads Forever',
    detail: 'No banners, no interstitials, no ad gates — 100% distraction-free',
  },
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  onClose,
  monetization,
  gateContext,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Just-in-time rewarded preload ONLY when user opens the gate modal (boosts AdMob Show Rate)
  useEffect(() => {
    if (open && gateContext && !monetization.isPro) {
      monetizationService.prepareRewardedOnIntent();
    }
  }, [open, gateContext, monetization.isPro]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        NativeBridge.hapticLight();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const proProduct = monetization.products[IAP_SKUS.PRO_UNLOCK];
  const removeAdsProduct = monetization.products[IAP_SKUS.REMOVE_ADS];

  const handlePurchase = async (sku: IapSku) => {
    NativeBridge.hapticLight();
    setStatusMsg(null);
    setBusyAction(sku);
    const res = await monetizationService.purchaseProduct(sku);
    setBusyAction(null);

    if (res.ok) {
      audioSynth.playSuccessChime();
      NativeBridge.hapticHeavy();
      setStatusMsg({
        type: 'ok',
        text: sku === IAP_SKUS.PRO_UNLOCK ? t('ArduinoLab 3D PRO unlocked! Enjoy all projects, tools & zero ads.') : t('Ads removed forever! Thank you for supporting ArduinoLab 3D.'),
      });
      if (gateContext?.onUnlocked) {
        setTimeout(() => {
          gateContext.onUnlocked?.();
          onClose();
        }, 700);
      }
    } else if (!res.cancelled) {
      setStatusMsg({
        type: 'err',
        text: res.error || 'Purchase could not be completed.',
      });
    }
  };

  const handleRestore = async () => {
    NativeBridge.hapticLight();
    setStatusMsg(null);
    setBusyAction('restore');
    const res = await monetizationService.restorePurchases();
    setBusyAction(null);

    if (res.ok) {
      if (res.restoredCount > 0) {
        NativeBridge.hapticMedium();
        setStatusMsg({ type: 'ok', text: t('Previous purchases restored successfully!') });
      } else {
        setStatusMsg({ type: 'err', text: t('No previous purchases found for this Google account.') });
      }
    } else {
      setStatusMsg({ type: 'err', text: res.error || 'Could not restore purchases.' });
    }
  };

  const handleWatchRewarded = async () => {
    if (!gateContext) return;
    NativeBridge.hapticLight();
    setStatusMsg(null);
    setBusyAction('reward');

    let res: { ok: boolean; error?: string };
    if (gateContext.kind === 'project' && gateContext.projectId) {
      res = await monetizationService.unlockProjectWithAd(gateContext.projectId);
    } else if (gateContext.kind === 'hint3' && gateContext.projectId) {
      res = await monetizationService.unlockHint3WithAd(gateContext.projectId);
    } else {
      res = await monetizationService.unlockProToolsTrialWithAd();
    }

    setBusyAction(null);
    if (res.ok) {
      NativeBridge.hapticMedium();
      audioSynth.playSuccessChime();
      gateContext.onUnlocked?.();
      onClose();
    } else {
      setStatusMsg({
        type: 'err',
        text: res.error || 'Rewarded ad is not ready yet. Please try again in a moment.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-3 safe-top modal-safe-bottom md:backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('ArduinoLab 3D PRO Store')}
    >
      <div className="relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 shadow-2xl shadow-amber-500/10">
        {/* Top Glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-amber-400/15 blur-3xl" />

        {/* Header */}
        <div className="relative flex items-center justify-between border-b border-slate-800/80 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-gradient-to-br from-amber-500/25 to-orange-500/20 text-amber-300 shadow-inner">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-white">{'ArduinoLab 3D PRO'}</h2>
                {monetization.isPro && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">{t('Active')}</span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">{t('One-time upgrade • No subscription • Lifetime access')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticLight();
              onClose();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-800/70 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label={t('Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {/* Optional Gate Context Banner + Watch Ad option */}
          {gateContext && !monetization.isPro && (
            <div className="rounded-xl border border-cyan-500/35 bg-gradient-to-r from-cyan-500/12 to-teal-500/10 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-cyan-200">{gateContext.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">{gateContext.subtitle}</p>
                </div>
                <Wrench className="h-4 w-4 shrink-0 text-cyan-400" />
              </div>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleWatchRewarded}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/30 active:scale-[0.99] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {busyAction === 'reward' ? t('Loading Rewarded Ad...') : gateContext.kind === 'project' ? t('Watch Short Ad to Unlock This Project (Free)') : gateContext.kind === 'hint3' ? t('Watch Short Ad to Unlock C++ Hint (Free)') : t('Watch Short Ad for 30-Min Pro Tools Trial')}
              </button>
            </div>
          )}

          {/* Status message */}
          {statusMsg && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                statusMsg.type === 'ok'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {/* Feature List */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t('Everything Included in PRO')}</p>
            <div className="space-y-2">
              {PRO_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.label} className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-100">{t(feat.label)}</p>
                      <p className="text-[11px] leading-snug text-slate-400">{t(feat.detail)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Purchase Options */}
          <div className="space-y-2.5">
            {/* Primary PRO Bundle */}
            <div className="relative overflow-hidden rounded-xl border border-amber-400/55 bg-gradient-to-br from-amber-500/15 via-slate-900 to-orange-500/10 p-3.5 shadow-lg shadow-amber-500/10">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                    <Sparkles className="h-2.5 w-2.5" />{' '}{t('Best Value')}</span>
                  <h3 className="mt-1.5 text-sm font-bold text-white">{proProduct.title}</h3>
                </div>
                <div className="text-right">
                  <p className="text-base font-extrabold text-amber-300">
                    {proProduct.priceString}
                  </p>
                  <p className="text-[10px] text-slate-400">{t('One-time')}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={monetization.isPro || busyAction !== null}
                onClick={() => handlePurchase(IAP_SKUS.PRO_UNLOCK)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
              >
                {monetization.isPro ? (
                  <>
                    <Check className="h-4 w-4" />{' '}{t('PRO Unlocked')}</>
                ) : busyAction === IAP_SKUS.PRO_UNLOCK ? (
                  'Processing Google Play...'
                ) : (
                  <>
                    <Crown className="h-4 w-4" />{' '}{t('Upgrade to PRO Forever')}</>
                )}
              </button>
            </div>

            {/* Secondary Remove Ads Only */}
            {!monetization.isPro && (
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-100">{removeAdsProduct.title}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {removeAdsProduct.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={monetization.adsRemoved || busyAction !== null}
                    onClick={() => handlePurchase(IAP_SKUS.REMOVE_ADS)}
                    className="shrink-0 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-60"
                  >
                    {monetization.adsRemoved ? t('Owned') : busyAction === IAP_SKUS.REMOVE_ADS ? '...' : removeAdsProduct.priceString}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-950/90 px-4 py-2.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleRestore}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 transition hover:text-cyan-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${busyAction === 'restore' ? 'animate-spin' : ''}`} />{t('Restore Purchases')}</button>
          <div className="flex items-center gap-3">
            {monetization.privacyOptionsRequired && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => monetizationService.showPrivacyOptionsForm().catch(() => {})}
                className="text-[10px] font-semibold text-slate-400 underline underline-offset-2 transition hover:text-cyan-300 disabled:opacity-50"
              >{t('Privacy Choices')}</button>
            )}
            <span className="text-[10px] text-slate-500">
              {monetization.isNative ? t('Google Play Billing') : t('Web Preview Mode')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
