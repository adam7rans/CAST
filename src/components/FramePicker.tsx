import React from 'react';
import type { SidebarPanelProps } from './panels/SidebarPanel.types';
import { Icon } from './ui/Icon';
import { Popover } from './ui/Popover';

const ratios = { '1920x1080': '16:9', '1080x1080': '1:1', '1080x1350': '4:5', '1080x1920': '9:16' };

export function FramePicker(
  p: Pick<
    SidebarPanelProps,
    'activeGuide' | 'availableGuides' | 'setActiveGuide' | 'cropToGuide' | 'setCropToGuide'
  > & { sizeLabel?: string },
) {
  return (
    <Popover
      className="push"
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
      <label className="field">
        Frame
        <select
          value={p.activeGuide ?? ''}
          onChange={(e) => {
            const guide = p.availableGuides.find((g) => g.key === e.target.value);
            p.setActiveGuide(guide?.key ?? null);
            if (!guide) p.setCropToGuide(false);
          }}
        >
          <option value="">None</option>
          {p.availableGuides.map((g) => (
            <option key={g.key} value={g.key}>
              {ratios[g.key]} · {g.label}
            </option>
          ))}
        </select>
      </label>
      {p.activeGuide && (
        <label className="field">
          Crop output
          <input type="checkbox" checked={p.cropToGuide} onChange={(e) => p.setCropToGuide(e.target.checked)} />
        </label>
      )}
    </Popover>
  );
}
