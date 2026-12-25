/** Bottom dock and drawer: parts, code, learn, serial and pins. */

import React from 'react';
import {
  Activity, BookOpen, Bot, ChevronDown, Code2, Gauge, Layers, Sparkles, Terminal,
} from 'lucide-react';
import { ComponentGuideInfo } from '../../data/ComponentGuideData';
import { WorkbenchHUDProps } from './types';
import { LearnTab } from './LearnTab';
import { PartsTab } from './PartsTab';
import { PinoutTab } from './PinoutTab';
import { t } from '../../i18n';

const CodeEditorDrawer = React.lazy(() => import('../CodeEditorDrawer').then((m) => ({ default: m.CodeEditorDrawer })));
const SerialMonitorView = React.lazy(() => import('../CodeEditorDrawer').then((m) => ({ default: m.SerialMonitorView })));

export function BottomDock(props: WorkbenchHUDProps & { onOpenGuide: (guide: ComponentGuideInfo) => void }) {
  const {
    activeProject,
    isRunning,
    drawerOpen,
    onToggleDrawer,
    activeTab,
    onTabChange,
    codeMode,
    onCodeModeChange,
    blocks,
    onBlocksChange,
    code,
    onCodeChange,
    syntaxErrors,
    serialLogs,
    onClearSerial,
    onSendSerial,
    debugState,
    breakpoints,
    onToggleBreakpoint,
    onClearBreakpoints,
    executionSpeed,
    onExecutionSpeedChange,
    onPauseResume,
    onStepOver,
    onHighlightCodePins,
    highlightedCodeLines,
    linkedComponentInfo,
    jumpToLineSignal,
    probeMode,
    onToggleProbeMode,
    roverArenaMode,
    onToggleRoverArena,
    stageMode,
    onToggleStageMode,
    onOpenGuide,
  } = props;

  return (
    <>
      {/* ─── BOTTOM THUMB-ZONE DOCK & MOBILE BOTTOM SHEET ────────────────── */}
      <aside
        data-testid="bottom-dock"
        className={`fixed z-30 left-0 right-0 transition-all duration-300 ease-out ${
          drawerOpen
            ? 'h-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+var(--dock-safe-bottom,0px))]'
            : 'h-[calc(62px+var(--dock-safe-bottom,0px))]'
        }`}
        style={{ bottom: 'var(--ad-dock-bottom, 0px)' }}
      >
        <div className="glass-panel h-full rounded-t-3xl flex flex-col overflow-hidden shadow-2xl shadow-black/80 border-t border-cyan-500/35 safe-bottom">
          {/* Primary Ergonomic Thumb-Zone Dock */}
          <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 border-b border-slate-800/80 shrink-0 bg-slate-950/75">
            <div className={`grid ${activeProject.isSandbox ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5 flex-1`}>
              <button
                onClick={() => {
                  onTabChange('components');
                  if (!drawerOpen || activeTab !== 'components') {
                    if (!drawerOpen) onToggleDrawer();
                  } else {
                    onToggleDrawer();
                  }
                }}
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  drawerOpen && activeTab === 'components'
                    ? 'btn-3d-teal'
                    : 'btn-3d-slate'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Parts')}</span>
              </button>

              <button
                onClick={() => {
                  onTabChange('code');
                  if (!drawerOpen || activeTab !== 'code') {
                    if (!drawerOpen) onToggleDrawer();
                  } else {
                    onToggleDrawer();
                  }
                }}
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  drawerOpen && activeTab === 'code'
                    ? 'btn-3d-cyan'
                    : 'btn-3d-slate'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Code')}</span>
              </button>

              <button
                onClick={onToggleProbeMode}
                data-testid="probe-mode-toggle"
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  probeMode ? 'btn-3d-rose' : 'btn-3d-slate'
                }`}
                title={t('Toggle Virtual Multimeter & Oscilloscope Scope')}
              >
                <Gauge className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Scope')}</span>
              </button>

              {!activeProject.isSandbox &&
                (activeProject.id === 'autonomous-obstacle-rover' ? (
                  <button
                    onClick={onToggleRoverArena}
                    data-testid="rover-arena-toggle"
                    data-tour="rover-btn"
                    className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                      roverArenaMode ? 'btn-3d-amber' : 'btn-3d-slate'
                    }`}
                    title={t('Toggle 3D Autonomous Rover Arena')}
                  >
                    <Bot className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Rover')}</span>
                  </button>
                ) : (
                  <button
                    onClick={onToggleStageMode}
                    data-testid="stage-mode-toggle"
                    data-tour="stage-btn"
                    className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                      stageMode ? 'btn-3d-amber' : 'btn-3d-slate'
                    }`}
                    title={t('Open Real-World 3D Visual Simulation for this project')}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('3D Scene')}</span>
                  </button>
                ))}
            </div>

            {drawerOpen && (
              <button
                onClick={onToggleDrawer}
                className="btn-3d btn-3d-slate p-1.5 shrink-0 rounded-xl"
                title={t('Collapse Sheet')}
                aria-label={t('Collapse Sheet')}
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Secondary Sheet Sub-Tabs when Drawer is Open (Learn / Serial / Pins) */}
          {drawerOpen && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/70 border-b border-slate-800/80 shrink-0 overflow-x-auto">
              {(
                [
                  { id: 'components', label: t('3D Parts'), icon: Layers },
                  { id: 'code', label: t('Code & Blocks'), icon: Code2 },
                  { id: 'learn', label: t('Learn'), icon: BookOpen },
                  { id: 'serial', label: t('Serial'), icon: Terminal },
                  { id: 'pinout', label: t('Pins'), icon: Activity },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    data-tour={tab.id === 'learn' ? 'learn-tab' : undefined}
                    onClick={() => onTabChange(tab.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{tab.label}</span>
                    {tab.id === 'serial' && serialLogs.length > 0 && (
                      <span className="px-1.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px]">
                        {serialLogs.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Drawer Content */}
          {drawerOpen && (
            <div className="flex-1 min-h-0 p-3 overflow-hidden">
              {/* TAB 1: COMPONENTS CATALOG */}
              {activeTab === 'components' && <PartsTab {...props} onOpenGuide={onOpenGuide} />}

              {/* TAB 2: CODE (BLOCKS + C++) */}
              {activeTab === 'code' && (
                <React.Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">{t('Loading Code Editor…')}</div>
                  }
                >
                  <CodeEditorDrawer
                    mode={codeMode}
                    onModeChange={onCodeModeChange}
                    blocks={blocks}
                    onBlocksChange={onBlocksChange}
                    code={code}
                    onCodeChange={onCodeChange}
                    syntaxErrors={syntaxErrors}
                    isRunning={isRunning}
                    debugState={debugState}
                    breakpoints={breakpoints}
                    onToggleBreakpoint={onToggleBreakpoint}
                    onClearBreakpoints={onClearBreakpoints}
                    executionSpeed={executionSpeed}
                    onExecutionSpeedChange={onExecutionSpeedChange}
                    onPauseResume={onPauseResume}
                    onStepOver={onStepOver}
                    onHighlightPins={onHighlightCodePins}
                    highlightedCodeLines={highlightedCodeLines}
                    linkedComponentInfo={linkedComponentInfo}
                    jumpToLineSignal={jumpToLineSignal}
                  />
                </React.Suspense>
              )}

              {activeTab === 'learn' && <LearnTab {...props} />}

              {/* TAB 3: SERIAL MONITOR */}
              {activeTab === 'serial' && (
                <React.Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">{t('Loading Serial Monitor…')}</div>
                  }
                >
                  <SerialMonitorView
                    logs={serialLogs}
                    onClear={onClearSerial}
                    onSendCommand={onSendSerial}
                    isRunning={isRunning}
                  />
                </React.Suspense>
              )}

              {activeTab === 'pinout' && <PinoutTab {...props} />}
            </div>
          )}
        </div>
      </aside>

    </>
  );
}
