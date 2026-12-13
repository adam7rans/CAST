import React, { useEffect, useRef, useState } from 'react';
import './ds.css';
import { ColorSection, SpaceSection, TypeSection } from './Foundations';
import { ButtonsSection, ControlsSection, MenusSection, StatesSection } from './ComponentsDemo';
import { AlertsSection, DialogsSection, StatusSection, ToastsSection } from './FeedbackDemo';
import { GapsSection, InputsSection } from './InputsDemo';
import { Icon } from '../ui/Icon';

/**
 * CAST's living design system: opened at /design-system. Every specimen is
 * the real component with the real tokens, so this page can't drift from the
 * app. It never loads a project, so nothing here can save.
 */
const NAV: [string, [string, string][]][] = [
  ['Foundations', [['color', 'Color'], ['type', 'Type'], ['space', 'Space and shape']]],
  ['Components', [['buttons', 'Buttons'], ['menus', 'Dropdowns and menus'], ['controls', 'Tabs, chips, switches'], ['inputs', 'Inputs and details'], ['states', 'States']]],
  ['Feedback', [['toasts', 'Toasts'], ['status', 'Status and progress'], ['alerts', 'Alerts'], ['dialogs', 'Dialogs']]],
  ['Review', [['gaps', 'Not on the system yet']]],
];

const IDS = NAV.flatMap(([, links]) => links.map(([id]) => id));

/** The section being read: the last one whose top has passed a line a third of the way down the page. */
function useActiveSection(page: React.RefObject<HTMLDivElement>) {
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
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [page]);
  return active;
}

export const DesignSystemPage: React.FC = () => {
  const page = useRef<HTMLDivElement>(null);
  const active = useActiveSection(page);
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
    </nav>
    <main className="ds-main">
      <header>
        <h1>CAST design system</h1>
        <p className="ds-lede">
          Dark, compact and monochrome. The footage is the most colorful thing on screen, and red only means danger.
          Everything here is live: the same buttons, menus and colors the editor uses, read straight from{' '}
          <code>tokens.css</code>. Change a token and this page and the app change together.
        </p>
      </header>
      <ColorSection />
      <TypeSection />
      <SpaceSection />
      <ButtonsSection />
      <MenusSection />
      <ControlsSection />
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
