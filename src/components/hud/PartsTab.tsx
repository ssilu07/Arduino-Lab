/** Component catalogue. */

import { COMPONENT_CATALOG } from '../../data/ComponentCatalog';
import { COMPONENT_GUIDES, ComponentGuideInfo } from '../../data/ComponentGuideData';
import {
  HelpCircle,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function PartsTab(props: WorkbenchHUDProps & { onOpenGuide: (guide: ComponentGuideInfo) => void }) {
  const {
    highlightedComponentTypes,
    onSpawnComponent,
    onOpenGuide,
  } = props;

  return (
    <div className="h-full flex flex-col gap-2">
      <div className="text-[11px] text-slate-400 flex items-center justify-between">
        <span>{t('Tap any part to spawn on the 3D workbench. Tap Pin A → Pin B to wire!')}</span>
      </div>
      <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
        {COMPONENT_CATALOG.map((item) => {
          const isMissingHint = highlightedComponentTypes.has(item.type);
          return (
            <div
              key={item.type}
              className={`relative rounded-xl border border-b-[4px] transition-all active:translate-y-[2px] active:border-b-[2px] ${item.accent} ${
                isMissingHint
                  ? 'animate-pulse ring-2 ring-amber-400/90 shadow-lg shadow-amber-500/25'
                  : ''
              }`}
            >
              <button
                onClick={() => onSpawnComponent(item.type)}
                data-part-type={item.type}
                className="w-full h-full text-left p-2.5 pr-9 hover:brightness-125 active:scale-95 transition-all"
              >
                {isMissingHint && (
                  <span className="inline-block mb-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-extrabold tracking-wide">{t('NEEDED')}</span>
                )}
                <div className="text-xs font-bold leading-tight">{item.name}</div>
                <div className="text-[10px] opacity-75 font-mono-code mt-0.5">{item.tag}</div>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  
                  onOpenGuide(COMPONENT_GUIDES[item.type]);
                }}
                title={t('How {0} works & sample code', item.name)}
                className="absolute top-1.5 right-1.5 w-7 h-7 flex items-center justify-center rounded-lg bg-slate-950/65 hover:bg-slate-900 text-slate-300 hover:text-cyan-300 border border-white/10 transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
