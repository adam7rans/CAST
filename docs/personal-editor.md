# CAST personal editor

17 December 2026 · Code review and proposed direction

**Press Record on the phone.** Press Stop. Later, open a short list of clips that already sound and look like your work. Watch them in sequence. Keep, trim, skip or export. Open the timeline only when a cut needs attention.

The measure of success is hands-on editing time per clip you would actually publish. Track waiting time from Stop to the first playable draft separately.

## What CAST already knows

CAST saves a finished timeline and some of the changes behind it. I found no active process that compares your corrections across recordings, trains a personal model or uses prior choices to rank clips.

I examined the current working tree, nine local projects excluding folders prefixed `zz-`, their settings backups and the two completed export manifests available in those projects. I used the saved settings and transcript timings locally. I did not render, upload or modify media.

| Evidence | What it tells us | What remains unknown |
| --- | --- | --- |
| 2,173 filler or stutter entries, 28 mouth sounds and 28 manual skips | Candidate locations and some explicit edits | Which suggestions you heard, considered or agreed with |
| 49 timing overrides and 20 disabled cuts | 64 distinct project and cut pairs with an override or disable flag, including five with both | Sequence, intent and decisions that were later reset |
| Three saved clips, two completed export manifests | Examples of chosen passages and the exact source segments kept in two renders | Which alternatives you rejected and whether either render was published |

These are counts of current records. They include material outside the exported clips. Settings backups are repeated views of the same projects and should never be counted as independent examples.

### A first test of your editing style

