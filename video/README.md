# Demo video

The demo video is built from code: one recorded take of the live sites, plus motion graphics and subtitles.

## Files

- `capture/take.mjs`: records one take of the live sites with Playwright. It spends model tokens and submits one demo application, so run it rarely.
- `capture/to-mp4.py`: turns the recorded frames into `public/main.mp4` and `public/popup.mp4`.
- `build-timeline.mjs`: the edit. Scene order, speeds, subtitles and side labels. Writes `src/timeline.json`, `out/subtitles.srt` and `out/narration.md`.
- `src/`: the Remotion composition. Graphics follow `docs/STYLE.md`.
- `add-voice.sh`: adds a narration recording to the rendered video.

## Commands

```bash
pnpm install --ignore-workspace
node build-timeline.mjs      # after changing the edit
pnpm studio                  # preview
pnpm render                  # writes out/openroles-demo.mp4
./add-voice.sh voice.m4a     # writes out/openroles-demo-voiced.mp4
```

The recording, `public/` and `out/` are not committed.
