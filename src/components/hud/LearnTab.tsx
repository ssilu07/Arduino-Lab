/** Theory, wiring table and quiz for the active project. */

import { MicroQuizCard } from '../MicroQuizCard';
import { PROJECT_QUIZZES } from '../../data/GamificationData';
import {
  GraduationCap,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function LearnTab(props: WorkbenchHUDProps) {
  const {
    activeProject,
    completedQuizzes,
    onCompleteQuiz,
    onStartTutorial,
    onToggleDrawer,
  } = props;

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-3 text-xs">
      {!activeProject.isSandbox && PROJECT_QUIZZES[activeProject.id] && (
        <MicroQuizCard
          projectId={activeProject.id}
          projectTitle={activeProject.title}
          savedScore={completedQuizzes[activeProject.id]}
          onCompleteQuiz={onCompleteQuiz}
        />
      )}

      <div className="rounded-xl bg-gradient-to-br from-cyan-950/70 to-slate-900/90 border border-cyan-500/30 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-cyan-200 text-sm">{activeProject.title}</span>
          <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-semibold border border-cyan-400/30">
            {activeProject.difficulty}
          </span>
        </div>
        <p className="text-slate-300 leading-relaxed">
          {activeProject.learnGuide?.howItWorks ?? activeProject.description}
        </p>
        <button
          onClick={() => {
            onToggleDrawer();
            onStartTutorial();
          }}
          className="btn-3d btn-3d-amber w-full py-1.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5"
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>{t('Start 3D Step-by-Step Tutorial')}</span>
        </button>
      </div>

      {activeProject.learnGuide?.keyConcepts && (
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-300">{t('Code & Electronics Concepts')}</h4>
          <div className="space-y-1.5">
            {activeProject.learnGuide.keyConcepts.map((kc) => (
              <div
                key={kc.term}
                className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2"
              >
                <div className="font-mono-code font-bold text-teal-300 text-[11px]">{kc.term}</div>
                <div className="text-slate-300 text-[11px] mt-0.5 leading-snug">{kc.explanation}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeProject.learnGuide?.wiringTable && (
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">{t('Pin-by-Pin Wiring Guide')}</h4>
          <div className="rounded-xl border border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="py-1.5 px-2">{'Arduino'}</th>
                  <th className="py-1.5 px-2">{t('Connect To')}</th>
                  <th className="py-1.5 px-2">{t('Why')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 bg-slate-950/70">
                {activeProject.learnGuide.wiringTable.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-2 font-mono-code font-bold text-cyan-300">{row.from}</td>
                    <td className="py-1.5 px-2 font-mono-code text-slate-200">{row.to}</td>
                    <td className="py-1.5 px-2 text-slate-400">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
