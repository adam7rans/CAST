import React, { useRef } from 'react';
import '../components/designSystem/ds.css';
import './showcase.css';
import { ColorSection } from '../components/designSystem/Foundations';
import { SpaceSection } from '../components/designSystem/SpaceSection';
import { TypeSection } from '../components/designSystem/TypeSection';
import { GridSection } from '../components/designSystem/GridSection';
import { PanelSection } from '../components/designSystem/PanelSection';
import { ReadabilitySection } from '../components/designSystem/ReadabilitySection';
import { useTheme } from '../components/ui/theme';
import { ThemeButton } from '../components/designSystem/PageControls';
import { MotionSection } from '../components/designSystem/MotionSection';
import { ButtonsSection, ControlsSection, MenusSection, StatesSection } from '../components/designSystem/ComponentsDemo';
import { DialogsSection, ToastsSection } from '../components/designSystem/FeedbackDemo';
import { InputsSection } from '../components/designSystem/InputsDemo';
import { PipelineDemo } from '../components/designSystem/PipelineDemo';
import { useActiveSection, type Nav } from '../components/designSystem/DesignSystemPage';
import { Icon } from '../components/ui/Icon';

/**
 * The public design system page on the personal website. Built from the
 * editor's own components with `npm run build:showcase`; no backend.
 */
const NAV: Nav = [
  ['Foundations', [['color', 'Color'], ['type', 'Type'], ['readability', 'Readability'], ['space', 'Space and shape'], ['motion', 'Motion']]],
  ['Components', [['panel', 'Inspector panel'], ['grid', 'Projects grid'], ['buttons', 'Buttons'], ['menus', 'Dropdowns and menus'], ['controls', 'Tabs, chips, switches'], ['pipeline', 'Effect pipeline'], ['inputs', 'Inputs and details'], ['states', 'States']]],
  ['Feedback', [['toasts', 'Toasts'], ['dialogs', 'Dialogs']]],
];
const IDS = NAV.flatMap(([, links]) => links.map(([id]) => id));
const PROJECT_PAGE = '/portfolio/side-projects/cast/';

const Back = () => (
  <a className="show-back" href={PROJECT_PAGE}>
    <Icon name="chevR" style={{ transform: 'rotate(180deg)' }} />About CAST
  </a>
);

export function Showcase() {
  const page = useRef<HTMLDivElement>(null);
  const active = useActiveSection(page, IDS);
  // Shares the website's theme setting, so the page matches the site it was opened from.
  const [theme, setTheme] = useTheme('theme', 'light');
  return (
    <div className="ds-page" ref={page}>
      <nav className="ds-nav" aria-label="Design system sections">
        <Back />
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
          <div className="show-top"><Back /><ThemeButton theme={theme} onChange={setTheme} /></div>
          {/* The editor's mark: the gradient circle beside the wordmark. */}
          <h1 className="show-title"><i aria-hidden="true" />CAST design system</h1>
          <p className="ds-lede">
            This design system started in <a href="/portfolio/side-projects/content-content/">Content Content</a>,
            which I no longer work on. Both projects deal with video editing, so I brought it over to CAST and
            have developed it further here.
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
        <DialogsSection />
      </main>
    </div>
  );
}
