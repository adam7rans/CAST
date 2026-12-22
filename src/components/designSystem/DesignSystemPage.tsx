import React, { useEffect, useRef, useState } from 'react';
import './ds.css';
import { ColorSection } from './Foundations';
import { SpaceSection } from './SpaceSection';
import { TypeSection } from './TypeSection';
import { GridSection } from './GridSection';
import { PanelSection } from './PanelSection';
import { ReadabilitySection } from './ReadabilitySection';
import { ButtonsSection, ControlsSection, MenusSection, StatesSection } from './ComponentsDemo';
import { AlertsSection, DialogsSection, StatusSection, ToastsSection } from './FeedbackDemo';
import { GapsSection, InputsSection } from './InputsDemo';
import { PipelineDemo } from './PipelineDemo';
import { MotionSection } from './MotionSection';
import { useTheme } from '../ui/theme';
import { ThemeButton } from './PageControls';
import { Icon } from '../ui/Icon';

/**
 * CAST's living design system: opened at /design-system. Every specimen is
 * the real component with the real tokens, so this page can't drift from the
 * app. It never loads a project, so nothing here can save.
 */
const NAV: [string, [string, string][]][] = [
  ['Foundations', [['color', 'Color'], ['type', 'Type'], ['readability', 'Readability'], ['space', 'Space and shape'], ['motion', 'Motion']]],
  ['Components', [['panel', 'Inspector panel'], ['grid', 'Projects grid'], ['buttons', 'Buttons'], ['menus', 'Dropdowns and menus'], ['controls', 'Tabs, chips, switches'], ['pipeline', 'Effect pipeline'], ['inputs', 'Inputs and details'], ['states', 'States']]],
  ['Feedback', [['toasts', 'Toasts'], ['status', 'Status and progress'], ['alerts', 'Alerts'], ['dialogs', 'Dialogs']]],
  ['Review', [['gaps', 'Not on the system yet']]],
];

export type Nav = [string, [string, string][]][];
const IDS = NAV.flatMap(([, links]) => links.map(([id]) => id));

/** The section being read: the last one whose top has passed a line a third of the way down the page. */
export function useActiveSection(page: React.RefObject<HTMLDivElement>, IDS: string[]) {
  const [active, setActive] = useState(IDS[0]);
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const update = () => {
      const line = el.getBoundingClientRect().top + el.clientHeight / 3;
      let current = IDS[0];
      for (const id of IDS) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= line) current = id;
      }
      // At the very bottom the last sections may never reach the line.
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) current = IDS[IDS.length - 1];
      setActive(current);
    };
    const target = location.hash.slice(1);
    if (IDS.includes(target)) document.getElementById(target)?.scrollIntoView({ behavior: 'instant' });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [page, IDS]);
  return active;
}

export const DesignSystemPage: React.FC = () => {
  const page = useRef<HTMLDivElement>(null);
  const active = useActiveSection(page, IDS);
  const [theme, setTheme] = useTheme('cast.theme', 'dark');
  return (
  <div className="ds-page" ref={page}>
    <nav className="ds-nav" aria-label="Design system sections">
      <a href="/" style={{ marginBottom: 12 }}><Icon name="chevR" style={{ transform: 'rotate(180deg)' }} />Back to CAST</a>
      {NAV.map(([group, links]) => (
        <React.Fragment key={group}>
          <div className="ds-group">{group}</div>
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a>
          ))}
        </React.Fragment>
      ))}
      <div className="ds-nav-foot">
        <ThemeButton theme={theme} onChange={setTheme} />
      </div>
    </nav>
    <main className="ds-main">
      <header>
        <h1>CAST design system</h1>
        <p className="ds-lede">
          The editor has a dark and a light mode, with PP Mori and a gradient called Playgrade.
          Try the controls here without changing your projects. The examples share the editor’s components and{' '}
          <code>tokens.css</code>.
        </p>
      </header>
      <ColorSection />
      <TypeSection />
      <ReadabilitySection />
      <SpaceSection />
      <MotionSection />
      <PanelSection />
      <GridSection />
      <ButtonsSection />
      <MenusSection />
      <ControlsSection />
      <PipelineDemo />
      <InputsSection />
      <StatesSection />
      <ToastsSection />
      <StatusSection />
      <AlertsSection />
      <DialogsSection />
      <GapsSection />
    </main>
  </div>
  );
};
