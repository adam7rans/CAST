import React from 'react';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';
import { MenuItem } from './ui/Menu';
import { setRoundedCorners, useRoundedCorners } from './preview/roundedCorners';

const ratios = { '1920x1080': '16:9', '1080x1080': '1:1', '1080x1350': '4:5', '1080x1920': '9:16' };

export function FramePicker(
  p: Pick<
    SidebarPanelProps,
    'activeGuide' | 'availableGuides' | 'setActiveGuide' | 'cropToGuide' | 'setCropToGuide'
  > & { sizeLabel?: string; pinned?: boolean },
) {
  const rounded = useRoundedCorners();
  return (
    <Popover
      className="push"
      pinned={p.pinned}
      align="right"
      title={p.sizeLabel ? 'Change frame' : 'Frame and crop'}
      trigger={() =>
        p.sizeLabel ? (
          <>
            {p.sizeLabel}
            <Icon name="crop" />
          </>
        ) : (
          <>
            <Icon name="crop" />
            {p.activeGuide ? (p.cropToGuide ? 'Crop ' : 'Guide ') + ratios[p.activeGuide] : 'Frame'}
            <Icon name="chev" />
          </>
        )
      }
    >
      <MenuItem dismiss={false} checked={!p.activeGuide} onClick={() => { p.setActiveGuide(null); p.setCropToGuide(false); }}>
        None
      </MenuItem>
      {p.availableGuides.map((g) => (
        <MenuItem key={g.key} dismiss={false} checked={p.activeGuide === g.key} hint={g.label}
          onClick={() => p.setActiveGuide(g.key)}>
          {ratios[g.key]}
        </MenuItem>
      ))}
      {p.activeGuide && (
        <label className="field">
          Crop output
          <input type="checkbox" checked={p.cropToGuide} onChange={(e) => p.setCropToGuide(e.target.checked)} />
        </label>
      )}
      <label className="field">
        Round corners
        <input type="checkbox" checked={rounded} onChange={(e) => setRoundedCorners(e.target.checked)} />
      </label>
    </Popover>
  );
}
