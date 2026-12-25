/** Solar tracker telemetry and sun control. */

import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function SolarPanelCard(props: WorkbenchHUDProps) {
  const {
    stageTelemetry,
    solarAutoSweep = false,
    onToggleSolarAutoSweep,
    onUpdateSolarSunAngle,
  } = props;
  const st = stageTelemetry.solarTracker;
  const sunAngle = st?.sunAngle ?? 115;
  const panelAngle = st?.panelAngle ?? 90;
  const efficiency = st?.efficiency ?? 0;
  const watts = st?.watts ?? 0;
  const volts = st?.volts ?? 0;
  const barColor =
    efficiency >= 82
      ? 'bg-emerald-400'
      : efficiency >= 52
        ? 'bg-amber-400'
        : 'bg-rose-400';

  return (
      <div className="space-y-1.5 pt-0.5">
        <div className="grid grid-cols-2 gap-1.5 font-mono-code text-[10px]">
          <div className="rounded-lg px-2 py-1 bg-slate-900/80 border border-amber-500/30 text-amber-200">
            <div className="text-[8px] text-slate-400 uppercase">{t('Sun Angle')}</div>
            <div className="font-bold">{sunAngle}°</div>
          </div>
          <div className="rounded-lg px-2 py-1 bg-slate-900/80 border border-cyan-500/30 text-cyan-200">
            <div className="text-[8px] text-slate-400 uppercase">{t('Panel Angle')}</div>
            <div className="font-bold">{panelAngle}°</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[9px] font-mono-code">
            <span className="text-slate-400 uppercase">{t('Tracking Efficiency')}</span>
            <span className={efficiency >= 82 ? 'text-emerald-300 font-bold' : efficiency >= 52 ? 'text-amber-300 font-bold' : 'text-rose-300 font-bold'}>
              {efficiency}% · {watts.toFixed(1)}W / {volts.toFixed(1)}V
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${barColor}`}
              style={{ width: `${Math.max(0, Math.min(100, efficiency))}%` }}
            />
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[9px] text-slate-400">
            <span>{t('East (165°)')}</span>
            <span>{t('Drag Sun Orb')}</span>
            <span>{t('West (15°)')}</span>
          </div>
          <input aria-label={t('Sun angle')}
            type="range"
            min={15}
            max={165}
            value={sunAngle}
            onChange={(e) => onUpdateSolarSunAngle?.(Number(e.target.value))}
            className="w-full accent-amber-400"
            style={{ direction: 'rtl' }}
          />
        </div>

        <div className="flex gap-1">
          <button
            onClick={() => onToggleSolarAutoSweep?.()}
            className={`flex-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors ${
              solarAutoSweep
                ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 text-slate-200'
            }`}
          >
            {solarAutoSweep ? t('Stop Sweep') : t('Auto Sweep Sun')}
          </button>
        </div>
      </div>
  );
}
