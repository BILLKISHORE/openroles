#!/bin/sh
# Adds your recorded narration to the rendered video. Usage: ./add-voice.sh path/to/voice.m4a
set -eu
[ $# -eq 1 ] || { echo "Usage: ./add-voice.sh path/to/voice-recording" >&2; exit 1; }
cd "$(dirname "$0")"
[ -f out/openroles-demo.mp4 ] || { echo "Render the video first: pnpm render" >&2; exit 1; }
ffmpeg -v error -y -i out/openroles-demo.mp4 -i "$1" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -af apad -shortest out/openroles-demo-voiced.mp4
echo "Wrote out/openroles-demo-voiced.mp4"
