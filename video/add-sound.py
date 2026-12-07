"""Adds a quiet synthesized music bed and sound effects under the narration.

All sound is generated here, so nothing needs a licence. Run with the interpreter in .tts/venv.
Usage: add-sound.py [voiced.mp4] [final.mp4]
"""
import json, os, subprocess, sys, tempfile

import numpy as np
import soundfile

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out/openroles-demo-voiced.mp4")
TARGET = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "out/openroles-demo-final.mp4")
RATE = 44100
BED_LEVEL, PLUCK_LEVEL, WHOOSH_LEVEL, CLICK_LEVEL, CHIME_LEVEL = 0.006, 0.008, 0.02, 0.10, 0.05
CHORD_SECONDS, BEAT_SECONDS = 8.0, 0.75
CHORDS = [[220.00, 261.63, 329.63, 392.00], [174.61, 220.00, 261.63, 329.63],
          [130.81, 196.00, 261.63, 329.63], [196.00, 246.94, 293.66, 392.00]]
CLICK_MARKS = ("allowed-", "profile-saved", "question-sent", "conformance-run")
CHIMES = {"receipt": 0.8, "conformance": 6.2, "end": 0.3}

timeline = json.load(open(os.path.join(HERE, "src/timeline.json")))
fps, scenes = timeline["fps"], timeline["scenes"]
total = timeline["totalFrames"] / fps
track = np.zeros(int(total * RATE) + RATE)

def add(sound, at):
    start = int(at * RATE)
    if 0 <= start < len(track) - len(sound):
        track[start:start + len(sound)] += sound

def clock(seconds):
    return np.arange(int(seconds * RATE)) / RATE

def pad(notes):
    t = clock(CHORD_SECONDS + 2)
    tone = sum(np.sin(2 * np.pi * f * d * t) for f in notes for d in (0.997, 1.003)) + 0.5 * np.sin(2 * np.pi * notes[0] / 2 * t)
    edge = np.minimum(1, np.minimum(t / 2, (t[-1] - t) / 2))
    return tone * edge ** 2 * BED_LEVEL

def pluck(freq, level):
    t = clock(1.2)
    return (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)) * np.exp(-t * 5) * np.minimum(1, t / 0.004) * level

def whoosh():
    noise = np.convolve(np.random.default_rng(7).standard_normal(int(0.5 * RATE)), np.ones(60) / 60, "same")
    return noise * np.hanning(len(noise)) ** 2 * WHOOSH_LEVEL * 8

def click():
    t = clock(0.05)
    return np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 120) * CLICK_LEVEL

def chime():
    return np.concatenate([pluck(880, CHIME_LEVEL)[: int(0.14 * RATE)], pluck(1318.5, CHIME_LEVEL)])

def output_time(source_seconds):
    for scene in scenes:
        if scene["kind"] == "clip" and scene["a"] <= source_seconds < scene["b"]:
            return scene["from"] / fps + (source_seconds - scene["a"]) / scene["rate"]
    return None

for i in range(int(total / CHORD_SECONDS) + 1):
    notes = CHORDS[i % len(CHORDS)]
    add(pad(notes), i * CHORD_SECONDS)
    for beat in range(int(CHORD_SECONDS / BEAT_SECONDS)):
        add(pluck(notes[(beat * 3) % len(notes)] * 2, PLUCK_LEVEL), i * CHORD_SECONDS + beat * BEAT_SECONDS + 1)

for scene in scenes[1:]:
    add(whoosh(), scene["from"] / fps - 0.25)
    if scene["id"] in CHIMES:
        add(chime(), scene["from"] / fps + CHIMES[scene["id"]])

marks_file = os.path.join(HERE, "raw/main/frames.json")
if os.path.exists(marks_file):
    marks = json.load(open(marks_file))["marks"]
    for mark in marks:
        at = output_time(mark["t"] - marks[0]["t"])
        if mark["label"].startswith(CLICK_MARKS) and at is not None:
            add(click(), at)
else:
    print("No raw/main/frames.json, so click sounds are left out")

track = track[: int(total * RATE)]
fade = np.minimum(1, np.minimum(clock(total)[: len(track)] / 1.5, (total - clock(total)[: len(track)]) / 3))
path = os.path.join(tempfile.mkdtemp(), "sound.wav")
soundfile.write(path, track * fade, RATE)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", SOURCE, "-i", path, "-filter_complex",
                "[0:a][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.9[out]", "-map", "0:v", "-map", "[out]",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", TARGET], check=True)
print(f"Wrote {TARGET}")
