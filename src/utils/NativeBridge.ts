/**
 * NativeBridge.ts
 * Safe Capacitor native wrapper for Android (Haptics, StatusBar, Hardware Back Button).
 * Gracefully no-ops on Web/browser environments.
 */

import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

const isNative = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const NativeBridge = {
  /** True when running inside Capacitor native shell (Android/iOS). */
  isNativePlatform(): boolean {
    return isNative();
  },

  /** Light haptic tap — pin tap, UI toggle, tab switch. */
  hapticLight(): void {
    if (isNative()) {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  },

  /** Medium haptic thud — wire snap, push-button press, component placement. */
  hapticMedium(): void {
    if (isNative()) {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(22);
    }
  },

  /** Heavy haptic impact — LED overcurrent POP explosion & Challenge 3-Star Victory. */
  hapticHeavy(): void {
    if (isNative()) {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([45, 30, 60]);
    }
  },

  /** Configure dark translucent status bar (#020617 with light icons) on startup. */
  async configureStatusBar(): Promise<void> {
    if (!isNative()) return;
    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
    } catch {
      // Ignore on unsupported OS versions
    }
    try {
      await StatusBar.setBackgroundColor({ color: '#020617' });
    } catch {
      // Ignore
    }
    try {
      // Style.Dark = light text/icons for dark backgrounds
      await StatusBar.setStyle({ style: Style.Dark });
    } catch {
      // Ignore
    }
  },

  /**
   * Register Android hardware Back button handler.
   * Priority:
   *  1. Close open modals or drawer
   *  2. Cancel pending wire
   *  3. Double-tap at root to exit app
   */
  registerBackButtonHandler(onBack: () => boolean | void): () => void {
    if (!isNative()) return () => {};

    let handle: PluginListenerHandle | null = null;
    let disposed = false;

    CapApp.addListener('backButton', () => {
      const handled = onBack();
      if (handled === false) {
        CapApp.exitApp().catch(() => {});
      }
    })
      .then((h) => {
        if (disposed) {
          h.remove().catch(() => {});
        } else {
          handle = h;
        }
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (handle) {
        handle.remove().catch(() => {});
        handle = null;
      }
    };
  },

  /** Exit the native Android app. */
  exitApp(): void {
    if (!isNative()) return;
    CapApp.exitApp().catch(() => {});
  },
};
