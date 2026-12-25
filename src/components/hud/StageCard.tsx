/** Controls for the live 3D scene of each project. */

import {
  Sparkles,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { SolarPanelCard } from './SolarPanelCard';
import { RadarScopeCard } from './RadarScopeCard';
import { ReactionGameCard } from './ReactionGameCard';
import { t } from '../../i18n';
import { tankDistanceCm } from '../../engine/waterTank';

export function StageCard(props: WorkbenchHUDProps) {
  const {
    activeProject,
    isRunning,
    onUpdatePotValue,
    onUpdateObstacleDist,
    onUpdateDhtTemp,
    onUpdateDhtHumidity,
    onUpdateLightLevel,
    stageMode,
    onToggleStageMode,
    stageTelemetry,
  } = props;

  return (
    <>
        {stageMode && (
          <div className="pointer-events-auto glass-panel rounded-xl p-2.5 border-cyan-400/50 space-y-2 text-xs shadow-xl" data-testid="live-stage-card">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-cyan-200 flex items-center gap-1.5 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />{t('Live 3D Scene')}</span>
              <button
                onClick={onToggleStageMode}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold"
              >{t('Circuit View')}</button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 font-mono-code text-[10px]">
              <div className="rounded-lg px-2 py-1 bg-slate-900/85 border border-slate-700/80 text-cyan-300">
                <div className="text-[9px] text-slate-400 uppercase">{stageTelemetry.primaryLabel}</div>
                <div className="font-bold truncate">{stageTelemetry.primaryValue}</div>
              </div>
              <div className="rounded-lg px-2 py-1 bg-slate-900/85 border border-slate-700/80 text-amber-300">
                <div className="text-[9px] text-slate-400 uppercase">{stageTelemetry.secondaryLabel}</div>
                <div className="font-bold truncate">{stageTelemetry.secondaryValue}</div>
              </div>
            </div>

            {(activeProject.id === 'automated-barrier-gate' || activeProject.id === 'ultrasonic-parking-radar') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>{t('Car Distance')}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onUpdateObstacleDist(activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1', 15)}
                      className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-bold"
                    >{t('Near (15cm)')}</button>
                    <button
                      onClick={() => onUpdateObstacleDist(activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1', 65)}
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold"
                    >{t('Far')}</button>
                  </div>
                </div>
                <input aria-label={t('Obstacle distance')}
                  type="range"
                  min={5}
                  max={120}
                  value={
                    parseInt(stageTelemetry.secondaryValue, 10) ||
                    parseInt(stageTelemetry.primaryValue, 10) ||
                    45
                  }
                  onChange={(e) =>
                    onUpdateObstacleDist(
                      activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1',
                      Number(e.target.value)
                    )
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {activeProject.id === 'potentiometer-dimmer-fan' && (
              <div className="space-y-1">
                <div className="text-[10px] text-slate-300">{t('Drag 3D Knob or Slide')}</div>
                <input aria-label={t('Knob value')}
                  type="range"
                  min={0}
                  max={1023}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 512}
                  onChange={(e) => onUpdatePotValue('pot1', Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {activeProject.id === 'auto-street-light' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>{t('Sun Light')}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onUpdateLightLevel('ldr_st', 80)}
                      className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-bold"
                    >{t('Night')}</button>
                    <button
                      onClick={() => onUpdateLightLevel('ldr_st', 900)}
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold"
                    >{t('Day')}</button>
                  </div>
                </div>
                <input aria-label={t('Light level')}
                  type="range"
                  min={0}
                  max={1023}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 512}
                  onChange={(e) => onUpdateLightLevel('ldr_st', Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            )}

            {activeProject.id === 'solar-tracker-bot' && <SolarPanelCard {...props} />}

            {activeProject.id === 'ultrasonic-radar-scanner' && <RadarScopeCard {...props} />}

            {activeProject.id === 'smart-weather-station' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-300">
                  <span>{t('Temp / Humidity')}</span>
                  <span className="font-mono-code text-cyan-300">
                    {stageTelemetry.primaryValue} · {stageTelemetry.secondaryValue}
                  </span>
                </div>
                <input aria-label={t('Temperature')}
                  type="range"
                  min={0}
                  max={50}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 24}
                  onChange={(e) => onUpdateDhtTemp('dht_wx', Number(e.target.value))}
                  className="w-full accent-orange-400"
                />
                <input aria-label={t('Humidity')}
                  type="range"
                  min={20}
                  max={90}
                  value={parseInt(stageTelemetry.secondaryValue, 10) || 55}
                  onChange={(e) => onUpdateDhtHumidity('dht_wx', Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            )}

            {(activeProject.id === 'mini-arduino-piano' || activeProject.id === 'digital-7seg-counter') && (
              <p className="text-[10px] text-slate-300 leading-snug">
                {!isRunning ? t('Tap RUN above, then tap the 3D keys/button directly!') : t('Tap the 3D keys/button directly to play & interact!')}
              </p>
            )}

            {activeProject.id === 'water-tank-alarm' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>{t('Water Level')}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onUpdateObstacleDist('us_tank', tankDistanceCm(10))}
                      className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-bold"
                    >{t('Use Water')}</button>
                    <button
                      onClick={() => onUpdateObstacleDist('us_tank', tankDistanceCm(100))}
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold"
                    >{t('Overfill')}</button>
                  </div>
                </div>
                <input aria-label={t('Water Level')}
                  type="range"
                  min={0}
                  max={100}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 0}
                  onChange={(e) => onUpdateObstacleDist('us_tank', tankDistanceCm(Number(e.target.value)))}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {activeProject.id === 'automatic-temperature-fan' && (
              <div className="space-y-1">
                <div className="text-[10px] text-slate-300">{t('Room Temperature')}</div>
                <input aria-label={t('Room Temperature')}
                  type="range"
                  min={0}
                  max={50}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 0}
                  onChange={(e) => onUpdateDhtTemp('dht_fan', Number(e.target.value))}
                  className="w-full accent-orange-400"
                />
              </div>
            )}

            {activeProject.id === 'password-door-lock' && (
              <p className="text-[10px] text-slate-300 leading-snug">
                {isRunning ? t('Tap the 3D keys in the order 1-3-2-1 to open the door!') : t('Tap RUN above, then enter the code on the 3D keypad!')}
              </p>
            )}

            {activeProject.id === 'reaction-time-game' && <ReactionGameCard {...props} />}
          </div>
        )}
    </>
  );
}
