/** Live pin states. */

import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function PinoutTab(props: WorkbenchHUDProps) {
  const {
    pinStates,
  } = props;
  const pinList = Object.values(pinStates);

  return (
    <div className="h-full overflow-y-auto pr-1">
      <table className="w-full text-left border-collapse font-mono-code text-[11px]">
        <thead className="sticky top-0 bg-slate-950/95 text-slate-400 border-b border-slate-800">
          <tr>
            <th className="py-1.5 px-2">{t('Pin')}</th>
            <th className="py-1.5 px-2">{t('Mode')}</th>
            <th className="py-1.5 px-2">{t('Live State')}</th>
            <th className="py-1.5 px-2 text-right">{t('Voltage')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {pinList.map((p) => {
            const isPower = p.pin === '5V' || p.pin === '3.3V' || p.pin === 'VIN' || p.pin.startsWith('GND');
            const isAnalog = p.pin.startsWith('A');
            let badgeCls = 'bg-slate-800 text-slate-400';
            let stateLabel = 'LOW 0V';

            if (p.pin === '5V' || p.pin === 'VIN') {
              badgeCls = 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
              stateLabel = p.pin === '5V' ? 'RAIL 5.0V' : 'RAIL 9.0V';
            } else if (p.pin === '3.3V') {
              badgeCls = 'bg-orange-500/20 text-orange-300 border border-orange-500/40';
              stateLabel = 'RAIL 3.3V';
            } else if (p.pin.startsWith('GND')) {
              badgeCls = 'bg-slate-800 text-slate-400';
              stateLabel = 'GROUND 0V';
            } else if (p.activeToneFreq && p.activeToneFreq > 0) {
              badgeCls = 'bg-purple-500/25 text-purple-200 border border-purple-400/50';
              stateLabel = `TONE ${p.activeToneFreq}Hz`;
            } else if (p.activeServoAngle !== undefined) {
              badgeCls = 'bg-amber-500/25 text-amber-200 border border-amber-400/50';
              stateLabel = `SERVO ${Math.round(p.activeServoAngle)}°`;
            } else if (p.pwmValue !== null) {
              badgeCls = 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50';
              stateLabel = `PWM ${p.pwmValue}`;
            } else if (isAnalog && p.analogValue > 0) {
              badgeCls = 'bg-lime-500/20 text-lime-200 border border-lime-500/40';
              stateLabel = `ANALOG ${p.analogValue}`;
            } else if (p.digitalValue === 1) {
              badgeCls = 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50';
              stateLabel = 'HIGH 5V';
            }

            return (
              <tr key={p.pin} className="hover:bg-slate-900/50">
                <td className="py-1.5 px-2 font-bold text-slate-200">{p.pin}</td>
                <td className="py-1.5 px-2 text-slate-400">{isPower ? t('PWR') : p.mode}</td>
                <td className="py-1.5 px-2">
                  <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${badgeCls}`}>
                    {stateLabel}
                  </span>
                </td>
                <td className="py-1.5 px-2 text-right text-slate-300">
                  {p.voltage.toFixed(1)}V
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
