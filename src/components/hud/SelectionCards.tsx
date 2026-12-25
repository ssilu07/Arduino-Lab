/** Probe, pending wire, selected wire and selected component cards. */

import {
  Code2, Flame, RotateCw, Trash2, Wrench, X,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function SelectionCards(props: WorkbenchHUDProps) {
  const {
    linkedComponentInfo,
    onInspectComponentInCode,
    pendingPin,
    onCancelPendingPin,
    selectedWire,
    onDeleteWire,
    selectedComponent,
    onRotateComponent,
    onDeleteComponent,
    onReplaceBurntLed,
    onUpdatePotValue,
    onUpdateObstacleDist,
    onUpdateDhtTemp,
    onUpdateDhtHumidity,
    onUpdateLightLevel,
    onClearSelection,
    probeMode,
    redProbe,
    blackProbe,
    onClearProbes,
  } = props;

  return (
    <>
        {probeMode && !(redProbe && blackProbe) && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-rose-400/55 flex items-center justify-between gap-2 text-xs">
            <span className="text-rose-100">
              {!redProbe ? (
                <>
                  <strong className="text-rose-300">{t('Probe Mode:')}</strong>{' '}{t('Tap pin for')}{' '}
                  <strong className="text-rose-400">{t('Red (+)')}</strong>
                </>
              ) : (
                <>
                  <strong className="text-rose-400">{t('Red (+)')}</strong>{' '}{t('on')}{' '}
                  <strong className="font-mono-code text-white">{redProbe.label}</strong>{' '}{t('→ tap')}{' '}
                  <strong className="text-slate-200">{t('Black (−)')}</strong>
                </>
              )}
            </span>
            <button
              onClick={onClearProbes}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
              title={t('Clear Probes')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingPin && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-cyan-400/60 flex items-center justify-between gap-2 text-xs">
            <span className="text-cyan-200">{t('Wiring from')}{' '}<strong className="font-mono-code text-white">{pendingPin.label}</strong>{' '}{t('→ tap target pin')}</span>
            <button
              aria-label={t('Cancel wire')}
              onClick={onCancelPendingPin}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {selectedWire && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-sky-400/50 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full shrink-0 border border-white/30" style={{ background: selectedWire.color }} />
              <span className="truncate font-mono-code text-[11px] text-slate-200">
                {selectedWire.from.replace('arduino:', '').replace('comp:', '')} ↔ {selectedWire.to.replace('arduino:', '').replace('comp:', '')}
              </span>
            </div>
            <button
              onClick={() => onDeleteWire(selectedWire.id)}
              className="px-2 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
            >
              <Trash2 className="w-3 h-3" />{t('Cut')}</button>
          </div>
        )}

        {selectedComponent && (
          <div className="pointer-events-auto glass-panel rounded-xl p-3 min-w-[205px] border-teal-400/40 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-teal-200 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                {selectedComponent.label}
              </span>
              <button aria-label={t('Close part details')} onClick={onClearSelection} className="text-slate-400 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-code bg-slate-900/70 rounded-lg px-2 py-1 border border-slate-800/80">
              <span>
                X:{selectedComponent.position.x.toFixed(2)} Z:{selectedComponent.position.z.toFixed(2)}
              </span>
              <span className="text-cyan-300">
                {((Math.round(((selectedComponent.rotationY ?? 0) * 180) / Math.PI) % 360) + 360) % 360}°
              </span>
            </div>

            <button
              onClick={() => onRotateComponent(selectedComponent.id)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
              title={t('Rotate component 90° clockwise (Shortcut: R)')}
            >
              <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
              <span>{t('Rotate 90°')}</span>
              <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-mono-code rounded bg-slate-950/70 border border-cyan-400/30 text-cyan-300">
                R
              </kbd>
            </button>

            {selectedComponent.type === 'potentiometer' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>{t('Knob Value (A0..A5)')}</span>
                  <span className="font-mono-code text-cyan-300">{selectedComponent.state.potValue ?? 512} / 1023</span>
                </div>
                <input aria-label={t('Knob value')}
                  type="range"
                  min={0}
                  max={1023}
                  value={selectedComponent.state.potValue ?? 512}
                  onChange={(e) => onUpdatePotValue(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {selectedComponent.type === 'ultrasonic' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>{t('Obstacle Distance')}</span>
                  <span className="font-mono-code text-amber-300">{t('{0} cm', Math.round(selectedComponent.state.distanceCm ?? 35))}</span>
                </div>
                <input aria-label={t('Obstacle distance')}
                  type="range"
                  min={2}
                  max={200}
                  value={selectedComponent.state.distanceCm ?? 35}
                  onChange={(e) => onUpdateObstacleDist(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            )}

            {selectedComponent.type === 'dht11' && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{t('Temperature')}</span>
                    <span className="font-mono-code text-orange-300">{selectedComponent.state.temperature ?? 24}°C</span>
                  </div>
                  <input aria-label={t('Temperature')}
                    type="range"
                    min={0}
                    max={50}
                    value={selectedComponent.state.temperature ?? 24}
                    onChange={(e) => onUpdateDhtTemp(selectedComponent.id, Number(e.target.value))}
                    className="w-full accent-orange-400"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>{t('Humidity')}</span>
                    <span className="font-mono-code text-sky-300">{selectedComponent.state.humidity ?? 55}%</span>
                  </div>
                  <input aria-label={t('Humidity')}
                    type="range"
                    min={20}
                    max={90}
                    value={selectedComponent.state.humidity ?? 55}
                    onChange={(e) => onUpdateDhtHumidity(selectedComponent.id, Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>
            )}

            {selectedComponent.type === 'ldr' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>{t('Sun Orb Light (A0..A5)')}</span>
                  <span className="font-mono-code text-amber-300">{selectedComponent.state.lightLevel ?? 512} / 1023</span>
                </div>
                <input aria-label={t('Light level')}
                  type="range"
                  min={0}
                  max={1023}
                  value={selectedComponent.state.lightLevel ?? 512}
                  onChange={(e) => onUpdateLightLevel(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
                <p className="text-[10px] text-slate-400">{t('Drag the glowing 3D Sun orb up/down or slide here.')}</p>
              </div>
            )}

            {selectedComponent.state.burnt && (
              <button
                onClick={() => onReplaceBurntLed(selectedComponent.id)}
                className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-semibold flex items-center justify-center gap-1.5"
              >
                <Flame className="w-3.5 h-3.5 text-amber-400" />{t('Replace Burnt LED')}</button>
            )}

            {linkedComponentInfo && linkedComponentInfo.lines.length > 0 && (
              <button
                onClick={onInspectComponentInCode}
                data-testid="inspect-in-code-btn"
                className="w-full px-2.5 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/35 border border-teal-400/50 text-teal-100 font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                title={t('Open Code tab and jump to lines controlling this component')}
              >
                <Code2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>{t('Inspect in Code')}</span>
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-cyan-500/25 text-cyan-200 font-mono-code text-[10px]">
                  {linkedComponentInfo.lines.length}L
                </span>
              </button>
            )}

            <button
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />{t('Remove Component')}</button>
          </div>
        )}
    </>
  );
}
