/** Component datasheet with sample code. */

import { useState } from 'react';
import {
  Check, Copy, X,
} from 'lucide-react';
import { ComponentGuideInfo } from '../../data/ComponentGuideData';
import { t } from '../../i18n';

export function PartGuideModal({ guide, onClose }: { guide: ComponentGuideInfo; onClose: () => void }) {
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  return (
    <>
      {/* ─── COMPONENT DATASHEET & SAMPLE CODE MODAL (?) ─────────────────── */}
      
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={guide.title}
            className="glass-panel rounded-3xl p-5 max-w-md w-full max-h-full overflow-y-auto border-cyan-400/50 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">{t('Component Datasheet')}</span>
                <h3 className="text-base font-extrabold text-white">{guide.title}</h3>
              </div>
              <button
                aria-label={t('Close part guide')}
                onClick={onClose}
                className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{guide.summary}</p>

            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">{t('Pinout')}</div>
              {guide.pins.map((p) => (
                <div key={p.name} className="flex items-start gap-2 text-[11px]">
                  <span className="font-mono-code font-bold text-cyan-300 shrink-0 min-w-[78px]">
                    {p.name}
                  </span>
                  <span className="text-slate-300">{p.role}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-[11px] text-amber-200">
              <strong className="text-amber-300">{t('Pro Tip:')}</strong> {guide.tip}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('Sample Arduino C++')}</span>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(guide.snippet);
                      setCopiedSnippet(true);
                      window.setTimeout(() => setCopiedSnippet(false), 1800);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 font-semibold"
                >
                  {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedSnippet ? t('Copied!') : t('Copy')}
                </button>
              </div>
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 font-mono-code text-[11px] text-emerald-300 overflow-x-auto">
                {guide.snippet}
              </pre>
            </div>
          </div>
        </div>
    </>
  );
}
