#!/usr/bin/env python3
"""Frame-level sound scores for mouth-sound detection (PretrainedSED, BEATs).

Runs the AudioSet-Strong BEATs model from PretrainedSED (Schmid et al., 2024)
over a media file in 10-second pieces and writes, for a fixed list of classes,
the probability of each class every 40 ms. The decisions (what to cut, where
the edges go) are made by server/mouthSoundDetect.ts from these scores.

    sed_scores.py <media> <out.bin> [--repo DIR] [--model FILE]

Output: <out.bin> is uint8 scores (probability * 255), frame-major
(frames x classes); <out.bin>.json holds {classes, frameMs, frames, model}.
Progress goes to stderr as "progress <done> <total>" lines.
Set up with scripts/setup-sed.sh.
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np

HOME = os.path.expanduser("~")
DEFAULT_REPO = os.path.join(HOME, ".cache", "cast", "src", "PretrainedSED")
DEFAULT_MODEL = os.path.join(HOME, ".cache", "cast", "models", "pretrained-sed", "BEATs_strong_1.pt")
SAMPLE_RATE = 16000
SEGMENT_S = 10
FRAMES_PER_SEGMENT = 250  # 40 ms each
BATCH = 4

# Mouth sounds CAST can cut, plus the sounds that must NOT be cut (speech,
# sighs, breathing, laughter): the detector compares against these.
CLASSES = [
    "Cough", "Sneeze", "Throat clearing", "Sniff", "Snort", "Slurp, drinking straw",
    "Burping, eructation", "Hiccup", "Gasp", "Chewing, mastication", "Gargling",
    "Sigh", "Breathing", "Yawn", "Laughter", "Speech", "Male speech, man speaking",
    "Narration, monologue", "Whispering", "Conversation",
]


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def load_audio(media: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", media, "-vn",
         "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "f32le", "-"],
        check=True, capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def build_model(repo: str, model_file: str):
    sys.path.insert(0, repo)
    import torch
    from models.beats.BEATs_wrapper import BEATsWrapper
    from models.prediction_wrapper import PredictionsWrapper

    model = PredictionsWrapper(BEATsWrapper(), checkpoint=None)
    state = torch.load(model_file, map_location="cpu", weights_only=True)
    # Same key renaming PredictionsWrapper.load_checkpoint does for BEATs.
    state = {("model.beats." + k[len("model.model."):] if k.startswith("model.model") else k): v
             for k, v in state.items()}
    missing, unexpected = model.load_state_dict(state, strict=False)
    real_missing = [k for k in missing if "weak_head" not in k]
    if real_missing or unexpected:
        raise RuntimeError(f"checkpoint mismatch: missing={real_missing[:5]} unexpected={unexpected[:5]}")
    model.eval()
    return model


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("media")
    ap.add_argument("out")
    ap.add_argument("--repo", default=os.environ.get("CAST_SED_REPO", DEFAULT_REPO))
    ap.add_argument("--model", default=os.environ.get("CAST_SED_MODEL", DEFAULT_MODEL))
    args = ap.parse_args()
    if not os.path.exists(args.model) or not os.path.isdir(args.repo):
        log("sound model not installed: run scripts/setup-sed.sh")
        return 3

    import torch
    torch.set_num_threads(max(1, (os.cpu_count() or 4) - 1))
    sys.path.insert(0, args.repo)
    from data_util import audioset_classes

    names = list(audioset_classes.as_strong_train_classes)
    idx = [names.index(c) for c in CLASSES]

    log("reading audio…")
    wave = load_audio(args.media)
    duration_ms = len(wave) / SAMPLE_RATE * 1000
    seg = SEGMENT_S * SAMPLE_RATE
    n_seg = max(1, -(-len(wave) // seg))
    wave = np.pad(wave, (0, n_seg * seg - len(wave)))
    model = build_model(args.repo, args.model)

    out = np.zeros((n_seg * FRAMES_PER_SEGMENT, len(CLASSES)), dtype=np.uint8)
    log(f"progress 0 {n_seg}")
    with torch.inference_mode():
        for b in range(0, n_seg, BATCH):
            chunk = torch.from_numpy(wave[b * seg:min(n_seg, b + BATCH) * seg].reshape(-1, seg))
            mel = model.mel_forward(chunk)
            strong, _ = model(mel)  # (batch, 447, 250) logits
            probs = torch.sigmoid(strong[:, idx, :]).permute(0, 2, 1).reshape(-1, len(CLASSES))
            out[b * FRAMES_PER_SEGMENT:b * FRAMES_PER_SEGMENT + probs.shape[0]] = \
                np.round(probs.numpy() * 255).astype(np.uint8)
            log(f"progress {min(n_seg, b + BATCH)} {n_seg}")

    frames = int(min(len(out), np.ceil(duration_ms / 40)))
    tmp = args.out + ".part"
    out[:frames].tofile(tmp)
    os.replace(tmp, args.out)
    with open(args.out + ".json", "w") as f:
        json.dump({"classes": CLASSES, "frameMs": 40, "frames": frames,
                   "model": "PretrainedSED BEATs_strong_1"}, f)
    log("done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
