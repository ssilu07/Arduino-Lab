/** Shareable circuit snapshot preview. */

import {
  Copy, Download, Share2, X,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function ShareCardModal(props: WorkbenchHUDProps) {
  const {
    shareCardUrl,
    onCloseShareModal,
    onDownloadShareCard,
    onShareOrCopyCard,
  } = props;

  return (
    <>
      {/* ─── SHAREABLE 3D CIRCUIT SNAPSHOT MODAL ─────────────────────────── */}
      {shareCardUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom"
          onClick={onCloseShareModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Share 3D Circuit Snapshot')}
            className="glass-panel rounded-3xl p-4 sm:p-6 max-w-3xl w-full max-h-full overflow-y-auto border-cyan-500/40 shadow-[0_0_60px_rgba(6,182,212,0.25)] space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-400 flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/30">
                  <Share2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight">{t('Share 3D Circuit Snapshot')}</h2>
                  <p className="text-xs text-slate-400">{t('1200×675 HD PNG Card • Ready for social & lab reports')}</p>
                </div>
              </div>
              <button
                onClick={onCloseShareModal}
                className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-slate-400 hover:text-white transition-colors"
                title={t('Close Preview')}
                aria-label={t('Close Share Preview')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-cyan-400/40 bg-slate-950 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
              <img
                src={shareCardUrl}
                alt={t('ArduinoLab 3D Shareable Circuit Card')}
                className="w-full h-auto block select-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                onClick={onDownloadShareCard}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-bold text-sm hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-cyan-500/25"
              >
                <Download className="w-4 h-4" />
                <span>{t('Download PNG')}</span>
              </button>
              <button
                onClick={onShareOrCopyCard}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 font-semibold text-sm active:scale-[0.98] transition-all"
              >
                <Copy className="w-4 h-4" />
                <span>{t('Copy Image / Share')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
