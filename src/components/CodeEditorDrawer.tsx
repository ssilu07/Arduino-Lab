/**
 * CodeEditorDrawer.tsx
 * 1-Tap Switchable Visual Block Coding (Drag-and-Drop) + Syntax-Highlighted Arduino C++ Editor
 * with real-time error highlighting, plus Live Serial Monitor terminal.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Blocks,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Crosshair,
  Download,
  Eye,
  Gauge,
  GripVertical,
  Link2,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  StepForward,
  Terminal,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { ArduinoPinId, BlockKind, CodeBlock, SerialEntry, SyntaxErrorInfo } from '../types/circuit';
import { extractPinsFromBlock, extractPinsFromCodeLine } from '../utils/CodePinMapper';
import {
  blocksToArduinoCode,
  DebugState,
  ExecutionSpeed,
  exportArduinoIno,
} from '../engine/ArduinoInterpreter';
import { audioSynth } from '../engine/AudioSynth';
import { NativeBridge } from '../utils/NativeBridge';

interface CodeEditorDrawerProps {
  mode: 'blocks' | 'cpp';
  onModeChange: (mode: 'blocks' | 'cpp') => void;
  blocks: CodeBlock[];
  onBlocksChange: (blocks: CodeBlock[], generatedCode: string) => void;
  code: string;
  onCodeChange: (code: string) => void;
  syntaxErrors: SyntaxErrorInfo[];
  // Debugger props
  isRunning: boolean;
  debugState: DebugState;
  breakpoints: Set<number>;
  onToggleBreakpoint: (line: number) => void;
  onClearBreakpoints: () => void;
  executionSpeed: ExecutionSpeed;
  onExecutionSpeedChange: (speed: ExecutionSpeed) => void;
  onPauseResume: () => void;
  onStepOver: () => void;
  // Code <-> 3D Hardware Sync Highlight
  onHighlightPins?: (pins: ArduinoPinId[], label?: string) => void;
  highlightedCodeLines?: Set<number>;
  linkedComponentInfo?: { label: string; pins: ArduinoPinId[]; lines: number[] } | null;
  jumpToLineSignal?: { line: number; token: number } | null;
}

const BLOCK_PALETTE: {
  kind: BlockKind;
  label: string;
  color: string;
  defaultSection: 'setup' | 'loop';
  defaultParams: Record<string, string | number>;
}[] = [
  { kind: 'pinMode', label: 'pinMode', color: 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200', defaultSection: 'setup', defaultParams: { pin: 13, mode: 'OUTPUT' } },
  { kind: 'digitalWrite', label: 'Set Pin HIGH/LOW', color: 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200', defaultSection: 'loop', defaultParams: { pin: 13, value: 'HIGH' } },
  { kind: 'analogWrite', label: 'Set PWM (0-255)', color: 'border-teal-500/60 bg-teal-950/50 text-teal-200', defaultSection: 'loop', defaultParams: { pin: 9, value: 180 } },
  { kind: 'delay', label: 'Wait (ms)', color: 'border-amber-500/60 bg-amber-950/50 text-amber-200', defaultSection: 'loop', defaultParams: { ms: 500 } },
  { kind: 'readUltrasonic', label: 'Read Ultrasonic', color: 'border-sky-500/60 bg-sky-950/50 text-sky-200', defaultSection: 'loop', defaultParams: { varName: 'dist', trig: 7, echo: 6 } },
  { kind: 'readAnalog', label: 'Read Analog', color: 'border-lime-500/60 bg-lime-950/50 text-lime-200', defaultSection: 'loop', defaultParams: { varName: 'val', pin: 'A0' } },
  { kind: 'readDigital', label: 'Read Digital', color: 'border-indigo-500/60 bg-indigo-950/50 text-indigo-200', defaultSection: 'loop', defaultParams: { varName: 'btn', pin: 2 } },
  { kind: 'servoAttach', label: 'Servo Attach', color: 'border-orange-500/60 bg-orange-950/50 text-orange-200', defaultSection: 'setup', defaultParams: { pin: 9 } },
  { kind: 'servoWrite', label: 'Move Servo (°)', color: 'border-orange-500/60 bg-orange-950/50 text-orange-200', defaultSection: 'loop', defaultParams: { angle: 90 } },
  { kind: 'tone', label: 'Play Tone (Hz)', color: 'border-purple-500/60 bg-purple-950/50 text-purple-200', defaultSection: 'loop', defaultParams: { pin: 8, freq: 440 } },
  { kind: 'noTone', label: 'Stop Tone', color: 'border-purple-400/50 bg-purple-950/40 text-purple-200', defaultSection: 'loop', defaultParams: { pin: 8 } },
  { kind: 'lcdClear', label: 'LCD Clear', color: 'border-green-500/50 bg-green-950/40 text-green-200', defaultSection: 'loop', defaultParams: {} },
  { kind: 'lcdCursor', label: 'LCD Cursor', color: 'border-green-500/50 bg-green-950/40 text-green-200', defaultSection: 'loop', defaultParams: { col: 0, row: 0 } },
  { kind: 'lcdPrint', label: 'LCD Print', color: 'border-green-500/60 bg-green-950/50 text-green-200', defaultSection: 'loop', defaultParams: { text: 'Hello Bot!' } },
  { kind: 'serialPrint', label: 'Serial Print', color: 'border-pink-500/60 bg-pink-950/50 text-pink-200', defaultSection: 'loop', defaultParams: { text: 'Ping!' } },
  { kind: 'setVar', label: 'Set Variable', color: 'border-rose-400/60 bg-rose-950/50 text-rose-200', defaultSection: 'loop', defaultParams: { varName: 'x', value: 0 } },
  { kind: 'mapVar', label: 'Map Range', color: 'border-sky-400/60 bg-sky-950/50 text-sky-200', defaultSection: 'loop', defaultParams: { outVar: 'angle', inVar: 'val', inMin: 0, inMax: 1023, outMin: 0, outMax: 180 } },
  { kind: 'ifBlock', label: 'If / Else', color: 'border-yellow-500/60 bg-yellow-950/50 text-yellow-200', defaultSection: 'loop', defaultParams: { condition: 'dist < 20' } },
  { kind: 'forLoop', label: 'For Loop', color: 'border-violet-500/60 bg-violet-950/50 text-violet-200', defaultSection: 'loop', defaultParams: { varName: 'i', count: 5 } },
];

const BLOCK_COLOR_MAP = new Map(BLOCK_PALETTE.map((b) => [b.kind, b.color]));

type PaletteItem = (typeof BLOCK_PALETTE)[number];
type NestedBranch = 'then' | 'else' | 'body';

function makeBlockId(prefix = 'blk'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function createBlockFromPalette(item: PaletteItem, section: 'setup' | 'loop'): CodeBlock {
  return {
    id: makeBlockId(),
    section,
    kind: item.kind,
    params: { ...item.defaultParams },
    ...(item.kind === 'ifBlock'
      ? {
          thenBlocks: [{ id: makeBlockId('tb'), section, kind: 'digitalWrite', params: { pin: 13, value: 'HIGH' } }],
          elseBlocks: [{ id: makeBlockId('eb'), section, kind: 'digitalWrite', params: { pin: 13, value: 'LOW' } }],
        }
      : {}),
    ...(item.kind === 'forLoop'
      ? {
          bodyBlocks: [{ id: makeBlockId('fb'), section, kind: 'delay', params: { ms: 200 } }],
        }
      : {}),
  };
}

function updateBlockInTree(
  list: CodeBlock[],
  targetId: string,
  updater: (b: CodeBlock) => CodeBlock
): CodeBlock[] {
  return list.map((b) => {
    const updated = b.id === targetId ? updater(b) : b;
    return {
      ...updated,
      ...(updated.thenBlocks ? { thenBlocks: updateBlockInTree(updated.thenBlocks, targetId, updater) } : {}),
      ...(updated.elseBlocks ? { elseBlocks: updateBlockInTree(updated.elseBlocks, targetId, updater) } : {}),
      ...(updated.bodyBlocks ? { bodyBlocks: updateBlockInTree(updated.bodyBlocks, targetId, updater) } : {}),
    };
  });
}

function deleteBlockInTree(list: CodeBlock[], targetId: string): CodeBlock[] {
  return list
    .filter((b) => b.id !== targetId)
    .map((b) => ({
      ...b,
      ...(b.thenBlocks ? { thenBlocks: deleteBlockInTree(b.thenBlocks, targetId) } : {}),
      ...(b.elseBlocks ? { elseBlocks: deleteBlockInTree(b.elseBlocks, targetId) } : {}),
      ...(b.bodyBlocks ? { bodyBlocks: deleteBlockInTree(b.bodyBlocks, targetId) } : {}),
    }));
}

function reorderBlockInTree(list: CodeBlock[], draggedId: string, targetId: string): CodeBlock[] {
  const fromIdx = list.findIndex((b) => b.id === draggedId);
  const toIdx = list.findIndex((b) => b.id === targetId);
  if (fromIdx >= 0 && toIdx >= 0) {
    const next = [...list];
    const [moved] = next.splice(fromIdx, 1);
    moved.section = list[toIdx].section;
    next.splice(toIdx, 0, moved);
    return next;
  }
  return list.map((b) => ({
    ...b,
    ...(b.thenBlocks ? { thenBlocks: reorderBlockInTree(b.thenBlocks, draggedId, targetId) } : {}),
    ...(b.elseBlocks ? { elseBlocks: reorderBlockInTree(b.elseBlocks, draggedId, targetId) } : {}),
    ...(b.bodyBlocks ? { bodyBlocks: reorderBlockInTree(b.bodyBlocks, draggedId, targetId) } : {}),
  }));
}

function highlightCppLine(line: string): React.ReactNode {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokenRe =
    /("(?:[^"\\]|\\.)*"|\b(?:void|int|float|double|long|bool|boolean|String|const|if|else|for|while|return|break|continue|true|false|#include|#define|Servo|LiquidCrystal)\b|\b(?:HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|A[0-5])\b|\b(?:pinMode|digitalWrite|digitalRead|analogWrite|analogRead|delay|tone|noTone|map|constrain|abs|min|max|millis|readUltrasonic|Serial|lcd|servo)\b|\b\d+(?:\.\d+)?\b)/g;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  let key = 0;

  while ((m = tokenRe.exec(codePart)) !== null) {
    if (m.index > lastIndex) {
      parts.push(<span key={key++}>{codePart.slice(lastIndex, m.index)}</span>);
    }
    const tok = m[0];
    let cls = 'text-slate-100';
    if (tok.startsWith('"')) cls = 'text-amber-300';
    else if (/^\d/.test(tok)) cls = 'text-fuchsia-300';
    else if (/^(HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|A[0-5])$/.test(tok)) cls = 'text-emerald-300 font-semibold';
    else if (/^(void|int|float|double|long|bool|boolean|String|const|if|else|for|while|return|break|continue|true|false|#include|#define|Servo|LiquidCrystal)$/.test(tok))
      cls = 'text-cyan-400 font-semibold';
    else cls = 'text-sky-300';

    parts.push(
      <span key={key++} className={cls}>
        {tok}
      </span>
    );
    lastIndex = m.index + tok.length;
  }

  if (lastIndex < codePart.length) {
    parts.push(<span key={key++}>{codePart.slice(lastIndex)}</span>);
  }
  if (commentPart) {
    parts.push(
      <span key={key++} className="text-slate-500 italic">
        {commentPart}
      </span>
    );
  }
  return parts.length > 0 ? parts : '\u00A0';
}

const SPEED_OPTIONS: ExecutionSpeed[] = [0.25, 0.5, 1, 2];

function formatWatchValue(val: string | number | boolean): { text: string; cls: string } {
  if (typeof val === 'string') {
    return { text: `"${val}"`, cls: 'text-amber-300' };
  }
  if (typeof val === 'boolean') {
    return { text: val ? 'true' : 'false', cls: 'text-fuchsia-300' };
  }
  const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(2)).toString();
  return { text: formatted, cls: 'text-emerald-300' };
}

export const CodeEditorDrawer: React.FC<CodeEditorDrawerProps> = ({
  mode,
  onModeChange,
  blocks,
  onBlocksChange,
  code,
  onCodeChange,
  syntaxErrors,
  isRunning,
  debugState,
  breakpoints,
  onToggleBreakpoint,
  onClearBreakpoints,
  executionSpeed,
  onExecutionSpeedChange,
  onPauseResume,
  onStepOver,
  onHighlightPins,
  highlightedCodeLines,
  linkedComponentInfo,
  jumpToLineSignal,
}) => {
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [jumpCursorIdx, setJumpCursorIdx] = useState<number>(0);
  const [addSection, setAddSection] = useState<'setup' | 'loop'>('loop');
  const [pickerTarget, setPickerTarget] = useState<{ parentId: string; branch: NestedBranch } | null>(null);
  const [inoExported, setInoExported] = useState<boolean>(false);
  const [watchOpen, setWatchOpen] = useState<boolean>(true);

  const insertQuickChip = (snippet: string) => {
    audioSynth.playButtonClick(true);
    NativeBridge.hapticLight();
    const ta = textareaRef.current;
    if (!ta) {
      onCodeChange(code + snippet);
      return;
    }
    const start = ta.selectionStart ?? code.length;
    const end = ta.selectionEnd ?? code.length;
    const next = code.slice(0, start) + snippet + code.slice(end);
    onCodeChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + snippet.length;
      ta.setSelectionRange(pos, pos);
    });
  };
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const inoFileInputRef = useRef<HTMLInputElement | null>(null);

  const errorLineSet = useMemo(() => new Set(syntaxErrors.map((e) => e.line)), [syntaxErrors]);
  const codeLines = useMemo(() => code.split('\n'), [code]);
  const variableEntries = useMemo(() => Object.entries(debugState.variables), [debugState.variables]);

  // Auto-scroll active line into view when paused or stepping
  useEffect(() => {
    if (mode !== 'cpp' || !debugState.currentLine || !debugState.paused) return;
    const ta = textareaRef.current;
    if (!ta) return;
    const lineHeight = 20; // leading-5 = 1.25rem = 20px
    const targetTop = (debugState.currentLine - 1) * lineHeight;
    const viewTop = ta.scrollTop;
    const viewBottom = viewTop + ta.clientHeight - lineHeight * 2;
    if (targetTop < viewTop || targetTop > viewBottom) {
      const nextScroll = Math.max(0, targetTop - ta.clientHeight / 3);
      ta.scrollTop = nextScroll;
      if (highlightRef.current) highlightRef.current.scrollTop = nextScroll;
      if (gutterRef.current) gutterRef.current.scrollTop = nextScroll;
    }
  }, [mode, debugState.currentLine, debugState.paused]);

  const scrollToCodeLine = (lineNum: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const lineHeight = 20;
    const targetTop = Math.max(0, (lineNum - 1) * lineHeight - ta.clientHeight / 3);
    ta.scrollTop = targetTop;
    if (highlightRef.current) highlightRef.current.scrollTop = targetTop;
    if (gutterRef.current) gutterRef.current.scrollTop = targetTop;
  };

  useEffect(() => {
    setJumpCursorIdx(0);
  }, [linkedComponentInfo?.label, linkedComponentInfo?.lines.length]);

  useEffect(() => {
    if (!jumpToLineSignal || mode !== 'cpp') return;
    requestAnimationFrame(() => {
      scrollToCodeLine(jumpToLineSignal.line);
    });
  }, [jumpToLineSignal, mode]);

  const handleTextareaCursorActivity = () => {
    if (!onHighlightPins) return;
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart ?? 0;
    const lineIdx = ta.value.slice(0, pos).split('\n').length - 1;
    const currentLineText = codeLines[lineIdx] ?? '';
    const pins = extractPinsFromCodeLine(currentLineText, code);
    onHighlightPins(pins, currentLineText.trim() || undefined);
  };

  const updateBlocks = (next: CodeBlock[]) => {
    const generated = blocksToArduinoCode(next);
    onBlocksChange(next, generated);
  };

  const handleAddBlock = (paletteItem: PaletteItem) => {
    const newBlock = createBlockFromPalette(paletteItem, addSection);
    updateBlocks([...blocks, newBlock]);
  };

  const handleAddNestedBlock = (parentId: string, branch: NestedBranch, paletteItem: PaletteItem) => {
    const next = updateBlockInTree(blocks, parentId, (parent) => {
      const child = createBlockFromPalette(paletteItem, parent.section);
      if (branch === 'then') {
        return { ...parent, thenBlocks: [...(parent.thenBlocks ?? []), child] };
      }
      if (branch === 'else') {
        return { ...parent, elseBlocks: [...(parent.elseBlocks ?? []), child] };
      }
      return { ...parent, bodyBlocks: [...(parent.bodyBlocks ?? []), child] };
    });
    setPickerTarget(null);
    updateBlocks(next);
  };

  const handleParamChange = (blockId: string, key: string, rawVal: string) => {
    const numericKeys = ['ms', 'freq', 'baud', 'col', 'row', 'count', 'inMin', 'inMax', 'outMin', 'outMax'];
    const val = numericKeys.includes(key) && rawVal.trim() !== '' && !Number.isNaN(Number(rawVal))
      ? Number(rawVal)
      : rawVal;
    const next = updateBlockInTree(blocks, blockId, (b) => ({
      ...b,
      params: { ...b.params, [key]: val },
    }));
    updateBlocks(next);
  };

  const handleDeleteBlock = (blockId: string) => {
    if (pickerTarget?.parentId === blockId) {
      setPickerTarget(null);
    }
    updateBlocks(deleteBlockInTree(blocks, blockId));
  };

  const handleDropOnBlock = (targetId: string) => {
    if (!draggedBlockId || draggedBlockId === targetId) return;
    const next = reorderBlockInTree(blocks, draggedBlockId, targetId);
    setDraggedBlockId(null);
    updateBlocks(next);
  };

  const handleExportIno = () => {
    const inoSource = exportArduinoIno(code);
    const blob = new Blob([inoSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'arduinolab_sketch.ino';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setInoExported(true);
    window.setTimeout(() => setInoExported(false), 1800);
  };

  const handleImportInoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onModeChange('cpp');
    onCodeChange(text);
    e.target.value = '';
  };

  const syncScroll = () => {
    if (textareaRef.current) {
      const { scrollTop, scrollLeft } = textareaRef.current;
      if (highlightRef.current) {
        highlightRef.current.scrollTop = scrollTop;
        highlightRef.current.scrollLeft = scrollLeft;
      }
      if (gutterRef.current) {
        gutterRef.current.scrollTop = scrollTop;
      }
    }
  };

  const renderNestedPicker = (parentId: string, branch: NestedBranch) => {
    if (pickerTarget?.parentId !== parentId || pickerTarget?.branch !== branch) return null;
    return (
      <div className="rounded-lg bg-slate-950/90 border border-slate-700/80 p-1.5 flex flex-wrap gap-1">
        {BLOCK_PALETTE.map((item) => (
          <button
            key={item.kind}
            type="button"
            onClick={() => handleAddNestedBlock(parentId, branch, item)}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium hover:brightness-125 active:scale-95 transition-all ${item.color}`}
          >
            <Plus className="w-2.5 h-2.5" />
            {item.label}
          </button>
        ))}
      </div>
    );
  };

  const renderBlockCard = (block: CodeBlock, depth = 0): React.ReactNode => {
    const colorCls = BLOCK_COLOR_MAP.get(block.kind) ?? 'border-slate-600 bg-slate-900/70 text-slate-200';
    const isNestedContainer = block.kind === 'ifBlock' || block.kind === 'forLoop';
    const isBlockActive = activeBlockId === block.id;

    return (
      <div
        key={block.id}
        draggable
        onClick={(e) => {
          e.stopPropagation();
          setActiveBlockId(block.id);
          if (onHighlightPins) {
            const pins = extractPinsFromBlock(block, blocks);
            onHighlightPins(pins, block.kind);
          }
        }}
        onDragStart={(e) => {
          e.stopPropagation();
          setDraggedBlockId(block.id);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.stopPropagation();
          handleDropOnBlock(block.id);
        }}
        className={`rounded-lg border px-2.5 py-2 text-xs transition-all cursor-grab active:cursor-grabbing ${colorCls} ${
          isBlockActive ? 'ring-2 ring-cyan-400/80 shadow-md shadow-cyan-500/20' : ''
        } ${
          isNestedContainer ? 'space-y-2' : 'flex flex-wrap items-center gap-2'
        }`}
      >
        <div className={isNestedContainer ? 'flex flex-wrap items-center gap-2' : 'contents'}>
          <GripVertical className="w-3.5 h-3.5 opacity-60 shrink-0" />
          <span className="font-bold tracking-tight flex items-center gap-1">
            {block.kind === 'forLoop' && <Repeat className="w-3 h-3" />}
            {block.kind}
          </span>

          {Object.entries(block.params).map(([k, v]) => (
            <label key={k} className="inline-flex items-center gap-1 bg-slate-950/65 rounded px-1.5 py-0.5 border border-white/10">
              <span className="text-[10px] opacity-70">{k}:</span>
              <input
                type="text"
                value={String(v)}
                onChange={(e) => handleParamChange(block.id, k, e.target.value)}
                className={`${
                  k === 'condition' || k === 'text' ? 'w-24 sm:w-32' : 'w-14 sm:w-16'
                } bg-transparent text-white font-mono-code text-[11px] focus:outline-none`}
              />
            </label>
          ))}

          <button
            type="button"
            onClick={() => handleDeleteBlock(block.id)}
            className="ml-auto p-1 rounded hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition-colors"
            title="Delete block"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Nested THEN / ELSE branches for ifBlock */}
        {block.kind === 'ifBlock' && (
          <div className="space-y-2 pt-0.5">
            {/* THEN branch */}
            <div className="border-l-2 border-emerald-400/50 pl-2.5 ml-1.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Then ({block.thenBlocks?.length ?? 0})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPickerTarget((cur) =>
                      cur?.parentId === block.id && cur.branch === 'then'
                        ? null
                        : { parentId: block.id, branch: 'then' }
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Add Then
                </button>
              </div>
              {renderNestedPicker(block.id, 'then')}
              {(block.thenBlocks?.length ?? 0) === 0 ? (
                <div className="text-[10px] text-slate-400/80 italic px-1 py-0.5">
                  Empty — click &quot;+ Add Then&quot; to add actions
                </div>
              ) : (
                <div className="space-y-1.5">
                  {block.thenBlocks!.map((tb) => renderBlockCard(tb, depth + 1))}
                </div>
              )}
            </div>

            {/* ELSE branch */}
            <div className="border-l-2 border-amber-400/50 pl-2.5 ml-1.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Else ({block.elseBlocks?.length ?? 0})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPickerTarget((cur) =>
                      cur?.parentId === block.id && cur.branch === 'else'
                        ? null
                        : { parentId: block.id, branch: 'else' }
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-[10px] font-semibold transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Add Else
                </button>
              </div>
              {renderNestedPicker(block.id, 'else')}
              {(block.elseBlocks?.length ?? 0) === 0 ? (
                <div className="text-[10px] text-slate-400/80 italic px-1 py-0.5">
                  No else blocks (optional)
                </div>
              ) : (
                <div className="space-y-1.5">
                  {block.elseBlocks!.map((eb) => renderBlockCard(eb, depth + 1))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Nested BODY branch for forLoop */}
        {block.kind === 'forLoop' && (
          <div className="border-l-2 border-violet-400/50 pl-2.5 ml-1.5 space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                Loop Body ({block.bodyBlocks?.length ?? 0})
              </span>
              <button
                type="button"
                onClick={() =>
                  setPickerTarget((cur) =>
                    cur?.parentId === block.id && cur.branch === 'body'
                      ? null
                      : { parentId: block.id, branch: 'body' }
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/40 text-violet-200 text-[10px] font-semibold transition-colors"
              >
                <Plus className="w-3 h-3" />
                Add Body
              </button>
            </div>
            {renderNestedPicker(block.id, 'body')}
            {(block.bodyBlocks?.length ?? 0) === 0 ? (
              <div className="text-[10px] text-slate-400/80 italic px-1 py-0.5">
                Empty — click &quot;+ Add Body&quot; to add actions
              </div>
            ) : (
              <div className="space-y-1.5">
                {block.bodyBlocks!.map((bb) => renderBlockCard(bb, depth + 1))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderSectionBlocks = (section: 'setup' | 'loop') => {
    const list = blocks.filter((b) => b.section === section);
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
          <span className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${section === 'setup' ? 'bg-cyan-400' : 'bg-emerald-400'}`} />
            {section === 'setup' ? 'void setup() — Runs Once' : 'void loop() — Repeats Forever'}
          </span>
          <span className="text-slate-500">{list.length} blocks</span>
        </div>

        {list.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-700/80 p-3 text-center text-xs text-slate-500">
            Tap any block chip above to add to {section}()
          </div>
        )}

        {list.map((block) => renderBlockCard(block, 0))}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex rounded-lg bg-slate-900/90 p-0.5 border border-slate-700/70">
          <button
            onClick={() => onModeChange('blocks')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              mode === 'blocks'
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Blocks className="w-3.5 h-3.5" />
            Blocks
          </button>
          <button
            onClick={() => onModeChange('cpp')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              mode === 'cpp'
                ? 'bg-teal-500/25 text-teal-200 border border-teal-400/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Arduino C++
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            ref={inoFileInputRef}
            type="file"
            accept=".ino,.cpp,.c,.txt"
            onChange={handleImportInoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inoFileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition-colors"
            title="Import an Arduino .ino or .cpp sketch"
          >
            <Upload className="w-3 h-3 text-cyan-400" />
            Import .ino
          </button>
          <button
            type="button"
            onClick={handleExportIno}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition-colors"
            title="Export hardware-ready Arduino IDE .ino sketch"
          >
            <Download className="w-3 h-3 text-emerald-400" />
            {inoExported ? 'Exported!' : 'Export .ino'}
          </button>

          {/* Real-time syntax status pill */}
          {syntaxErrors.length === 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Syntax Valid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 bg-rose-950/60 border border-rose-500/40 px-2.5 py-0.5 rounded-full">
              <AlertTriangle className="w-3.5 h-3.5" />
              Line {syntaxErrors[0].line}: {syntaxErrors[0].message}
            </span>
          )}
        </div>
      </div>

      {/* Linked 3D Component Sync Badge */}
      {linkedComponentInfo && linkedComponentInfo.lines.length > 0 && (
        <div
          data-testid="linked-component-badge"
          className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-cyan-950/60 border border-cyan-400/45 text-[11px] text-cyan-100"
        >
          <span className="flex items-center gap-1.5 min-w-0 truncate">
            <Link2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="truncate">
              <strong className="text-white">Linked: {linkedComponentInfo.label}</strong>{' '}
              <span className="text-cyan-300 font-mono-code">
                ({linkedComponentInfo.pins.length > 0 ? `Pin ${linkedComponentInfo.pins.join(', ')} · ` : ''}
                {linkedComponentInfo.lines.length} {linkedComponentInfo.lines.length === 1 ? 'line' : 'lines'})
              </span>
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              const lines = linkedComponentInfo.lines;
              const targetLine = lines[jumpCursorIdx % lines.length];
              setJumpCursorIdx((i) => (i + 1) % lines.length);
              if (mode !== 'cpp') {
                onModeChange('cpp');
                requestAnimationFrame(() => scrollToCodeLine(targetLine));
              } else {
                scrollToCodeLine(targetLine);
              }
            }}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 font-semibold text-[10px] transition-colors"
          >
            <Crosshair className="w-3 h-3" />
            <span>Jump to Line</span>
          </button>
        </div>
      )}

      {/* Mode B: Syntax-Highlighted Arduino C++ Editor + Debugger */}
      {mode === 'blocks' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
          {/* Block Palette */}
          <div className="shrink-0 bg-slate-900/70 rounded-xl p-2 border border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Wand2 className="w-3 h-3 text-cyan-400" />
                Add Block To:
              </span>
              <div className="inline-flex rounded bg-slate-950 p-0.5 text-[10px]">
                <button
                  onClick={() => setAddSection('setup')}
                  className={`px-2 py-0.5 rounded ${addSection === 'setup' ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}
                >
                  setup()
                </button>
                <button
                  onClick={() => setAddSection('loop')}
                  className={`px-2 py-0.5 rounded ${addSection === 'loop' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                >
                  loop()
                </button>
              </div>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {BLOCK_PALETTE.map((item) => (
                <button
                  key={item.kind}
                  onClick={() => handleAddBlock(item)}
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium hover:brightness-125 active:scale-95 transition-all ${item.color}`}
                >
                  <Plus className="w-3 h-3" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Setup & Loop Stack */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {renderSectionBlocks('setup')}
            {renderSectionBlocks('loop')}
          </div>
        </div>
      ) : (
        /* Mode B: Syntax-Highlighted Arduino C++ Editor with Breakpoints, Debug Toolbar & Variables Watch */
        <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
          {/* Sleek Compact Debug Toolbar (shown when running) */}
          {isRunning && (
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-slate-900/95 border border-cyan-500/35 px-2.5 py-1.5 shadow-lg shadow-cyan-950/30">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPauseResume}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all active:scale-95 ${
                    debugState.paused
                      ? 'bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/50'
                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/45'
                  }`}
                  title={debugState.paused ? 'Resume execution' : 'Pause execution'}
                >
                  {debugState.paused ? (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3 h-3 fill-current" />
                      <span>Pause</span>
                    </>
                  )}
                </button>

                <button
                  onClick={onStepOver}
                  disabled={!debugState.paused}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all active:scale-95 ${
                    debugState.paused
                      ? 'bg-cyan-500/25 hover:bg-cyan-500/35 text-cyan-100 border-cyan-400/55 shadow-sm shadow-cyan-500/20 cursor-pointer'
                      : 'bg-slate-800/60 text-slate-500 border-slate-700/50 cursor-not-allowed'
                  }`}
                  title="Step Over (execute next statement)"
                >
                  <StepForward className="w-3.5 h-3.5" />
                  <span>Step Over</span>
                </button>

                {debugState.currentLine !== null && (
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono-code text-[10px] font-bold ${
                      debugState.paused
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        debugState.paused ? 'bg-amber-400' : 'bg-cyan-400 animate-pulse'
                      }`}
                    />
                    {debugState.paused ? `PAUSED L${debugState.currentLine}` : `L${debugState.currentLine}`}
                  </span>
                )}
              </div>

              {/* Execution Speed Pills */}
              <div className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-slate-400 hidden sm:block" />
                <div className="inline-flex rounded-lg bg-slate-950/90 p-0.5 border border-slate-800">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      onClick={() => onExecutionSpeedChange(spd)}
                      className={`px-1.5 py-0.5 rounded-md font-mono-code text-[10px] font-bold transition-all ${
                        executionSpeed === spd
                          ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title={`Execution speed ${spd}x`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Breakpoint Hint Strip when not running and breakpoints exist */}
          {!isRunning && breakpoints.size > 0 && (
            <div className="shrink-0 flex items-center justify-between px-2.5 py-1 rounded-lg bg-rose-950/35 border border-rose-500/30 text-[11px] text-rose-200">
              <span className="flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  {breakpoints.size} breakpoint{breakpoints.size > 1 ? 's' : ''} armed (L
                  {Array.from(breakpoints)
                    .sort((a, b) => a - b)
                    .join(', L')}
                  ) — press <strong>RUN</strong> to debug
                </span>
              </span>
              <button
                onClick={onClearBreakpoints}
                className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 transition-colors"
              >
                Clear
              </button>
            </div>
          )}

          {/* Code Editor Surface */}
          <div className="flex-1 min-h-0 relative rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950 flex font-mono-code text-xs leading-5">
            {/* Clickable Line Numbers + Breakpoint Dots + Active Arrow Gutter */}
            <div
              ref={gutterRef}
              className="w-14 shrink-0 bg-slate-900/90 border-r border-slate-800 py-2.5 select-none text-slate-500 overflow-hidden"
            >
              {codeLines.map((_, idx) => {
                const ln = idx + 1;
                const hasErr = errorLineSet.has(ln);
                const hasBp = breakpoints.has(ln);
                const isActive = isRunning && debugState.currentLine === ln;
                const isLinked = highlightedCodeLines?.has(ln) ?? false;
                return (
                  <button
                    key={ln}
                    type="button"
                    onClick={() => onToggleBreakpoint(ln)}
                    title={hasBp ? `Remove breakpoint on line ${ln}` : `Set breakpoint on line ${ln}`}
                    data-gutter-line={ln}
                    className={`group w-full h-5 flex items-center justify-between pl-1.5 pr-2 text-right transition-colors cursor-pointer ${
                      hasErr
                        ? 'text-rose-400 font-bold bg-rose-950/60'
                        : isActive
                        ? 'text-cyan-200 font-bold bg-cyan-500/20'
                        : isLinked
                        ? 'text-cyan-300 font-semibold bg-cyan-500/15'
                        : 'hover:bg-slate-800/70 hover:text-slate-300'
                    }`}
                  >
                    <span className="w-5 flex items-center justify-center gap-0.5 shrink-0">
                      {hasBp && isActive ? (
                        <span className="relative flex items-center justify-center">
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.95)] ring-1 ring-amber-300"
                            aria-label={`Breakpoint hit on line ${ln}`}
                          />
                          <span className="text-[9px] leading-none text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.95)] ml-0.5">
                            ▶
                          </span>
                        </span>
                      ) : hasBp ? (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.95)] ring-1 ring-rose-300/70"
                          aria-label={`Breakpoint on line ${ln}`}
                        />
                      ) : isActive ? (
                        <span
                          className={`text-[10px] leading-none ${
                            debugState.paused
                              ? 'text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                              : 'text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.9)]'
                          }`}
                          aria-label={`Executing line ${ln}`}
                        >
                          ▶
                        </span>
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-rose-500/0 group-hover:bg-rose-500/40 transition-colors" />
                      )}
                    </span>
                    <span className="flex-1 text-right">{ln}</span>
                  </button>
                );
              })}
            </div>

            {/* Layered Syntax Highlighter + Active Line Glow + Transparent Editable Textarea */}
            <div className="relative flex-1 min-w-0 overflow-hidden">
              <div
                ref={highlightRef}
                aria-hidden="true"
                className="absolute inset-0 p-2.5 whitespace-pre overflow-hidden pointer-events-none"
              >
                {codeLines.map((line, idx) => {
                  const ln = idx + 1;
                  const hasErr = errorLineSet.has(ln);
                  const isActive = isRunning && debugState.currentLine === ln;
                  const isLinked = highlightedCodeLines?.has(ln) ?? false;
                  const rowCls = hasErr
                    ? 'bg-rose-500/15 -mx-2.5 px-2.5'
                    : isActive
                    ? debugState.paused
                      ? 'bg-cyan-400/20 -mx-2.5 px-2.5 border-l-2 border-cyan-300 shadow-[inset_0_0_14px_rgba(34,211,238,0.22)]'
                      : 'bg-cyan-500/15 -mx-2.5 px-2.5 border-l-2 border-cyan-400/90 shadow-[inset_0_0_10px_rgba(34,211,238,0.16)]'
                    : isLinked
                    ? 'bg-cyan-500/15 -mx-2.5 px-2.5 border-l-2 border-cyan-400'
                    : '';
                  return (
                    <div key={idx} data-code-line={ln} data-linked={isLinked ? 'true' : undefined} className={`h-5 ${rowCls}`}>
                      {highlightCppLine(line)}
                    </div>
                  );
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => {
                  onCodeChange(e.target.value);
                  requestAnimationFrame(handleTextareaCursorActivity);
                }}
                onClick={handleTextareaCursorActivity}
                onKeyUp={handleTextareaCursorActivity}
                onSelect={handleTextareaCursorActivity}
                onFocus={handleTextareaCursorActivity}
                onScroll={syncScroll}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                className="relative z-10 w-full h-full p-2.5 bg-transparent text-transparent caret-cyan-400 resize-none focus:outline-none whitespace-pre overflow-auto selection:bg-cyan-500/30"
              />
            </div>
          </div>

          {/* 1-Tap Mobile Quick-Insert Chips */}
          <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0.5">
            {[
              { label: 'digitalWrite(', val: 'digitalWrite(13, HIGH);', cls: 'border-emerald-500/45 bg-emerald-950/60 text-emerald-200' },
              { label: 'digitalRead', val: 'digitalRead(2)', cls: 'border-indigo-500/45 bg-indigo-950/60 text-indigo-200' },
              { label: 'HIGH', val: 'HIGH', cls: 'border-cyan-500/45 bg-cyan-950/60 text-cyan-200' },
              { label: 'LOW', val: 'LOW', cls: 'border-slate-600 bg-slate-900 text-slate-300' },
              { label: 'delay()', val: 'delay(500);', cls: 'border-amber-500/45 bg-amber-950/60 text-amber-200' },
              { label: 'analogRead', val: 'analogRead(A0)', cls: 'border-lime-500/45 bg-lime-950/60 text-lime-200' },
              { label: 'analogWrite', val: 'analogWrite(9, 180);', cls: 'border-teal-500/45 bg-teal-950/60 text-teal-200' },
              { label: 'pinMode', val: 'pinMode(13, OUTPUT);', cls: 'border-sky-500/45 bg-sky-950/60 text-sky-200' },
              { label: 'if () {}', val: 'if (val > 500) {\n  \n}', cls: 'border-yellow-500/45 bg-yellow-950/60 text-yellow-200' },
              { label: 'else {}', val: 'else {\n  \n}', cls: 'border-yellow-500/45 bg-yellow-950/60 text-yellow-200' },
              { label: 'Serial.println', val: 'Serial.println(val);', cls: 'border-pink-500/45 bg-pink-950/60 text-pink-200' },
              { label: 'tone()', val: 'tone(8, 440);', cls: 'border-purple-500/45 bg-purple-950/60 text-purple-200' },
              { label: 'D13', val: '13', cls: 'border-indigo-500/40 bg-indigo-950/50 text-indigo-200' },
              { label: 'D9', val: '9', cls: 'border-indigo-500/40 bg-indigo-950/50 text-indigo-200' },
              { label: 'A0', val: 'A0', cls: 'border-indigo-500/40 bg-indigo-950/50 text-indigo-200' },
              { label: 'OUTPUT', val: 'OUTPUT', cls: 'border-purple-500/40 bg-purple-950/50 text-purple-200' },
              { label: 'INPUT_PULLUP', val: 'INPUT_PULLUP', cls: 'border-purple-500/40 bg-purple-950/50 text-purple-200' },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => insertQuickChip(chip.val)}
                className={`shrink-0 px-2.5 py-1 rounded-lg border border-b-[3px] font-mono-code text-[11px] font-bold active:translate-y-[1px] active:border-b-[2px] transition-all ${chip.cls}`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Collapsible Live Variables Watch Strip */}
          <div className="shrink-0 rounded-xl border border-slate-700/80 bg-slate-900/85 overflow-hidden">
            <button
              type="button"
              onClick={() => setWatchOpen((o) => !o)}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800/60 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                {watchOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                <span>Variables Watch</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-cyan-300 font-mono-code text-[10px]">
                  {variableEntries.length}
                </span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono-code">
                {isRunning
                  ? debugState.paused
                    ? 'Paused Snapshot'
                    : 'Live'
                  : 'Click line # for breakpoints'}
              </span>
            </button>

            {watchOpen && (
              <div className="px-2.5 pb-2 pt-1 border-t border-slate-800/80 max-h-24 overflow-y-auto">
                {variableEntries.length === 0 ? (
                  <div className="text-[11px] text-slate-500 italic py-0.5">
                    {isRunning
                      ? 'No local or global variables in scope yet...'
                      : 'Press RUN ▶ to watch live C++ variables update in real time.'}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {variableEntries.map(([name, val]) => {
                      const { text, cls } = formatWatchValue(val);
                      return (
                        <div
                          key={name}
                          data-watch-var={name}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950/90 border border-slate-700/70 font-mono-code text-[11px]"
                        >
                          <span className="text-cyan-300 font-semibold">{name}</span>
                          <span className="text-slate-500">=</span>
                          <span className={`font-bold ${cls}`}>{text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Serial Monitor & Plotter Drawer Component ──────────────────────────────

const PLOT_COLORS = [
  '#22d3ee', // cyan-400
  '#34d399', // emerald-400
  '#f59e0b', // amber-400
  '#f472b6', // pink-400
  '#a78bfa', // violet-400
  '#38bdf8', // sky-400
];

const MAX_PLOT_SAMPLES = 150;

function parseSerialNumbers(text: string): Record<string, number> {
  const result: Record<string, number> = {};

  // 1. Match labeled pairs like "A0=512 | Angle=90 deg" or "Dist: 28 cm"
  const labeledRe = /([A-Za-z_][A-Za-z0-9_]*)\s*[=:]\s*(-?\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = labeledRe.exec(text)) !== null) {
    const val = Number(m[2]);
    if (!Number.isNaN(val)) {
      result[m[1]] = val;
    }
  }
  if (Object.keys(result).length > 0) return result;

  // 2. Fallback: standalone numbers (e.g. "512, 90" or "28")
  const numRe = /(?:^|[\s,;|(])(-?\d+(?:\.\d+)?)(?=$|[\s,;|)%°])/g;
  const nums: number[] = [];
  while ((m = numRe.exec(text)) !== null) {
    const val = Number(m[1]);
    if (!Number.isNaN(val)) nums.push(val);
  }
  if (nums.length === 1) {
    result['Value'] = nums[0];
  } else if (nums.length > 1) {
    nums.slice(0, 6).forEach((v, idx) => {
      result[`CH${idx + 1}`] = v;
    });
  }
  return result;
}

interface SerialMonitorProps {
  logs: SerialEntry[];
  onClear: () => void;
  onSendCommand: (cmd: string) => void;
  isRunning: boolean;
}

export const SerialMonitorView: React.FC<SerialMonitorProps> = ({
  logs,
  onClear,
  onSendCommand,
  isRunning,
}) => {
  const [viewMode, setViewMode] = useState<'monitor' | 'plotter'>('monitor');
  const [plotPaused, setPlotPaused] = useState<boolean>(false);
  const [commandInput, setCommandInput] = useState<string>('');
  const [channels, setChannels] = useState<string[]>([]);
  const [latestValues, setLatestValues] = useState<Record<string, number>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const plotSamplesRef = useRef<Record<string, number>[]>([]);
  const lastLogIdRef = useRef<string | null>(null);
  const channelsRef = useRef<string[]>([]);
  const plotPausedRef = useRef<boolean>(plotPaused);
  plotPausedRef.current = plotPaused;
  const yBoundsRef = useRef<{ min: number; max: number; initialized: boolean }>({
    min: 0,
    max: 100,
    initialized: false,
  });

  // Auto-scroll monitor when new logs arrive
  useEffect(() => {
    if (viewMode === 'monitor') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, viewMode]);

  // Ingest new Serial.println() logs into plot buffer
  useEffect(() => {
    if (logs.length === 0) {
      plotSamplesRef.current = [];
      lastLogIdRef.current = null;
      channelsRef.current = [];
      setChannels([]);
      setLatestValues({});
      yBoundsRef.current = { min: 0, max: 100, initialized: false };
      return;
    }

    let startIdx = 0;
    if (lastLogIdRef.current) {
      const idx = logs.findIndex((l) => l.id === lastLogIdRef.current);
      if (idx >= 0) startIdx = idx + 1;
    }
    if (startIdx >= logs.length) return;

    const newEntries = logs.slice(startIdx);
    lastLogIdRef.current = logs[logs.length - 1].id;

    if (plotPausedRef.current) return;

    let added = false;
    let nextChannels = [...channelsRef.current];
    let lastSample: Record<string, number> | null = null;

    for (const entry of newEntries) {
      if (entry.isInput) continue;
      const parsed = parseSerialNumbers(entry.text);
      const keys = Object.keys(parsed);
      if (keys.length === 0) continue;

      for (const k of keys) {
        if (!nextChannels.includes(k) && nextChannels.length < 6) {
          nextChannels.push(k);
        }
      }
      plotSamplesRef.current.push(parsed);
      if (plotSamplesRef.current.length > MAX_PLOT_SAMPLES) {
        plotSamplesRef.current.shift();
      }
      lastSample = parsed;
      added = true;
    }

    if (added) {
      if (nextChannels.length !== channelsRef.current.length) {
        channelsRef.current = nextChannels;
        setChannels(nextChannels);
      }
      if (lastSample) {
        setLatestValues((prev) => ({ ...prev, ...lastSample }));
      }
    }
  }, [logs]);

  // 60 FPS Canvas Rendering Loop for Serial Plotter
  useEffect(() => {
    if (viewMode !== 'plotter') return;
    const canvas = canvasRef.current;
    const container = canvasContainerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = container.clientWidth;
    let height = container.clientHeight;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(100, container.clientWidth);
      height = Math.max(80, container.clientHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Dark-cyber background
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, width, height);

      const padLeft = 42;
      const padRight = 10;
      const padTop = 12;
      const padBottom = 14;
      const plotW = Math.max(20, width - padLeft - padRight);
      const plotH = Math.max(20, height - padTop - padBottom);

      // Subtle cyber grid
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
      ctx.lineWidth = 1;
      const hRows = 4;
      for (let i = 0; i <= hRows; i++) {
        const y = padTop + (plotH * i) / hRows;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
      }
      const vCols = 6;
      for (let i = 0; i <= vCols; i++) {
        const x = padLeft + (plotW * i) / vCols;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
      }

      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const samples = plotSamplesRef.current;
      const activeChannels = channelsRef.current;

      if (samples.length === 0 || activeChannels.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Waiting for numeric Serial.println() data...', width / 2, height / 2 - 6);
        ctx.fillStyle = '#475569';
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('e.g. "A0=512 | Angle=90" or "Dist: 28 cm"', width / 2, height / 2 + 12);
        rafId = requestAnimationFrame(draw);
        return;
      }

      // Compute target Y-axis bounds across all samples
      let targetMin = Infinity;
      let targetMax = -Infinity;
      for (const s of samples) {
        for (const ch of activeChannels) {
          const v = s[ch];
          if (typeof v === 'number' && Number.isFinite(v)) {
            if (v < targetMin) targetMin = v;
            if (v > targetMax) targetMax = v;
          }
        }
      }

      if (!Number.isFinite(targetMin) || !Number.isFinite(targetMax)) {
        targetMin = 0;
        targetMax = 100;
      } else if (targetMin === targetMax) {
        targetMin -= 5;
        targetMax += 5;
      } else {
        const span = targetMax - targetMin;
        targetMin -= span * 0.1;
        targetMax += span * 0.1;
      }

      // Smoothly interpolate Y bounds
      if (!yBoundsRef.current.initialized) {
        yBoundsRef.current = { min: targetMin, max: targetMax, initialized: true };
      } else {
        yBoundsRef.current.min += (targetMin - yBoundsRef.current.min) * 0.18;
        yBoundsRef.current.max += (targetMax - yBoundsRef.current.max) * 0.18;
      }

      const minY = yBoundsRef.current.min;
      const maxY = yBoundsRef.current.max;
      const rangeY = Math.max(0.001, maxY - minY);

      // Y-axis tick labels
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= hRows; i++) {
        const val = maxY - (rangeY * i) / hRows;
        const y = padTop + (plotH * i) / hRows;
        const label = Math.abs(val) >= 100 ? Math.round(val).toString() : val.toFixed(1);
        ctx.fillText(label, padLeft - 6, y);
      }

      // Plot each channel
      const stepX = plotW / Math.max(1, MAX_PLOT_SAMPLES - 1);
      const startOffset = MAX_PLOT_SAMPLES - samples.length;

      activeChannels.forEach((ch, chIdx) => {
        const color = PLOT_COLORS[chIdx % PLOT_COLORS.length];
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;

        let started = false;
        let lastX = 0;
        let lastY = 0;

        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const val = samples[i][ch];
          if (typeof val !== 'number' || !Number.isFinite(val)) continue;
          const x = padLeft + (startOffset + i) * stepX;
          const norm = (val - minY) / rangeY;
          const y = padTop + plotH - norm * plotH;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
          lastX = x;
          lastY = y;
        }
        ctx.stroke();

        // Glowing endpoint dot
        if (started) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [viewMode]);

  const handleClearPlot = () => {
    plotSamplesRef.current = [];
    channelsRef.current = [];
    setChannels([]);
    setLatestValues({});
    yBoundsRef.current = { min: 0, max: 100, initialized: false };
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;
    onSendCommand(trimmed);
    setCommandInput('');
  };

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Header Bar with 1-Tap Monitor / Plotter Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <div className="inline-flex rounded-lg bg-slate-900/90 p-0.5 border border-slate-700/70">
            <button
              type="button"
              onClick={() => setViewMode('monitor')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                viewMode === 'monitor'
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3 h-3" />
              Monitor
            </button>
            <button
              type="button"
              onClick={() => setViewMode('plotter')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                viewMode === 'plotter'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3 h-3" />
              Plotter
            </button>
          </div>

          <span className="hidden sm:inline-block text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300">
            9600 baud
          </span>
          {isRunning && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {viewMode === 'plotter' ? (
            <>
              <button
                type="button"
                onClick={() => setPlotPaused((p) => !p)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  plotPaused
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40'
                }`}
              >
                {plotPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {plotPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={handleClearPlot}
                className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
              >
                Clear Plot
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClear}
              className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area: Monitor Text OR Live 60 FPS Canvas Plotter */}
      {viewMode === 'monitor' ? (
        <div className="flex-1 min-h-0 rounded-xl bg-slate-950 border border-slate-800 p-2.5 overflow-y-auto font-mono-code text-xs space-y-1">
          {logs.length === 0 ? (
            <div className="text-slate-500 italic py-4 text-center">
              Press RUN ▶ to see Serial.println() output here...
            </div>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="flex gap-2 leading-relaxed">
                <span className="text-slate-600 shrink-0 select-none">[{entry.timestamp}]</span>
                <span className={entry.isInput ? 'text-cyan-300 font-semibold break-all' : 'text-emerald-300 break-all'}>
                  {entry.text}
                </span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          {/* Channel Legend & Current Value Pills */}
          {channels.length > 0 && (
            <div className="shrink-0 flex flex-wrap items-center gap-1.5 px-1">
              {channels.map((ch, idx) => {
                const color = PLOT_COLORS[idx % PLOT_COLORS.length];
                const val = latestValues[ch];
                const formatted =
                  val === undefined
                    ? '--'
                    : Number.isInteger(val)
                    ? String(val)
                    : val.toFixed(1);
                return (
                  <div
                    key={ch}
                    data-plot-channel={ch}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 font-mono-code text-[11px]"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
                    />
                    <span className="text-slate-300 font-semibold">{ch}</span>
                    <span className="font-bold" style={{ color }}>
                      {formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* 60 FPS Dark-Cyber Canvas */}
          <div
            ref={canvasContainerRef}
            className="flex-1 min-h-0 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden relative"
          >
            <canvas ref={canvasRef} className="block w-full h-full" />
          </div>
        </div>
      )}

      {/* Interactive Serial Command Input Bar */}
      <form onSubmit={handleSend} className="shrink-0 flex items-center gap-1.5">
        <input
          type="text"
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          placeholder="Type command & press Enter..."
          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700/80 text-xs font-mono-code text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/70"
        />
        <button
          type="submit"
          disabled={!commandInput.trim()}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 disabled:pointer-events-none text-cyan-200 border border-cyan-500/40 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