I ran [CAST's skip logic](../src/hooks/useSkipGaps.ts) and [export timing code](../src/hooks/useExporter.shared.ts) against each saved clip twice. The comparison used the same clip boundaries, enabled categories, padding and silence settings. The baseline excluded manual cuts and ignored overrides and disabled flags. It uses saved detector outputs, so it approximates the original suggestions. The second pass applied all saved edits.

| Recording | Source range length | Baseline skips | Baseline time removed | Final skips | Final time removed | Final runtime |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| todaystan | 311.49 s | 48 | 20.02 s | 39 | 37.07 s | 274.42 s |
| 30min | 185.08 s | 36 | 31.52 s | 31 | 73.06 s | 112.02 s |

The final pass matched all 35 and 21 kept source intervals in the respective manifests to within half a millisecond. Skip counts refer to active timeline entries. Overlaps can turn several entries into a single audible cut.

In *todaystan*, one 230 ms filler suggestion at 13:50.760 became a 2.624 s cut covering a longer hesitation. Elsewhere a 530 ms suggestion was shortened to 308 ms. One disabled suggestion was still fully covered by another cut. A rule that equates every disabled cut with a preference to hear that sound would learn the wrong lesson.

**One hypothesis is worth testing.** You sometimes retain individual fillers while removing a whole false start or redundant phrase elsewhere. Compare the words, sound and final join around the cut. Two exports are enough to test reconstruction, far too few to generalize this into your style.

## Code worth keeping

| Area | Finding |
| --- | --- |
| [Video compression](../server/routes/mediaOptimization.ts) | FFmpeg removes saturation and encodes H.264 with x264 CRF 28 and 128 kb/s AAC. It passes through frame timing and verifies that width and height are unchanged. |
| [Drag and drop](../server/routes/mediaLink.ts) and [native import](../server/routes/media.ts) | Linked imports transcribe first, then compress. The Downloads original stays in place. The native picker moves the chosen file into the project. It still runs compression. |
| [Transcription](../server/transcribe.ts) | Local [MLX Parakeet](../scripts/parakeet_transcribe.py), word alignment and explicit [text rules](../server/transcriptRules.ts) preserve timings and hesitations. Keep this as the initial reference for phone recordings. |
| [Fillers](../src/hooks/useFillerDetect.ts) and [mouth sounds](../server/mouthSoundDetect.ts) | Transcript rules plus waveform fitting handle fillers. A pretrained sound classifier and fixed rules locate mouth sounds. The editor currently triggers both detection runs. Silence comes from timed gaps between words. |
| [Saving](../server/settingsGuard.ts) and [archive](../server/archive.ts) | CAST keeps up to 20 backups per project, at most one new backup every ten minutes. The archive overwrites its latest snapshot. [Undo](../src/hooks/useUndoHistory.ts) groups actions in memory. None of these preserve every editorial decision. |
| [Clip Finder PR #3](https://github.com/adam7rans/CAST/pull/3) | Open and separate from the running editor at review time. It sends timed transcript sections to OpenAI, validates suggestions against source IDs, ranks and deduplicates results, and lets the user add clips. Its review state is temporary. Reuse the useful parts after adapting them to today's editor. Keep external processing opt-in. |

## Build order

### 1. Start collecting trustworthy examples

Keep a local history of meaningful editing actions. No extra rating screen. Begin with clip boundaries, cut corrections, manual cuts, undo and completed exports. Add suggestion review outcomes as soon as the finder exists.

* Save the original proposal with its own ID, recording and transcript versions, detector or model version, confidence if available, source time range, surrounding word IDs and active settings. Preserve this across reruns. Time-based keys alone can change when alignment changes.
* Record what changed at the end of a drag or explicit action, with before and after ranges, actor, action ID, revision, and any proposal it came from. Link undo and redo to the affected action. Separate human edits, generated changes and background repairs.
* Link accepted actions to successful saves. Deduplicate retries, exclude stale-window conflicts and keep the original proposal when a later detector run replaces candidates. A logging failure must never block saving the edit.
* Record the actual kept source intervals, crop, preset version and export outcome. Distinguish an explicit rejection from a skipped review, an unheard suggestion or an unselected passage. Track publication separately if confirmed.
* Keep data local by default. Reference existing words and media instead of copying transcripts or audio into every event. Provide controls to pause collection, inspect examples and erase learning history, including data retained outside a project.

**Test this on a throwaway project.** Propose a filler skip, extend it, disable an overlapping skip, undo, trim a clip, export and reopen. Reconstruct the proposal, each committed correction and the final audible edit. Replaying a save must create no duplicate example.

### 2. Prepare every new recording on the Mac

Use the existing import flow first so the next ordinary recording benefits. Create resumable background jobs keyed by recording and processing version. Generate the transcript, word timing, waveform, filler and mouth-sound suggestions without opening the editor. Enable reversible filler and mouth-sound skips for new projects, with silence removal off initially. Leave existing projects alone.

Persist proposals separately from corrections. If the editor is already open, reconcile against its saved revision. Never let a late background job overwrite a manual cut. A failed stage should show what remains and retry only that stage. Keep the existing visual preset until the new shader direction is chosen.

### 3. Deliver a few finished drafts

Adapt the Clip Finder's timed transcript and validation logic. Start with up to three distinct passages, fewer when the material is weak. Generate candidates with room on either side, then evaluate the opening, ending and internal cuts together. A stronger hook that removes a necessary qualification is a worse clip.

Show playable drafts with the selected look, captions and crop. Let the user keep a clip, adjust its edges, restore a phrase or pass. Keep the full editor available. Prepare variations from one approved edit for each destination. Export locally first and keep publishing a separate choice.

### 4. Capture directly in CAST on iPhone

Start with an iPhone recorder and a shared transfer format that Android can use later. Create a recording ID on Record. Write compact grayscale video and clear audio directly into recoverable segments on the phone. Send completed segments to a paired Mac as available, and resume interruptions without duplicating a project. The Mac can begin preparing audio while recording continues.

Keep the desktop editor API local. Use a separate, paired receiver limited to importing recordings. Verify segment order, checksums, duration and audio before acknowledging receipt. Keep the phone copy until the Mac confirms the complete recording. A verified CAST recording should bypass desktop recompression and never go through Downloads.

The seven compressed local videos measured 1280 × 720 and approximately 103–295 MB per hour. At the observed *todaystan* rate, 30 minutes is about 121 MB. Treat 720p grayscale as a starting test. Compare stationary and walking footage, vertical crops, speech timing, fine mouth sounds, heat, battery use and long-take reliability before fixing the bitrate. Test the final shader output as well as the raw recording. No mobile size or quality guarantee follows from the desktop measurements.

### 5. Personalize progressively

Learn three decisions separately. Which idea is worth sharing? Where does it start and finish? Which words, pauses and sounds stay inside it? Use explicit corrections and approved exports as examples. Keep a general baseline and test personal rules on entire unseen recordings. Compare suggestions side by side without changing real projects.

Measure how often a top-three suggestion survives, how far the user moves each boundary, which removed words get restored and how much hands-on time remains. Check meaning, clipped speech and awkward joins by listening. Introduce a trained ranking model only if it beats the simpler approach on new recordings. Keep the previous version available for rollback.
