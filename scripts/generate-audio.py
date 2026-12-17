"""Generates the 36 narrated story clips (12 places x 3 languages) with edge-tts."""
import asyncio
import json
import os
import sys

import edge_tts

VOICES = {
    "en": "en-IN-NeerjaNeural",
    "hi": "hi-IN-SwaraNeural",
    "mr": "mr-IN-AarohiNeural",
}
IDS = [
    "csmt", "gateway", "taj", "museum", "rajabai", "flora",
    "crawford", "thomas", "horniman", "afghan", "sassoonDock", "sassoonLib",
]
OUT = "public/audio"
os.makedirs(OUT, exist_ok=True)
sem = asyncio.Semaphore(3)


async def make(pid: str, lang: str, text: str) -> None:
    out = f"{OUT}/{pid}-{lang}.mp3"
    if os.path.exists(out) and os.path.getsize(out) > 5000:
        print("skip", out)
        return
    async with sem:
        for attempt in range(1, 4):
            try:
                comm = edge_tts.Communicate(text, VOICES[lang], rate="-4%")
                await comm.save(out)
                if os.path.getsize(out) > 5000:
                    print("ok", out, os.path.getsize(out) // 1024, "KB")
                    return
            except Exception as exc:  # noqa: BLE001
                print("retry", out, attempt, exc, file=sys.stderr)
                await asyncio.sleep(2 * attempt)
        print("FAILED", out, file=sys.stderr)


async def main() -> None:
    jobs = []
    for pid in IDS:
        with open(f"src/content/places/{pid}.json", encoding="utf-8") as fh:
            place = json.load(fh)
        for lang in ("en", "hi", "mr"):
            jobs.append(make(pid, lang, place["audio"][lang]))
    await asyncio.gather(*jobs)


asyncio.run(main())
