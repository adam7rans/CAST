# CAST design system

CAST uses the dark surfaces, PP Mori typography and Playgrade palette from Content Content. The same accent follows the active controls across tools. Reserve red for errors and destructive actions.

[Open the live design system](http://127.0.0.1:4312/design-system) from Tools in CAST. The [pipeline example](http://127.0.0.1:4312/design-system#pipeline) runs in memory and never opens a project.

| File | What it holds |
| --- | --- |
| `src/components/ui/tokens.css` | Shared colors, text sizes, spacing, radii and control heights. |
| `src/lib/designTokens.ts` | `C`, the same tokens for inline styles (`C.text` is `var(--text)`). |
| `src/components/ui/workspace.css` | Shared classes: buttons, tabs, fields, switches, popovers, menus. |
| `src/components/ui/studio.css` | Header, preview surround and inspector navigation. |
| `src/components/pipeline/` | Shared source, effect list, controls and preview patterns. |
| `src/components/timeline/timeline.css` | Transport, ruler and zoom controls. |
| `src/components/ui/Menu.tsx` | `Select` (every dropdown) and `MenuItem` (every menu row). |
| `src/components/ui/Popover.tsx` | Click-to-open panels: Layers, Frame, Tracks, Tools, info. |
| `src/components/designSystem/` | The live design system page at `/design-system`. |

To change how something looks everywhere, change the token or the class, not the component.

## Principles

1. Keep the footage separate from the interface. A theme change must never change rendered frames, media colors or project settings.
2. Use Playgrade on active controls and primary actions. The waveform and playback icons stay neutral. Use the Before and After controls above the preview to compare both interfaces on the same editing session.
3. Pair color with a second cue such as a check, underline, switch position or handle.
4. Keep keyboard focus visible. Support keyboard reordering and pointer dragging.
5. Opening an effect or changing its control view must leave the project untouched.

## Effect pipeline

In After, choose the fourth icon (Video) in the sidebar and open **Shader**. In Before, choose **Look → Video → Shader**. The first enabled stage opens by default. Click a name to open or collapse it. The switch preserves all adjustments when bypassing a stage. The small patterns identify the algorithms and stay independent of video frames.

Drag the grip to reorder. With the grip focused, press ↑ or ↓. The actions menu also provides Move up, Move down and Remove effect. Adjust and Animate have separate resets. Changes in the live design system example disappear on reload.

## Tokens

### Color

| Token | Value | Use |
| --- | --- | --- |
| `--rose`, `--cream`, `--iris` | #ffc1d5, #feffe3, #97a1fb | Playgrade stops |
| `--playgrade`, `--orb`, `--spectrum` | Angled, radial and horizontal gradients | Primary controls, grips and dots; `--spectrum` fills switches. Sliders use `--slider-fill` (blue to pale yellow in dark, the switch's gradient in light) with a flat `--text` handle |
| `--inset` | #101011 | Effect rows and transcript |
| `--base` | #0b0b0c | App canvas, header, timeline |
| `--panel` | #141415 | Inspector, cards |
| `--surface` | #1c1c1e | Popovers, menus, dialogs |
| `--raised` | #27272a | Buttons, fields, chips |
| `--hover` | #323235 | Hover and keyboard highlight |
| `--selected` | #38383b | Chosen tab or toggle |
| `--edge` | #303033 | Dividers, quiet borders |
| `--line-strong` | #49494e | Control and popover borders |
| `--text` | #fafafa | Primary text, primary button fill |
| `--muted` | #bcbcc2 | Labels, secondary text |
| `--faint` | #96969d | Hints, timestamps, disabled |
| `--on-text` | #0b0b0c | Text on a primary button |
| `--danger` | #ff918c | Error text, destructive actions |
| `--danger-bg` / `--danger-line` | #2a1616 / #5a2a2a | Error banner and toast fill and border |
| `--focus` | #96969d | Keyboard focus ring |
| `--scrim` | 70% black | Behind dialogs |

### Type

Use locally installed PP Mori with a system sans fallback. Use monospace for timecodes and shortcut hints. Private font files stay outside the bundle.

| Token | Size | Use |
| --- | --- | --- |
| `--fs-xs` | 11px | Counts, tiny hints |
| `--fs-sm` | 12px | Secondary text, timecodes |
| `--fs-md` | 13px | Labels, controls, body |
| `--fs-lg` | 16px | Panel and project titles |

### Space and shape

- **Spacing:** a 4px grid: `--sp-1` 4, `--sp-2` 8, `--sp-3` 12, `--sp-4` 16 (panel padding), `--sp-6` 24.
- **Corners:** `--radius-sm` 5px (menu rows, small chips), `--radius` 8px (buttons, fields), `--radius-lg` 14px (popovers, dialogs, cards).
- **Control heights:** `--control-h` 30px, `--control-h-sm` 27px (timeline tools), `--control-h-lg` 36px (primary action).

## Readability

Paragraph text, meaning anything a person reads as sentences, runs **50 to 70 characters a line**, counting spaces.

- Every `<p>` is capped at `--measure` (in `ui/tokens.css`). Use `<p>` for sentences, or set `max-width: var(--measure)`.
- A paragraph's last line can be shorter. So can labels, buttons, table cells, and panels too narrow to fit 50 characters.
- The cap holds the upper limit. Don't squeeze a paragraph into a container that leaves it under 50 when there is room.

## Projects grid

- Every card is the same height (the zoom slider) and as wide as its video's shape; nothing is cropped to fit.
- Zooming eases the card size itself every frame (`dashboard/glide.ts`), so pictures and time badges never stretch; a card that changes row or column slides there (resize speed, `--ease-slide`). When the window narrows, cards slide to new places without resizing (`dashboard/useFlip.ts`). Reduce Motion turns all of this off.
- Titles stay on one line and truncate; the full name shows on hover.

## Components

### Buttons (`button.action`)

| Kind | Class | When |
| --- | --- | --- |
| Primary | `action primary` | The one main action on a screen, such as Export. At most one per view. |
| Secondary | `action` | Ordinary commands: Detect fillers, Apply, Import. |
| Quiet | `action quiet` | Toolbar and inline commands, icon buttons, chips you can toggle. |
| Danger | `action danger` | Delete, Clear. Always confirm first. |

A toggle chip is `action quiet` with `aria-pressed`. When pressed, it fills with `--selected`.

### Dropdowns: `Select`

```tsx
<Select label="Playback speed" value={rate}
  options={[{ value: 1, label: '1×' }, …]} onChange={setRate} />
```

- Use it for every choice from a list. Don't use a native `<select>`, which draws the Mac's blue menu.
- The current choice gets a checkmark. Hover and arrow keys get a `--hover` fill.
- Pass `placeholder` for action menus with no current value ("+ Add shader…").
- It opens up or down to fit the window. Arrow keys, Home, End, Enter and Escape work.

### Menus: `MenuItem` inside a `Popover`

```tsx
<Popover title="Music tracks" trigger={() => <>Tracks</>}>
  <MenuItem checked={mode === 'auto'} onClick={() => setMode('auto')}>Auto</MenuItem>
  <div className="menu-sep" />
  <MenuItem danger onClick={remove}>Delete clip</MenuItem>
</Popover>
```

- Give `checked` for a choice, and leave it out for a command.
- `hint` puts secondary text on the right, such as a clip's length.
- Picking an item closes the popover. Pass `dismiss={false}` to keep it open, as Frame does so you can then toggle Crop.

### Other parts

| Part | How |
| --- | --- |
| Inspector | `InspectorNavigation.tsx` and `inspector.css` adapt Content Content’s left panel. Video and Info use the joined `folder` style. The tool row uses six original SVGs plus an audio waveform. |
| Tabs | `TabBar` from `Tabs.tsx`. Use `sub` to navigate settings with a sliding highlight, and `choice` to set a value with an outlined selection. |
| Switch | `<input type="checkbox">` inside `label.field`, or `.switch` with `aria-checked`. |
| Field row | `label.field`: label left, control right. |
| Section | `Section` from `Controls.tsx`: title, optional switch, ⓘ help, reset. |
| Slider row | `Slider` from `Controls.tsx`: label, track, number box. |
| Number box | `NumberField` from `ui/NumberField.tsx`: no spinner arrows. Drag its icon sideways to change the value (Shift for ten times), or type. Slider rows keep their track. |
| Help | A small ⓘ `Popover`. Never hide a consequence inside help. For a one-line hint in a crowded bar, use `InfoTip` from `ui/InfoTip.tsx`: it opens on hover or focus. |
| Text field | `.text-field` for a text box or read-only value beside an action button, as in Presets. |
| Dialog | `confirmDialog`, `promptDialog`, `alertDialog` from `ui/Dialog.tsx`. A dialog that must show progress in place (Delete project) uses the same `dialog-scrim`, `dialog` and `dialog-actions` classes. Never the browser's `confirm` / `prompt` / `alert`. Pass `danger` for destructive actions: red button, Cancel focused first. |
| Toasts | Routine success stays quiet. Errors use the danger tokens and stay until closed. |

## States

| State | Look |
| --- | --- |
| Hover | Quiet buttons and menu rows fill with `--hover`. Other buttons brighten slightly. |
| Selected | Checkmark in menus. `--selected` fill for tabs and chips. Switch slides right. |
| Keyboard focus | 1px `--focus` ring, 1px offset. Inside menus, a `--hover` fill instead. |
| Disabled | 50% opacity, default cursor. |
| Danger | `--danger` text. Confirm before acting. |

## Light mode

Switch in **Tools → Dark / Light**, or at the top of either design system page. The editor and `/design-system` share one saved choice; it starts dark.

`ui/light.css` holds the light values, after Content Content's light mode. Use tokens in new styles so both themes work; if a rule needs its own light value, add it to `light.css`. Footage, captions, exports and anything drawn over the picture don't change with the theme.

## Inspector layers
The Video / Info tab, the icon row and the panel share one background that shades from `--inspector-top`
to `--inspector-bottom`, over
`--inspector-base`. Scrolled content fades out under the icon row over `--scroll-fade`. The projects screen uses the same
fade under its header, in place of a divider line.

## Page controls
On the design system pages, specimens are the editor's own components. Controls that run the page itself
(theme, Grid or List, Show a toast) are styled like the website, in `PageControls.tsx`.

## Space and shape
The design system page marks spacing, corners and control heights on live components (a dialog, the crop menu
and the filler words panel), measured from their computed styles. Its "Used for" table is written by hand in
`SpaceSection.tsx`; update it when a token's use changes.

## Motion

Use these instead of typing a duration or curve.

| Name | Value | Use |
| --- | --- | --- |
| `--motion-fast` | 160 ms | Switches, hover, toasts, tooltips |
| `--motion-base` | 200 ms | Tab highlight and tab text |
| `MOTION.resize` | 320 ms | Cards and panels changing size |
| `MOTION.view` | 380 ms | Switching between grid and list |
| `--ease` | `ease` | Small state changes |
| `--ease-slide` | `ease-in-out` | Something sliding between two places |
| `MOTION.snap` | `cubic-bezier(.22, 1, .36, 1)` | Layout moves |

CSS names are in `ui/tokens.css`, `MOTION` in `lib/designTokens.ts`. Under Reduce Motion the CSS speeds become zero and layout moves are skipped. Progress spinners keep turning. Caption and footage animation is project data, not interface motion.

## Public showcase

`npm run build:showcase` builds `src/showcase/` from the real components into `../w3rk17/public/cast-design-system/`. The website shows it beside its own sidebar, in a frame at `/portfolio/side-projects/cast/design-system/`. Run it after changing a component, then publish the website. It is linked from the intro of the site's CAST project page.

## Not tokens

These are project data or drawn over footage. Leave them as they are:

- Shader, gradient, caption and background colors a user picks, and their defaults (for example `#000000` for a solid background).
- The preview backdrop, the transparency checkerboard and the crop mask.
- Guide lines and handles drawn over the picture (SVG `fill` can't read CSS variables).
- Translucent timeline overlays for clips and music, which blend over the waveform.

Static shader illustrations and subtle translucent highlights live alongside their components. Shared colors and gradients live in `tokens.css`.

## Adding something new

1. Build it from `action`, `Select`, `MenuItem`, `Popover`, `Section` and `field`.
2. If it needs a color, size or radius, use a token. If no token fits, add one to `tokens.css` and to this page. Don't add a raw value.
3. Check it with the keyboard: Tab reaches it, the ring is thin and grey, and Escape closes it.
4. Run `npm run build` so the dock app picks it up.

## Not on the system yet

A full sweep of the app (also shown at the bottom of the live page). Fixed on Dec 22: the two label styles now match, and the crash screen, Music, Presets and Export tests buttons and the Delete project dialog use the shared classes.

| What | Where | Problem |
| --- | --- | --- |
| Hand-set layout | About 390 inline `style={{…}}` blocks | They use tokens but repeat spacing and layout by hand. |

## What's next

- There are still about 390 inline `style={{…}}` blocks. They use tokens now but repeat layout by hand. Move repeated patterns into classes as each panel is next touched.
