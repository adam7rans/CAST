#!/bin/zsh
# Install the sound model CAST uses to find mouth sounds (coughs, throat
# clearing, sniffs, slurps…): PretrainedSED's BEATs model fine-tuned on
# AudioSet Strong (Schmid et al. 2024, github.com/fschmid56/PretrainedSED,
# code MIT). It scores 447 sound types every 40 ms. About 364 MB.
#
# The code is pinned to one commit and the checkpoint to a known SHA-256, so a
# changed upstream file is refused instead of silently installed. (The release
# publishes no checksums; this hash was recorded from the first download on
# 2026-11-29 and its size matches the release's listed 364,091,999 bytes.)
# Override locations with CAST_SED_REPO / CAST_SED_MODEL.
set -euo pipefail
REPO="${CAST_SED_REPO:-$HOME/.cache/cast/src/PretrainedSED}"
MODEL="${CAST_SED_MODEL:-$HOME/.cache/cast/models/pretrained-sed/BEATs_strong_1.pt}"
COMMIT="1aa47e482f7e89904cba2338999345025d8b4e36"
URL="https://github.com/fschmid56/PretrainedSED/releases/download/v0.0.1/BEATs_strong_1.pt"
SHA256="db13a79ae90a0cfd0f9911a6a1d8cdb89324322bee642dcfe32de022123b8b54"
PYTHON="${CAST_PYTHON:-$HOME/.pyenv/shims/python3}"
[[ -x "$PYTHON" ]] || PYTHON=python3

if [[ ! -d "$REPO/.git" ]]; then
  mkdir -p "$(dirname "$REPO")"
  git clone -q https://github.com/fschmid56/PretrainedSED.git "$REPO"
fi
git -C "$REPO" fetch -q origin "$COMMIT" 2>/dev/null || true
git -C "$REPO" checkout -q "$COMMIT"
echo "code ready at $COMMIT"

matches() { [[ "$(shasum -a 256 "$1" | cut -d' ' -f1)" == "$SHA256" ]]; }
mkdir -p "$(dirname "$MODEL")"
if [[ -s "$MODEL" ]] && matches "$MODEL"; then
  echo "have BEATs_strong_1.pt (verified)"
else
  echo "downloading BEATs_strong_1.pt (364 MB)"
  curl -fL --retry 3 -o "$MODEL.part" "$URL"
  if ! matches "$MODEL.part"; then
    rm -f "$MODEL.part"
    echo "ERROR: BEATs_strong_1.pt failed its SHA-256 check; nothing was installed." >&2
    exit 1
  fi
  mv "$MODEL.part" "$MODEL"
  echo "verified BEATs_strong_1.pt"
fi

if ! "$PYTHON" -c "import torch, torchaudio.compliance.kaldi, numpy" 2>/dev/null; then
  TORCH=$("$PYTHON" -c "import torch; print(torch.__version__.split('+')[0])" 2>/dev/null || true)
  if [[ -n "$TORCH" ]]; then
    "$PYTHON" -m pip install -q "torchaudio==$TORCH"
  else
    "$PYTHON" -m pip install -q torch torchaudio numpy
  fi
fi
echo "sound model ready"
