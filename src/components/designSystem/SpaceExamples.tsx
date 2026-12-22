import React, { useState } from 'react';
import '../panels/inspector.css';
import { DialogPreview } from '../ui/Dialog';
import { FramePicker } from '../FramePicker';
import { FillerWordsSection } from '../panels/FillerWordsSection';
import type { FillerCategoryId } from '../../lib/fillerDetector';
import type { Note } from './Annotated';

const noop = () => {};

function RenameDialog() {
  return (
    <div className="anat-dialog">
      <DialogPreview opts={{ title: 'Rename project', message: 'Shown on the projects screen.', defaultValue: 'Interview with Sam' }} />
    </div>
  );
}

function CropMenu() {
  return (
    <div className="anat-menu">
      <FramePicker pinned activeGuide="1080x1920" cropToGuide setActiveGuide={noop} setCropToGuide={noop}
        availableGuides={[
          { key: '1920x1080', label: 'Landscape' }, { key: '1080x1080', label: 'Square' },
          { key: '1080x1350', label: 'Portrait' }, { key: '1080x1920', label: 'Vertical' },
        ] as never} />
    </div>
  );
}

function FillerPanel() {
  const [categories, setCategories] = useState<FillerCategoryId[]>(['interjection', 'like']);
  return (
    <div className="inspector anat-panel">
      <div className="cast-scroll">
        <FillerWordsSection hasTranscript fillerCutCount={4} customCutCount={2} showFillerCuts setShowFillerCuts={noop}
          fillerCategories={categories} setFillerCategories={setCategories}
          onDetectFillers={noop} onClearFillerCuts={noop} customPaddingMs={100} setCustomPaddingMs={noop} />
      </div>
    </div>
  );
}

export const EXAMPLES: { id: string; name: string; Component: React.FC; notes: Note[] }[] = [
  { id: 'dialog', name: 'Dialog', Component: RenameDialog, notes: [
    { token: '--radius-lg', use: 'dialog corners', side: 'left', el: '.dialog', measure: 'radius', corner: 'tl' },
    { token: '--sp-2', use: 'title to text', side: 'left', el: '.dialog h2', to: '.dialog p', measure: 'gap' },
    { token: '--sp-1', use: 'above the field', side: 'left', el: '.dialog input', measure: 'margin' },
    { token: '--control-h', use: 'field height', side: 'right', el: '.dialog input', measure: 'height' },
    { token: '--radius', use: 'field corners', side: 'left', el: '.dialog input', measure: 'radius', corner: 'bl' },
    { token: '--control-h-lg', use: 'main button', side: 'right', el: '[data-confirm]', measure: 'height' },
  ] },
  { id: 'menu', name: 'Menu', Component: CropMenu, notes: [
    { token: '--control-h', use: 'button height', side: 'left', el: '.popup > button', measure: 'height' },
    { token: '--radius', use: 'button corners', side: 'right', el: '.popup > button', measure: 'radius', corner: 'tr' },
    { token: '--radius-lg', use: 'menu corners', side: 'right', el: '.pop-content', measure: 'radius', corner: 'br' },
    { token: '--sp-3', use: 'menu padding', side: 'left', el: '.pop-content', measure: 'pad' },
    { token: '--radius-sm', use: 'menu rows', side: 'left', el: '.menu-item[aria-checked=true]', measure: 'radius', corner: 'bl' },
  ] },
  { id: 'panel', name: 'Edit panel', Component: FillerPanel, notes: [
    { token: '--sp-4', use: 'panel padding', side: 'left', el: '.cast-scroll', measure: 'pad' },
    { token: '--radius', use: 'button corners', side: 'left', el: 'button[aria-pressed=true]', measure: 'radius', corner: 'tl' },
    { token: '--control-h', use: 'button height', side: 'left', el: '[data-row=detect] .action', measure: 'height' },
    { token: '--sp-2', use: 'button to count', side: 'right', el: '[data-row=detect] .action', to: '[data-row=detect] span', measure: 'gap', low: true },
  ] },
];
