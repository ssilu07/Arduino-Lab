/** Live sonar radar scope. */

import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function RadarScopeCard(props: WorkbenchHUDProps) {
  const {
    stageTelemetry,
  } = props;
  const rs = stageTelemetry.radarScanner;
  const angleDeg = rs?.angleDeg ?? 90;
  const distCm = rs?.distanceCm ?? 120;
  const status = rs?.status ?? 'CLEAR';
  const blips = rs?.blips ?? [];
  const targets = rs?.targets ?? [];
  const maxCm = 60;
  const cx = 110;
  const cy = 108;
  const maxR = 92;

  const sweepRad = (angleDeg * Math.PI) / 180;
  const sx = cx + Math.cos(sweepRad) * maxR;
  const sy = cy - Math.sin(sweepRad) * maxR;

  const beamHalf = (9 * Math.PI) / 180;
  const bx1 = cx + Math.cos(sweepRad - beamHalf) * maxR;
  const by1 = cy - Math.sin(sweepRad - beamHalf) * maxR;
  const bx2 = cx + Math.cos(sweepRad + beamHalf) * maxR;
  const by2 = cy - Math.sin(sweepRad + beamHalf) * maxR;

  const sweepColor = status === 'ALERT' ? '#ef4444' : status === 'LOCKED' ? '#f59e0b' : '#10b981';
  const statusPill =
    status === 'ALERT'
      ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
      : status === 'LOCKED'
        ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
        : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300';

  const nearestCm = targets.length > 0 ? Math.min(...targets.map((t) => t.distanceCm)) : distCm;

  return (
      <div className="space-y-1.5 pt-0.5">
        <div className="rounded-xl bg-[#03110d]/95 border border-emerald-500/40 p-1.5 shadow-inner">
          <svg
            viewBox="0 0 220 120"
            className="w-full h-auto block select-none"
            aria-label={t('Live Ultrasonic Radar Scope')}
          >
            <defs>
              <radialGradient id="radarPhosphor" cx="50%" cy="90%" r="85%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#03110d" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path
              d={`M ${cx - maxR} ${cy} A ${maxR} ${maxR} 0 0 1 ${cx + maxR} ${cy} Z`}
              fill="url(#radarPhosphor)"
            />
            {[15, 30, 45, 60].map((cm) => {
              const r = (cm / maxCm) * maxR;
              return (
                <g key={cm}>
                  <path
                    d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                    fill="none"
                    stroke={cm === 60 ? '#34d399' : '#10b981'}
                    strokeOpacity={cm === 60 ? 0.85 : 0.35}
                    strokeWidth={cm === 60 ? 1.4 : 0.9}
                    strokeDasharray={cm === 15 ? '3 3' : undefined}
                  />
                  <text
                    x={cx + 2}
                    y={cy - r + 9}
                    fill="#6ee7b7"
                    fontSize="6.5"
                    fontFamily="monospace"
                    opacity="0.85"
                  >
                    {cm}
                  </text>
                </g>
              );
            })}
            {[15, 45, 90, 135, 165].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x2 = cx + Math.cos(rad) * maxR;
              const y2 = cy - Math.sin(rad) * maxR;
              return (
                <line
                  key={deg}
                  x1={cx}
                  y1={cy}
                  x2={x2}
                  y2={y2}
                  stroke="#10b981"
                  strokeOpacity={deg === 90 ? 0.45 : 0.22}
                  strokeWidth="0.8"
                />
              );
            })}
            <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#34d399" strokeWidth="1.2" strokeOpacity="0.8" />

            {/* Translucent sweep beam wedge */}
            <path
              d={`M ${cx} ${cy} L ${bx1} ${by1} A ${maxR} ${maxR} 0 0 0 ${bx2} ${by2} Z`}
              fill={sweepColor}
              fillOpacity="0.22"
            />
            <line x1={cx} y1={cy} x2={sx} y2={sy} stroke={sweepColor} strokeWidth="1.8" strokeLinecap="round" />

            {/* Persistent fading radar blips */}
            {blips.map((b, idx) => {
              const br = Math.min(maxR, (b.distanceCm / maxCm) * maxR);
              const brad = (b.angleDeg * Math.PI) / 180;
              const px = cx + Math.cos(brad) * br;
              const py = cy - Math.sin(brad) * br;
              const op = Math.max(0.12, 1 - b.age / 2.6);
              return (
                <circle
                  key={`${b.angleDeg}-${idx}`}
                  cx={px}
                  cy={py}
                  r={b.alert ? 3.8 : 2.9}
                  fill={b.alert ? '#ef4444' : '#34d399'}
                  fillOpacity={op}
                />
              );
            })}

            {/* Turret origin dot */}
            <circle cx={cx} cy={cy} r="3.2" fill="#34d399" />
          </svg>
        </div>

        <div className="grid grid-cols-3 gap-1 font-mono-code text-[9px]">
          <div className="rounded-lg px-1.5 py-1 bg-slate-900/85 border border-emerald-500/30 text-emerald-200">
            <div className="text-[7px] text-slate-400 uppercase">{t('Angle')}</div>
            <div className="font-bold">{angleDeg}°</div>
          </div>
          <div className="rounded-lg px-1.5 py-1 bg-slate-900/85 border border-cyan-500/30 text-cyan-200">
            <div className="text-[7px] text-slate-400 uppercase">{t('Nearest')}</div>
            <div className="font-bold">{nearestCm <= 60 ? `${nearestCm}cm` : '--'}</div>
          </div>
          <div className={`rounded-lg px-1.5 py-1 border flex flex-col justify-center ${statusPill}`}>
            <div className="text-[7px] opacity-75 uppercase">{t('Status')}</div>
            <div className="font-bold truncate">{status === 'ALERT' ? t('PROX!') : status}</div>
          </div>
        </div>
        <p className="text-[9px] text-slate-400 leading-tight">{t('Drag the 3D target pillars inside the semicircle to test live sonar echoes.')}</p>
      </div>
  );
}
