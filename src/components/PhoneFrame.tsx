/** Shows the app inside a phone frame on desktop browsers. It never unmounts its children, so WebGL survives. */

import { ReactNode, useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { NativeBridge } from '../utils/NativeBridge';

interface PhoneFrameProps {
  shake: boolean;
  /** While a modal is open, Escape belongs to the modal. */
  modalOpen: boolean;
  children: ReactNode;
}

export function PhoneFrame({ shake, modalOpen, children }: PhoneFrameProps) {
  const [fullscreenPreview, setFullscreenPreview] = useState<boolean>(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !NativeBridge.isNativePlatform() && window.innerWidth >= 640;
  });
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  useEffect(() => {
    if (NativeBridge.isNativePlatform()) return;
    const onResize = () => setIsDesktopViewport(window.innerWidth >= 640);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalOpenRef.current) return;
        setFullscreenPreview(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const showPhoneFrame = isDesktopViewport && !fullscreenPreview;

  return (
    <div
      className={
        showPhoneFrame
          ? 'studio-backdrop relative w-screen h-[100dvh] flex items-center justify-center p-4 overflow-hidden'
          : 'relative w-screen h-[100dvh] overflow-hidden bg-slate-950'
      }
    >
      {/* Stable Phone Frame Wrapper (never unmounts <main> or WebGL canvas!) */}
      <div
        className={
          showPhoneFrame
            ? 'relative aspect-[9/16] h-[min(94dvh,860px)] max-w-[calc(100vw-24px)] rounded-[46px] p-[9px] bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_50px_rgba(0,151,157,0.18)] border border-slate-600/60'
            : 'relative w-full h-full'
        }
      >
        {showPhoneFrame && (
          <>
            <div className="absolute -left-[3px] top-28 w-[3px] h-10 rounded-l bg-slate-600" />
            <div className="absolute -left-[3px] top-42 w-[3px] h-14 rounded-l bg-slate-600" />
            <div className="absolute -right-[3px] top-36 w-[3px] h-16 rounded-r bg-slate-600" />
          </>
        )}

        <div
          className={
            showPhoneFrame
              ? 'relative w-full h-full rounded-[38px] overflow-hidden bg-slate-950 ring-1 ring-black'
              : 'relative w-full h-full'
          }
        >
          {showPhoneFrame && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-50 w-24 h-5 rounded-full bg-black border border-slate-800/80 flex items-center justify-end px-2 shadow-md">
              <span className="w-2 h-2 rounded-full bg-slate-900 ring-1 ring-cyan-900/60" />
            </div>
          )}

          <main
            id={showPhoneFrame ? 'mobile-frame-viewport' : undefined}
            className={`relative w-full h-full overflow-hidden bg-slate-950 select-none ${
              showPhoneFrame ? 'mobile-frame-viewport rounded-[38px]' : ''
            } ${shake ? 'animate-ui-shake' : ''}`}
          >
            {children}
          </main>

          {showPhoneFrame && (
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-50 w-28 h-1 rounded-full bg-white/30" />
          )}
        </div>
      </div>

      {/* Desktop Studio Controls & Badge (placed after main so they never affect flow) */}
      {isDesktopViewport && (
        <>
          <button
            key="frame-preview-toggle"
            data-testid="frame-preview-toggle"
            onClick={() => setFullscreenPreview((f) => !f)}
            style={{
              position: 'fixed',
              zIndex: 50,
              ...(showPhoneFrame ? { top: 16, right: 16 } : { bottom: 84, right: 12 }),
            }}
            className="btn-3d btn-3d-slate px-3 py-1.5 rounded-xl text-xs font-display font-bold flex items-center gap-1.5"
            title={showPhoneFrame ? 'Expand to Fullscreen Desktop View' : 'Switch to 9:16 Mobile Frame Preview'}
          >
            {showPhoneFrame ? (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Fullscreen</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
                <span>9:16 Phone</span>
              </>
            )}
          </button>

          {showPhoneFrame && (
            <div
              style={{ position: 'fixed', top: 16, left: 16, zIndex: 40 }}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full glass-chip text-[11px] text-slate-300"
            >
              <Smartphone className="w-3.5 h-3.5 text-teal-400" />
              <span className="font-display font-bold text-cyan-200">9:16 Mobile Preview</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">Drag to orbit · Tap pins to wire</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
