# CAST interface review

13 December 2026 · Design proposal

The editor should open on the work you were doing. In the session I inspected, CAST had selected Clip 1, set Export to that clip, and put the playhead at the start of the hour-long source. The visible ten seconds contained none of the selected clip. Fixing that disconnect will do more for confidence than changing any single button.

## What I checked

I opened the built app in a fresh Chrome profile at 1440 × 900 and 1152 × 740. I inspected Projects, Background, Video, Captions, Audio, Editor, Guides and Export. I blocked writes and external requests, so the resulting save failure in that session was expected. I reviewed the OBS integration and the other export tools in source. I did not start a render, connect to OBS, delete anything or change a saved project.

I also checked the current settings of ten project folders. The counts below exclude the explicitly named pipeline test fixture. A snapshot can show what a project depends on. It cannot tell us how often someone opens a tool.

## Fix the controls that can surprise you first

| What the app says | What happens | Proposed change |
| --- | --- | --- |
| Reset silence edits (22) | The handler clears every timing override and disabled cut in the project. In todaystan, 11 timing changes and 11 disabled cuts cover 21 distinct cuts. All are filler, stutter or manual. | Remove from the timeline. Put a scoped reset in Cuts. Name the affected category and range, count unique cuts, and show what will be restored before applying. Keep a separate, explicit project-wide reset with undo. |
| Clear custom skips, under filler words | Clears manual skips along with filler cuts. The project has 673 filler cuts and two manual skips. | Make Clear filler cuts affect only filler and stutter entries. Preserve manual and mouth-sound edits, including timing and disabled state. |
| Delete silence | Disables a skip, putting the sound back. The selected cut may be a different kind. | Use Keep in video and Skip in video. Reserve Delete for actually removing an edit. |
| 9,345 frames, with 4,375.57 seconds alongside | The panel counts the uncut selection and shows the full source length. The renderer calculates 8,233 frames. | Share one calculation for the range, kept segments, applied crop, duration and frame count. Keep the source range in Details. |
| Exporting Clip 1 | Appears before rendering begins. Progress and cancel live inside a panel that unmounts when you leave it. | Say Export Clip 1 on the button. Own the running job above panel navigation so cancel, errors and completion remain available. |
| Projects | The library covers the editor, but Tab still moves to the editor's New, Background and Video controls. | Make the covered editor inert and suspend editing shortcuts. Focus the library, then return focus to the project picker on close. |

For Clip 1 I ran the saved settings and transcript through CAST's cut filters, range resolver and export timing function. The source selection runs from 10:53.58 to 16:05.07. Removing 39 cuts totaling 37.07 seconds leaves 4:34.42 at 30 fps. This checks the planned render, not an encoded file. Keep the renderer's handling of overlapping skips and very short gaps.

## A smaller editor

**Projects.** Start on the library when nothing is open. Put its title at the same left inset and type size as the project name. Use the project name with a chevron in the editor to open the library. Show a check and “Open” beside the current item. Selecting it, pressing Escape or using Close returns to the same position. Keep New project in one place. A thumbnail, name, duration and last edit are enough in the grid. Put detailed storage and processing information in the list or project details. Keep low disk space visible when it affects import or export.

**Workspace.** Keep the preview, timeline and right inspector in their familiar positions. Try five destinations, ordered Edit, Look, Captions, Audio, Export. Look contains Background and Video, each with its existing effect order. Test one extra click against keeping those two tabs separate. Put the OBS camera under Tools with a persistent live indicator while active. Drop the composition picker when the loaded media allows only one option. Label the audio-only visualizer in full.

**Preview.** Put Layers and Frame above the picture. The Layers menu controls what goes into the output. Use an eye for visibility and a speaker for music. Show any hidden picture layers in the closed summary. Frame shows the active ratio and whether it crops the output or only draws a guide. Use a check for the chosen ratio, a separate crop switch and a fine two-tone frame boundary that stays visible against dark and bright footage.

**Timeline.** Restore the last position and zoom locally. When no view has been stored, frame the selected clip and start there. Keep one timecode, one ruler, play, speed and mute. Put Start clip (I), End clip (O) and Skip (C) by the playhead tools. Keep zoom, fit and follow together. Put rename and delete in the clip menu. Make “39 cuts · 37.07 s removed” open a list scoped to this clip, with an explicit way to see the whole project. Keep the transcript and waveform aligned. Mark removed intervals with hatching and use a strong outline for the selection.

