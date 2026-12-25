/**
 * WorkbenchHUD.tsx
 * Composes the glassmorphic HUD drawn over the 3D workbench. Each area lives in ./hud.
 */

import { useState } from 'react';
import { ComponentGuideInfo } from '../data/ComponentGuideData';
import { BottomDock } from './hud/BottomDock';
import { CameraDock } from './hud/CameraDock';
import { ContextStack } from './hud/ContextStack';
import { PartGuideModal } from './hud/PartGuideModal';
import { ShareCardModal } from './hud/ShareCardModal';
import { Toasts } from './hud/Toasts';
import { TopBar } from './hud/TopBar';
import { VictoryModal } from './hud/VictoryModal';
import { WorkbenchHUDProps } from './hud/types';

export function WorkbenchHUD(props: WorkbenchHUDProps) {
  const [partGuide, setPartGuide] = useState<ComponentGuideInfo | null>(null);

  return (
    <>
      <TopBar {...props} />
      <Toasts {...props} />
      <ContextStack {...props} />
      <CameraDock {...props} />
      <BottomDock {...props} onOpenGuide={setPartGuide} />

      {/* Solid backing for the native AdMob banner, so it never overlaps content */}
      <div className="ad-banner-dock-bg" aria-hidden="true" data-testid="ad-banner-dock-bg" />

      <VictoryModal {...props} />
      <ShareCardModal {...props} />
      {partGuide && <PartGuideModal guide={partGuide} onClose={() => setPartGuide(null)} />}
    </>
  );
}
