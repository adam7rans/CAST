# CAST Recorder for iPhone

Records small black-and-white video with clear audio, straight into numbered
segments that survive a crash. Each recording is a folder under the app's
Documents/Recordings:

- `manifest.json`: format `cast.recording.v1` with codec settings and every segment's size and SHA-256
- `init.mp4` and `seg-00001.m4s`, …: fragmented MP4, playable when joined in order
- `recording.mp4`: the joined file, written after Stop

Profile: H.264 720p grayscale at about 450 kbps and mono AAC at 96 kbps, so
about 110 MB per 30 minutes. Treat it as a first test (see docs/personal-editor.md).

Build: put `DEVELOPMENT_TEAM = <team>` in `Local.xcconfig` (ignored by Git),
run `xcodegen`, then build the CASTRecorder scheme for your iPhone.
