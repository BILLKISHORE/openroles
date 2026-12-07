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

## Generated voice, music and effects

The voice uses the open-source Kokoro model, run locally. Put `kokoro-v1.0.onnx` and `voices-v1.0.bin` (from the kokoro-onnx releases page) in `.tts/`, then:

```bash
uv venv --python 3.11 .tts/venv
uv pip install --python .tts/venv/bin/python kokoro-onnx soundfile
.tts/venv/bin/python add-neural-voice.py am_michael   # writes out/openroles-demo-voiced.mp4
.tts/venv/bin/python add-sound.py                     # writes out/openroles-demo-final.mp4
```

`add-sound.py` synthesizes the music bed and the effects in code, so no audio file needs a licence.
