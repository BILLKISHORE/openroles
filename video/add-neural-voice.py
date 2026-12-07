"""Builds a narration track with the Kokoro neural voice, one clip per subtitle, and adds it to the rendered video.

Run with the interpreter in .tts/venv (see README). Usage: add-neural-voice.py [voice] [silent.mp4] [voiced.mp4]
"""
import json, os, subprocess, sys, tempfile

import soundfile
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = sys.argv[1] if len(sys.argv) > 1 else "am_michael"
SOURCE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "out/openroles-demo.mp4")
TARGET = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "out/openroles-demo-voiced.mp4")
SPOKEN = {"KH-000001": "K H one", "$80k": "eighty thousand dollars"}
MAX_SPEED = 1.35

timeline = json.load(open(os.path.join(HERE, "src/timeline.json")))
fps = timeline["fps"]
kokoro = Kokoro(os.path.join(HERE, ".tts/kokoro-v1.0.onnx"), os.path.join(HERE, ".tts/voices-v1.0.bin"))
tmp = tempfile.mkdtemp()

def speak(text, speed):
    samples, rate = kokoro.create(text, voice=VOICE, speed=speed, lang="en-gb" if VOICE[0] == "b" else "en-us")
    return samples, rate, len(samples) / rate

inputs, filters, labels, late = [], [], [], []
cues = timeline["cues"]
for i, cue in enumerate(cues):
    start = cue["from"] / fps
    following = cues[i + 1]["from"] / fps if i + 1 < len(cues) else timeline["totalFrames"] / fps
    room = following - start - 0.15
    text = cue["text"]
    for written, said in SPOKEN.items():
        text = text.replace(written, said)
    speed = 1.0
    samples, rate, seconds = speak(text, speed)
    if seconds > room:
        speed = min(MAX_SPEED, seconds / room * 1.04)
        samples, rate, seconds = speak(text, speed)
    if seconds > room:
        late.append(cue["text"])
    path = os.path.join(tmp, f"{i:02d}.wav")
    soundfile.write(path, samples, rate)
    print(f"{start:6.1f}s speed {speed:.2f} {seconds:.1f}s of {room:.1f}s  {cue['text'][:50]}")
    inputs += ["-i", path]
    filters.append(f"[{i + 1}:a]adelay={int(start * 1000)}:all=1[a{i}]")
    labels.append(f"[a{i}]")

graph = ";".join(filters) + ";" + "".join(labels) + f"amix=inputs={len(labels)}:normalize=0,volume=1.6,alimiter=limit=0.9,apad[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", SOURCE, *inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[out]",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", TARGET], check=True)
print(f"Wrote {TARGET}")
if late:
    sys.exit("These lines run past their subtitle: " + " | ".join(late))
