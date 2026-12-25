/** Camera presets, X-Ray toggle and the oscilloscope card. */

import { OscilloscopeCard } from '../OscilloscopeCard';
import {
  Box, Crosshair, LayoutGrid, Redo2, ScanLine, Undo2,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function CameraDock(props: WorkbenchHUDProps) {
  const {
    xrayMode,
    onToggleXrayMode,
    activeCameraPreset,
    onSelectCameraPreset,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    drawerOpen,
    selectedComponent,
    redProbe,
    blackProbe,
    multimeterReading,
    onSwapProbes,
    onClearProbes,
    roverArenaMode,
    stageMode,
  } = props;

  return (
    <>
      {/* ─── SMART CAMERA PRESETS + X-RAY FLOATING PILL (BOTTOM-LEFT) ────── */}
      <div
        className={`fixed left-2.5 right-2.5 sm:right-auto z-30 pointer-events-none flex flex-col items-start gap-1.5 transition-all duration-300 ${
          drawerOpen
            ? 'bottom-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+10px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
            : 'bottom-[calc(68px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
        }`}
      >
        {xrayMode && !stageMode && !roverArenaMode && (
          <div
            data-testid="xray-legend-pill"
            className="glass-chip pointer-events-auto rounded-full px-3 py-1 border-cyan-400/45 text-[10px] font-medium text-slate-200 shadow-lg shadow-cyan-950/50 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
          >
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.9)]" />
              <span className="text-red-200 font-semibold">{t('Red = +5V Rail')}</span>
            </span>
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
              <span className="text-sky-200 font-semibold">{t('Blue = GND Rail')}</span>
            </span>
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
              <span className="text-amber-200 font-semibold">{t('Vertical Bars = 5 Connected Holes')}</span>
            </span>
          </div>
        )}

        <div className="glass-panel pointer-events-auto max-w-full overflow-x-auto rounded-full p-1 flex items-center gap-1 shadow-2xl shadow-black/60 border-cyan-500/30">
          {(
            [
              { id: 'iso', label: t('Iso View'), shortLabel: t('Iso'), icon: Box, title: t('Default 3/4 studio view') },
              {
                id: 'top',
                label: t('Top-Down Wiring'),
                shortLabel: t('Top'),
                icon: LayoutGrid,
                title: t('Overhead view for effortless pin wiring'),
              },
              {
                id: 'focus',
                label: t('Focus Selected'),
                shortLabel: t('Focus'),
                icon: Crosshair,
                title: selectedComponent ? t('Zoom onto {0}', selectedComponent.label) : t('Zoom onto Arduino Uno'),
              },
            ] as const
          ).map((preset) => {
            const Icon = preset.icon;
            const active = activeCameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => onSelectCameraPreset(preset.id)}
                title={preset.title}
                className={`flex items-center gap-1 px-2 py-1 rounded-full whitespace-nowrap text-[11px] font-display font-bold transition-all active:scale-95 ${
                  active
                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 shadow-sm shadow-cyan-500/20'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{preset.shortLabel}</span>
              </button>
            );
          })}

          {!stageMode && !roverArenaMode && (
            <>
              <span className="w-px h-3.5 bg-slate-700/80 mx-0.5" />
              <button
                onClick={onToggleXrayMode}
                data-testid="xray-mode-toggle"
                title={t('Toggle Breadboard X-Ray Mode (shows internal copper strips & connected nets)')}
                className={`flex items-center gap-1 px-2 py-1 rounded-full whitespace-nowrap text-[11px] font-display font-bold transition-all active:scale-95 ${
                  xrayMode
                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <ScanLine className="w-3 h-3 shrink-0" />
                <span>{t('X-Ray')}</span>
              </button>
            </>
          )}

          <span className="w-px h-3.5 bg-slate-700/80 mx-0.5" />
          <button
            onClick={onUndo}
            disabled={!canUndo}
            data-testid="undo-btn"
            title={t('Undo (Ctrl+Z)')}
            aria-label={t('Undo')}
            className="p-1.5 rounded-full text-slate-200 hover:bg-slate-800/70 disabled:opacity-35 active:scale-95"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            data-testid="redo-btn"
            title={t('Redo (Ctrl+Y)')}
            aria-label={t('Redo')}
            className="p-1.5 rounded-full text-slate-200 hover:bg-slate-800/70 disabled:opacity-35 active:scale-95"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ─── LIVE MINI OSCILLOSCOPE & MULTIMETER CARD ─────────────────────── */}
      {redProbe && blackProbe && multimeterReading && (
        <div
          className={`fixed left-2.5 z-30 w-[calc(100%-20px)] max-w-[348px] pointer-events-none transition-all duration-300 ${
            drawerOpen
              ? 'bottom-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+48px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
              : 'bottom-[calc(108px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
          }`}
        >
          <OscilloscopeCard
            redProbe={redProbe}
            blackProbe={blackProbe}
            reading={multimeterReading}
            onSwapProbes={onSwapProbes}
            onClearProbes={onClearProbes}
          />
        </div>
      )}

    </>
  );
}