**Inspector.** Give each screen one heading. Edit opens the cut list and detection settings. Distinguish applying cuts to output from filtering a list. In Look, collapse inactive effects and show each stage's name, switch and drag handle. Keep keyboard reorder available. In Captions, use Transcript, Style and Effects, bringing type and font together. Open Audio on the mixer when no music is present. In Export, put the target, final duration, effective dimensions, fps, profile, invert state and action first. When a guide fixes size, offer Change frame in place of ineffective sliders. Show the derived filename for selected clips. Keep custom dimensions, codec, naming and frame paths in Details. Keep test renders and final assembly reachable under export tools.

## What to hide, keep or retire

| Evidence from nine saved projects | Decision |
| --- | --- |
| No enabled outro in either export configuration | Remove the timeline button and default mixer row. Preserve old rendering and playback. Show a removable “5 s outro” in Export if an older project or preset enables it. |
| Two contain arranged music. Seven have no music clips and six of those still have tracks set to visible. One populated project has its tracks hidden. | Default to occupied lanes only. Offer Auto, Show both and Hide under Tracks. Honor explicit Hide. Keep Show both available for arranging. Never change the mix from this menu. |
| All nine use video and have crop enabled. Eight use landscape and one square. | Keep the current frame easy to see. Preserve audio-only support. A small project sample cannot establish that audio import is obsolete. |
| All nine are saved in Clips mode | Open new projects in Clips. Keep Full and its chunks beside the export target. Retain the selected range when switching panels. |

Leave legacy shaders, audio processing, camera tools, test renders and publishing available until a real editing cycle establishes which are needed. Try the design on a short clip, a long edit and a music project. Record when a hidden command is needed, how many actions it takes and whether the user can predict the result. Move frequently recovered actions back out. Retire code only after checking saved settings, presets and reopened exports.

## Shared design rules

| Element | Proposed default |
| --- | --- |
| Color | Charcoal canvas #101112, panel #191A1C, raised control #27282B, divider #35373A, text #F2F2F2, secondary #B0B2B6. Let the footage supply the color. Use red with text for failures and destructive confirmation. |
| Type | System sans for controls and prose. 13 px labels, 15 px titles, 12 px secondary text. Use tabular figures for time, and monospace only where alignment helps. Sentence case throughout. |
| Controls | 4 px spacing unit, 8 px group gaps, 16 px panel padding, 30 px desktop controls, 6 px corners. Use one solid off-white primary action, neutral secondary actions and quiet icon buttons. Provide visible keyboard focus and names for icons. |
| State | Use a check, underline, switch position or border as well as contrast. Say Saved quietly. Reveal time and media metadata on demand. Leave failed saves, conflicts, progress and recovery visible. |
| Help | Reserve eyes for visibility. Use an info button that opens on click or keyboard focus for short explanations. Use Details for multi-line content. Never hide a consequence behind help. |

## Implementation order and checks

1. **Correct the behavior.** Start with [cut handlers](../src/hooks/useJumpCuts.ts), [timeline actions](../src/components/timeline/TimelineControls.tsx), [export summary](../src/components/ExportPanel.tsx) and [renderer timing](../src/hooks/useExporter.shared.ts). Check mixed cut types, disabled cuts, overlapping intervals, cropped output and an old outro. Verify that navigation during export retains progress and cancel.
2. **Consolidate the shell.** Extend [existing tokens](../src/lib/designTokens.ts), [controls](../src/components/Controls.tsx) and [popovers](../src/components/ui/Popover.tsx). Of 73 component TSX files, 15 import tokens directly and 54 contain hex literals, including some media colors. Migrate interface colors by role. Preserve shader, caption, saved clip and actual output colors. Share the project header and creation form. Check keyboard navigation, Escape, focus return and save conflicts.
3. **Separate workspace preferences from edits.** [Autosave](../src/hooks/useAutoSave.ts) includes the active tab and track visibility. [Undo](../src/hooks/useAppUndoRedo.ts) also includes track visibility. Read old settings as a fallback, then keep view preferences local per project. Opening a panel or hiding tracks should neither write a new project revision nor consume an edit undo. Keep output switches and mix changes in project history.
4. **Migrate one panel at a time.** Extract focused state and action groups from [App](../src/components/App.tsx) as each panel changes. Keep the preview mounted during project browsing. Rebuild the dock bundle after source changes. Check narrow and wide layouts, C / I / O, selection, audio-only media, one and two music lanes, and an older project on disposable copies.

The first review should answer three things without opening help. Which clip will play, what will export, and what will the next command change?
