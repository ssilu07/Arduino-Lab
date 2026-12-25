/** Save, open, share and import named circuits. */

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ClipboardCopy, ClipboardPaste, Download, FolderOpen, Save, Trash2, Upload, X } from 'lucide-react';
import { NativeBridge } from '../utils/NativeBridge';
import {
  deleteCircuit, exportCircuit, importCircuit, listCircuits, MAX_CIRCUITS, MAX_IMPORT_BYTES, saveCircuit,
} from '../workspace/library';
import { Workspace } from '../workspace/workspace';
import { t } from '../i18n';

interface MyCircuitsModalProps {
  workspace: Workspace;
  suggestedName: string;
  onOpenCircuit: (workspace: Workspace, name: string) => void;
  onImportCircuit: (workspace: Workspace, name: string) => void;
  onClose: () => void;
}

export function MyCircuitsModal({ workspace, suggestedName, onOpenCircuit, onImportCircuit, onClose }: MyCircuitsModalProps) {
  const [circuits, setCircuits] = useState(listCircuits);
  const [name, setName] = useState(suggestedName);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  /** Text box used to paste a circuit, or to copy one by hand when the clipboard is blocked. */
  const [textBox, setTextBox] = useState<{ mode: 'paste' | 'copy'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const result = saveCircuit(name, workspace);
    setCircuits(listCircuits());
    if (result === 'saved') setMessage({ ok: true, text: t('Circuit saved on this device.') });
    else if (result === 'full') setMessage({ ok: false, text: t('You can keep up to {0} circuits. Delete one first.', MAX_CIRCUITS) });
    else setMessage({ ok: false, text: t('Not saved: device storage is full or blocked.') });
  };

  const handleDelete = (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    const deleted = deleteCircuit(id);
    setConfirmId(null);
    setCircuits(listCircuits());
    setMessage(deleted ? { ok: true, text: t('Circuit deleted.') } : { ok: false, text: t('Could not delete the circuit.') });
  };

  const handleDownload = (circuitName: string, circuit: Workspace) => {
    const url = URL.createObjectURL(new Blob([exportCircuit(circuitName, circuit)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${circuitName.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'circuit'}.arduinolab.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopy = async (circuitName: string, circuit: Workspace) => {
    const text = exportCircuit(circuitName, circuit);
    try {
      await navigator.clipboard.writeText(text);
      setMessage({ ok: true, text: t('Circuit copied. Paste it into any chat, or import it on another device.') });
    } catch {
      setTextBox({ mode: 'copy', text });
    }
  };

  const importText = (text: string) => {
    const imported = importCircuit(text);
    if (imported) onImportCircuit(imported.workspace, imported.name);
    else setMessage({ ok: false, text: t('This is not a valid ArduinoLab 3D circuit.') });
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ ok: false, text: t('This is not a valid ArduinoLab 3D circuit.') });
      return;
    }
    importText(await file.text());
  };

  // The Android app has no file download, so copying is the way to share there.
  const canDownload = !NativeBridge.isNativePlatform();
  const iconButton = 'p-2 rounded-lg border border-slate-700/70 bg-slate-900/80 hover:bg-slate-800 transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom"
      onClick={onClose}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('My Circuits')}
        tabIndex={-1}
        className="glass-panel rounded-3xl p-4 max-w-md w-full max-h-full overflow-y-auto border-cyan-500/40 space-y-3 outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white">{t('My Circuits')}</h2>
            <p className="text-xs text-slate-400">{t('Your current work is saved automatically. Save a copy here to keep it.')}</p>
          </div>
          <button onClick={onClose} aria-label={t('Close My Circuits')} className={iconButton}>
            <X className="w-4 h-4 text-slate-300" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            aria-label={t('Circuit name')}
            placeholder={t('Circuit name')}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white select-text"
          />
          <button type="submit" className="btn-3d btn-3d-teal px-3 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" />
            <span>{t('Save')}</span>
          </button>
        </form>

        {message && (
          <p role="status" className={`text-xs font-semibold ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
            {message.text}
          </p>
        )}

        {circuits.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">{t('No saved circuits yet.')}</p>
        ) : (
          <ul className="space-y-1.5">
            {circuits.map((c) => (
              <li key={c.id} className="flex items-center gap-1.5 rounded-xl bg-slate-900/70 border border-slate-700/70 p-2">
                <button onClick={() => onOpenCircuit(c.workspace, c.name)} className="flex-1 min-w-0 text-left flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-white truncate">{c.name}</span>
                    <span className="block text-[10px] text-slate-400">{t('{0} parts, {1} wires', c.workspace.components.length, c.workspace.wires.length)}</span>
                  </span>
                </button>
                <button onClick={() => handleCopy(c.name, c.workspace)} aria-label={t('Copy {0}', c.name)} className={iconButton}>
                  <ClipboardCopy className="w-3.5 h-3.5 text-cyan-300" />
                </button>
                {canDownload && (
                  <button onClick={() => handleDownload(c.name, c.workspace)} aria-label={t('Download {0}', c.name)} className={iconButton}>
                    <Download className="w-3.5 h-3.5 text-cyan-300" />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(c.id)}
                  onBlur={() => setConfirmId(null)}
                  aria-label={confirmId === c.id ? t('Confirm deleting {0}', c.name) : t('Delete {0}', c.name)}
                  className={`${iconButton} text-rose-300 text-[10px] font-bold`}
                >
                  {confirmId === c.id ? 'Delete?' : <Trash2 className="w-3.5 h-3.5" />}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <input ref={fileInput} type="file" accept=".json,application/json,text/plain" onChange={handleFile} className="hidden" />
          <button
            onClick={() => fileInput.current?.click()}
            className="btn-3d btn-3d-slate flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-300" />
            <span>{t('Import file')}</span>
          </button>
          <button
            onClick={() => setTextBox(textBox?.mode === 'paste' ? null : { mode: 'paste', text: '' })}
            className="btn-3d btn-3d-slate flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-cyan-300" />
            <span>{t('Paste circuit')}</span>
          </button>
        </div>

        {textBox && (
          <div className="space-y-2">
            <textarea
              value={textBox.text}
              readOnly={textBox.mode === 'copy'}
              onFocus={(e) => textBox.mode === 'copy' && e.target.select()}
              onChange={(e) => setTextBox({ mode: 'paste', text: e.target.value })}
              rows={4}
              aria-label={textBox.mode === 'copy' ? t('Circuit text to copy') : t('Paste circuit text here')}
              placeholder={t('Paste circuit text here')}
              className="w-full p-2 rounded-xl bg-slate-950 border border-slate-700 text-[11px] font-mono-code text-slate-200 select-text"
            />
            {textBox.mode === 'paste' && (
              <button
                onClick={() => importText(textBox.text)}
                disabled={!textBox.text.trim()}
                className="btn-3d btn-3d-teal w-full py-2 rounded-xl text-xs font-bold disabled:opacity-50"
              >{t('Import')}</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
