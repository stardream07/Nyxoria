"""Adds a spoken narration to the demo video and saves it as an MP4 ready for YouTube.

Each scene's line (from demo/timings.json, written by demo/record.mjs) is voiced with Kokoro, an open text-to-speech
model (Apache 2.0) that runs offline, and placed at the start of its scene. Lines that would run into the next scene
are spoken a little faster.

    pip install kokoro-onnx soundfile imageio-ffmpeg
    (download kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx releases)
    python demo/narrate.py --models <folder with the two files> --video <recording.webm>
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).parent
SR = 24000
TRIM = 0.9  # seconds of blank tab at the start of the recording

# Spell names the way they should sound.
SAY_AS = {
    r"\bNyxoria\b": "Nix-oria",
    r"\bKiro\b": "Keero",
    r"\bWren\b": "Ren",
    r"’": "'",
}


def spoken(text: str) -> str:
    for pat, rep in SAY_AS.items():
        text = re.sub(pat, rep, text)
    return text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", required=True)
    ap.add_argument("--video", required=True)
    ap.add_argument("--out", default=None)
    ap.add_argument("--voice", default="af_heart")
    args = ap.parse_args()

    t = json.loads((HERE / "timings.json").read_text(encoding="utf-8"))
    scenes, offset = t["scenes"], t.get("videoOffset", 0.0)
    m = Path(args.models)
    tts = Kokoro(str(m / "kokoro-v1.0.onnx"), str(m / "voices-v1.0.bin"))

    total = t["total"] + offset - TRIM + 0.5
    track = np.zeros(int(total * SR), dtype=np.float32)
    for i, s in enumerate(scenes):
        start = s["start"] + offset - TRIM + 0.35
        slot = (scenes[i + 1]["start"] if i + 1 < len(scenes) else t["total"]) - s["start"] - 0.6
        speed = 1.0
        while True:
            audio, sr = tts.create(spoken(s["say"]), voice=args.voice, speed=speed, lang="en-us")
            dur = len(audio) / sr
            if dur <= slot or speed >= 1.3:
                break
            speed = round(min(1.3, speed * dur / slot + 0.02), 2)
        a = int(max(0, start) * SR)
        end = min(len(track), a + len(audio))
        track[a:end] += audio[: end - a].astype(np.float32)
        print(f"{s['title']:<20} {dur:5.1f}s of {slot:5.1f}s  speed {speed}")

    track = np.clip(track * 0.9, -1, 1)
    wav = HERE / "narration.wav"
    sf.write(wav, track, SR)
    out = Path(args.out) if args.out else Path(args.video).with_name("nyxoria-demo-narrated.mp4")
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-ss", str(TRIM), "-i", args.video, "-i", str(wav),
        "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-r", "30", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out),
    ], check=True)
    wav.unlink()
    print(f"Narrated video: {out}")


if __name__ == "__main__":
    main()
