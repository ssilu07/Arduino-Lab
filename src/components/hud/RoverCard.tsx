/** Rover arena telemetry. */

import {
  Bot,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function RoverCard(props: WorkbenchHUDProps) {
  const {
    roverArenaMode,
    onResetRoverArena,
    roverTelemetry,
  } = props;

  return (
    <>
        {roverArenaMode && (
          <div className="pointer-events-auto glass-panel rounded-xl p-3 border-amber-400/45 space-y-2 text-xs shadow-xl" data-testid="rover-telemetry-card">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-amber-200 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-cyan-400" />{t('3D Rover Arena')}</span>
              <button
                onClick={onResetRoverArena}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold"
              >{t('Reset Rover')}</button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono-code text-[11px]">
              <div
                className={`rounded-lg px-2 py-1.5 border ${
                  roverTelemetry.distanceCm < 25
                    ? 'bg-orange-500/20 border-orange-400/60 text-orange-200'
                    : 'bg-slate-900/80 border-slate-700/80 text-cyan-300'
                }`}
              >
                <div className="text-[9px] text-slate-400 uppercase">{t('Sonar')}</div>
                <div className="font-bold" data-testid="rover-sonar-cm">{`${roverTelemetry.distanceCm} cm`}</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 bg-slate-900/80 border border-slate-700/80 text-emerald-300">
                <div className="text-[9px] text-slate-400 uppercase">{t('Left M1')}</div>
                <div className="font-bold" data-testid="rover-left-pct">{Math.round(roverTelemetry.leftSpeed * 100)}%</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 bg-slate-900/80 border border-slate-700/80 text-sky-300">
                <div className="text-[9px] text-slate-400 uppercase">{t('Right M2')}</div>
                <div className="font-bold" data-testid="rover-right-pct">{Math.round(roverTelemetry.rightSpeed * 100)}%</div>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-snug">{t('Drag the 3 orange blocks on the floor to test real-time HC-SR04 obstacle avoidance.')}</p>
          </div>
        )}

    </>
  );
}
