/** Builds, downloads and shares the circuit snapshot card. */

import { RefObject, useState } from 'react';
import { audioSynth } from '../engine/AudioSynth';
import type { ThreeWorkbench } from '../three/ThreeWorkbench';
import { CircuitAlert, CircuitComponent, JumperWire, RoboticsProject } from '../types/circuit';
import { monetizationService } from '../utils/MonetizationService';
import { dataUrlToBlob, generateShareCardPng } from '../utils/ShareCardGenerator';
import { t } from '../i18n';

interface ShareCardOptions {
  workbenchRef: RefObject<ThreeWorkbench | null>;
  activeProject: RoboticsProject;
  components: CircuitComponent[];
  wires: JumperWire[];
  code: string;
  completedChallenges: Set<string>;
  projectStars: Record<string, number>;
  reactionScoreMs: number | null;
  pushAlert: (severity: CircuitAlert['severity'], title: string, message: string) => void;
}

export function useShareCard({
  workbenchRef, activeProject, components, wires, code, completedChallenges, projectStars, reactionScoreMs, pushAlert,
}: ShareCardOptions) {
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);

  const handleShareCircuit = async () => {
    const snapshotDataUrl = workbenchRef.current?.captureSnapshotDataUrl() ?? '';
    let highlightMetric: string | undefined;
    if (activeProject.id === 'reaction-time-game') {
      const score = reactionScoreMs;
      if (score !== null) {
        const tier =
          score < 180 ? 'GODLIKE REFLEX' : score < 250 ? 'PRO REFLEX' : score < 350 ? 'FAST REFLEX' : 'REFLEX RUN';
        highlightMetric = `${score} ms · ${tier}`;
      }
    }
    try {
      const cardDataUrl = await generateShareCardPng({
        snapshotDataUrl,
        projectTitle: activeProject.title,
        isCompleted: completedChallenges.has(activeProject.id),
        stars: projectStars[activeProject.id] ?? 3,
        partsCount: components.length,
        wiresCount: wires.length,
        code,
        highlightMetric,
      });
      setShareCardUrl(cardDataUrl);
      audioSynth.playSuccessChime();
    } catch {
      pushAlert('error', t('Snapshot Failed'), t('Unable to capture the 3D circuit snapshot.'));
    }
  };

  const handleDownloadShareCard = () => {
    if (!shareCardUrl) return;
    const slug = activeProject.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = shareCardUrl;
    link.download = `arduinolab-3d-${slug || 'circuit'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    audioSynth.playSuccessChime();
    pushAlert('success', t('PNG Downloaded!'), t('Your 1200×675 ArduinoLab 3D snapshot card was saved.'));
    monetizationService.showInterstitialIfReady().catch(() => {});
  };

  const handleShareOrCopyCard = async () => {
    if (!shareCardUrl) return;
    const blob = dataUrlToBlob(shareCardUrl);
    const filename = 'arduinolab-3d-snapshot.png';
    const file = new File([blob], filename, { type: 'image/png' });

    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: t('ArduinoLab 3D — {0}', activeProject.title),
          text: t('Check out my 3D Arduino robotics build ({0} parts, {1} wires)!', components.length, wires.length),
          files: [file],
        });
        pushAlert('success', t('Shared!'), t('Your 3D circuit snapshot card was shared.'));
        monetizationService.showInterstitialIfReady().catch(() => {});
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        audioSynth.playSuccessChime();
        pushAlert('success', t('Image Copied!'), t('PNG snapshot copied to clipboard — ready to paste!'));
        monetizationService.showInterstitialIfReady().catch(() => {});
        return;
      }
    } catch {
      // Fallback below if clipboard image write is blocked
    }

    handleDownloadShareCard();
  };

  return { shareCardUrl, setShareCardUrl, handleShareCircuit, handleDownloadShareCard, handleShareOrCopyCard };
}
