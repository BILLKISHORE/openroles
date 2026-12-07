"""Builds a narration track with the macOS `say` voice, one clip per subtitle, and adds it to the rendered video."""
import json, os, subprocess, sys, tempfile

VOICE = sys.argv[1] if len(sys.argv) > 1 else "Samantha"
t = json.load(open("src/timeline.json")); fps = t["fps"]
SPOKEN = {"eighty thousand dollars": "eighty thousand dollars", "KH-000001": "K H 1"}
tmp = tempfile.mkdtemp()

def length(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]))

inputs, filters, labels = [], [], []
for i, cue in enumerate(t["cues"]):
    start = cue["from"] / fps
    following = t["cues"][i + 1]["from"] / fps if i + 1 < len(t["cues"]) else t["totalFrames"] / fps
    room = following - start - 0.15
    text = cue["text"]
    for a, b in SPOKEN.items(): text = text.replace(a, b)
    path = os.path.join(tmp, f"{i:02d}.aiff")
    for rate in (175, 190, 205, 220, 240):
        subprocess.run(["say", "-v", VOICE, "-r", str(rate), "-o", path, text], check=True)
        if length(path) <= room: break
    print(f"{start:6.1f}s rate {rate} {length(path):.1f}s of {room:.1f}s  {cue['text'][:50]}")
    inputs += ["-i", path]
    filters.append(f"[{i + 1}:a]adelay={int(start * 1000)}:all=1[a{i}]"); labels.append(f"[a{i}]")
graph = ";".join(filters) + ";" + "".join(labels) + f"amix=inputs={len(labels)}:normalize=0,apad[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "out/openroles-demo.mp4", *inputs, "-filter_complex", graph,
                "-map", "0:v", "-map", "[out]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "out/openroles-demo-voiced.mp4"], check=True)
print("Wrote out/openroles-demo-voiced.mp4")
