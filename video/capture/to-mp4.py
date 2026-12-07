"""Turns a folder of timestamped screencast frames into a constant 30 fps mp4. Time zero is the first mark.

Each output frame is a link to the newest captured frame at that instant, so the video time matches the marks exactly.
"""
import bisect, json, os, shutil, subprocess, sys

FPS = 30
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(os.path.join(src, "frames.json")))
frames, t0, end = d["frames"], d["marks"][0]["t"], d["marks"][-1]["t"]
stamps = [f["t"] for f in frames]
seq = os.path.join(src, "seq")
shutil.rmtree(seq, ignore_errors=True)
os.makedirs(seq)
total = int((end - t0) * FPS)
for n in range(total):
    index = max(0, bisect.bisect_right(stamps, t0 + n / FPS) - 1)
    os.symlink(os.path.abspath(os.path.join(src, frames[index]["name"])), os.path.join(seq, f"{n:06d}.jpg"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", os.path.join(seq, "%06d.jpg"),
                "-vf", "format=yuv420p,pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-crf", "14", "-preset", "medium",
                "-g", "15", "-threads", "4", out], check=True)
shutil.rmtree(seq)
print(out, f"{total / FPS:.1f}s")
