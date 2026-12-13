# CAST design system

CAST is dark, compact and monochrome. The footage is the most colorful thing on screen. The interface stays grey, except for red, which only means something failed or will be destroyed.

**See it live:** open `http://127.0.0.1:4312/design-system`, or choose Tools › Design system in CAST. That page is built from the real components and tokens.

Everything below lives in code:

| File | What it holds |
| --- | --- |
| `src/components/ui/tokens.css` | Every interface color, text size, spacing step, radius and control height. The single source. |
| `src/lib/designTokens.ts` | `C`, the same tokens for inline styles (`C.text` is `var(--text)`). |
| `src/components/ui/workspace.css` | Shared classes: buttons, tabs, fields, switches, popovers, menus. |
| `src/components/ui/Menu.tsx` | `Select` (every dropdown) and `MenuItem` (every menu row). |
| `src/components/ui/Popover.tsx` | Click-to-open panels: Layers, Frame, Tracks, Tools, info. |
| `src/components/designSystem/` | The live design system page at `/design-system`. |

To change how something looks everywhere, change the token or the class, not the component.

## Principles

1. **Footage first.** The interface is grey so the picture is the most colorful thing on screen.
2. **Red only means danger.** Errors, failed saves and destructive actions are red. Nothing else uses color.
3. **One look per job.** Every dropdown is the same menu, and every button is one of four kinds. A new screen should need no new styles.
4. **Selection reads without color.** Use a checkmark, a filled background or a switch position, never a colored outline or a side bar.
5. **Quiet focus.** A mouse click leaves no ring. A thin grey ring appears only for keyboard focus.

## Tokens

### Color

| Token | Value | Use |
| --- | --- | --- |
| `--base` | #101112 | App canvas, header, timeline |
| `--panel` | #191a1c | Inspector, cards |
| `--surface` | #222325 | Popovers, menus, dialogs |
| `--raised` | #292a2d | Buttons, fields, chips |
| `--hover` | #303134 | Hover and keyboard highlight |
| `--selected` | #35373a | Chosen tab or toggle |
| `--edge` | #35373a | Dividers, quiet borders |
| `--line-strong` | #46484d | Control and popover borders |
| `--text` | #f2f2f2 | Primary text, primary button fill |
| `--muted` | #b0b2b6 | Labels, secondary text |
| `--faint` | #8b8d92 | Hints, timestamps, disabled |
| `--on-text` | #101112 | Text on a primary button |
| `--danger` | #ff918c | Error text, destructive actions |
| `--danger-bg` / `--danger-line` | #2a1616 / #5a2a2a | Error banner and toast fill and border |
| `--focus` | #8b8d92 | Keyboard focus ring |
| `--scrim` | 70% black | Behind dialogs |

### Type

System sans for everything (`--font`). Monospace (`--mono`) only for timecodes. Numbers use tabular figures everywhere. Use sentence case.

| Token | Size | Use |
| --- | --- | --- |
| `--fs-xs` | 11px | Counts, tiny hints |
| `--fs-sm` | 12px | Secondary text, timecodes |
| `--fs-md` | 13px | Labels, controls, body |
| `--fs-lg` | 15px | Panel and project titles |

### Space and shape

- **Spacing:** a 4px grid: `--sp-1` 4, `--sp-2` 8, `--sp-3` 12, `--sp-4` 16 (panel padding), `--sp-6` 24.
- **Corners:** `--radius-sm` 5px (menu rows, small chips), `--radius` 6px (buttons, fields), `--radius-lg` 9px (popovers, dialogs, cards).
- **Control heights:** `--control-h` 30px, `--control-h-sm` 27px (timeline tools), `--control-h-lg` 36px (primary action).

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
| Tabs | `TabBar` from `Tabs.tsx`. The chosen tab fills with `--selected`. |
| Switch | `<input type="checkbox">` inside `label.field`, or `.switch` with `aria-checked`. |
| Field row | `label.field`: label left, control right. |
| Section | `Section` from `Controls.tsx`: title, optional switch, ⓘ help, reset. |
| Slider row | `Slider` from `Controls.tsx`: label, track, number box. |
| Help | A small ⓘ `Popover`. Never hide a consequence inside help. |
| Dialog | `confirmDialog`, `promptDialog`, `alertDialog` from `ui/Dialog.tsx`. Never the browser's `confirm` / `prompt` / `alert`. Pass `danger` for destructive actions: red button, Cancel focused first. |
| Toasts | Routine success stays quiet. Errors use the danger tokens and stay until closed. |

## States

| State | Look |
| --- | --- |
| Hover | Quiet buttons and menu rows fill with `--hover`. Other buttons brighten slightly. |
| Selected | Checkmark in menus. `--selected` fill for tabs and chips. Switch slides right. |
| Keyboard focus | 1px `--focus` ring, 1px offset. Inside menus, a `--hover` fill instead. |
| Disabled | 50% opacity, default cursor. |
| Danger | `--danger` text. Confirm before acting. |

## Not tokens

These are project data or drawn over footage. Leave them as they are:

- Shader, gradient, caption and background colors a user picks, and their defaults (for example `#000000` for a solid background).
- The preview backdrop, the transparency checkerboard and the crop mask.
- Guide lines and handles drawn over the picture (SVG `fill` can't read CSS variables).
- Translucent timeline overlays for clips and music, which blend over the waveform.

A dry run of the color script lists 27 of these intentional hex values. Any other hex color in `src/components` is a bug to fix.

## Adding something new

1. Build it from `action`, `Select`, `MenuItem`, `Popover`, `Section` and `field`.
2. If it needs a color, size or radius, use a token. If no token fits, add one to `tokens.css` and to this page. Don't add a raw value.
3. Check it with the keyboard: Tab reaches it, the ring is thin and grey, and Escape closes it.
4. Run `npm run build` so the dock app picks it up.

## Not on the system yet

A full sweep of the app (also shown at the bottom of the live page):

| What | Where | Problem |
| --- | --- | --- |
| Two label styles | Inspector fields vs. slider and color rows | Field labels are white 13px; slider and color labels are grey 12px. |
| Crash screen buttons | `ErrorBoundary` | Plain browser buttons. |
| Hand-built buttons | Music, Video source, Import presets, Export tests | Inline styles that only roughly match `action`. |
| Delete-project dialog | Project library | Built before the shared dialog; should move onto it. |
| Timeline marks | Clips, cuts, music lanes, waveform | Their own translucent greys, on purpose. |

## What's next

- There are still about 390 inline `style={{…}}` blocks. They use tokens now but repeat layout by hand. Move repeated patterns into classes as each panel is next touched.
- Some older panels (Music, Video source, Finalize) still have hand-built buttons. Switch them to the `action` classes.
