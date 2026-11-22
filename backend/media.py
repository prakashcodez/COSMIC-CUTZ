"""Media inspection, thumbnails, and transparent transcript/audio/scene candidate signals."""

from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
import uuid
from pathlib import Path

import numpy as np
import soundfile as sf

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def command_path(name: str) -> str | None:
    return shutil.which(name) or shutil.which(f"{name}.exe")


def run(args: list[str], timeout=3600, check=True):
    try:
        result = subprocess.run(
            args,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            creationflags=NO_WINDOW,
        )
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f"{Path(args[0]).name} did not finish in time.") from exc
    if check and result.returncode != 0:
        details = (result.stderr or result.stdout or "").strip()[-1800:]
        raise RuntimeError(f"{Path(args[0]).name} failed: {details}")
    return result


def inspect(path: Path) -> dict:
    if not command_path("ffprobe"):
        raise RuntimeError("FFprobe was not found. Install FFmpeg and add its bin folder to PATH, then restart Cosmic Cutz.")
    raw = run([
        command_path("ffprobe"), "-v", "error", "-show_format", "-show_streams",
        "-of", "json", str(path),
    ]).stdout
    result = json.loads(raw)
    video = next((stream for stream in result.get("streams", []) if stream.get("codec_type") == "video"), None)
    if not video:
        raise RuntimeError("This file has no video track.")
    if not any(stream.get("codec_type") == "audio" for stream in result.get("streams", [])):
        raise RuntimeError("This file has no audio track, so speech analysis is unavailable.")
    width, height = int(video.get("width") or 0), int(video.get("height") or 0)
    if width < 16 or height < 16 or width * height > 3840 * 2160:
        raise RuntimeError("Cosmic Cutz currently accepts video up to 4K (3840 × 2160).")
    rotation = int((video.get("tags") or {}).get("rotate") or 0)
    for side in video.get("side_data_list") or []:
        rotation = int(side.get("rotation") or rotation)
    if abs(rotation) in (90, 270):
        width, height = height, width
    rate = (video.get("avg_frame_rate") or video.get("r_frame_rate") or "0/1").split("/")
    fps = float(rate[0]) / max(1.0, float(rate[1])) if len(rate) == 2 else 0.0
    fmt = result.get("format") or {}
    return {
        "duration": float(fmt.get("duration") or 0),
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "codec": str(video.get("codec_name") or "unknown"),
        "audio_codec": next((s.get("codec_name") for s in result.get("streams", []) if s.get("codec_type") == "audio"), "unknown"),
        "size": int(fmt.get("size") or path.stat().st_size),
    }


def make_thumbnail(source: Path, destination: Path, at_seconds: float):
    destination.parent.mkdir(parents=True, exist_ok=True)
    try:
        run([
            command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", f"{max(0, at_seconds):.3f}",
            "-i", str(source), "-frames:v", "1", "-vf", "scale=720:-2:force_original_aspect_ratio=decrease",
            "-q:v", "3", str(destination),
        ], timeout=120)
    except Exception:
        # Fallback to seeking after -i or first frame if timestamp offset occurs
        try:
            run([
                command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(source), "-ss", f"{max(0, at_seconds):.3f}",
                "-frames:v", "1", "-vf", "scale=720:-2:force_original_aspect_ratio=decrease",
                "-q:v", "3", str(destination),
            ], timeout=120)
        except Exception:
            run([
                command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(source), "-frames:v", "1", "-vf", "scale=720:-2:force_original_aspect_ratio=decrease",
                "-q:v", "3", str(destination),
            ], timeout=120)


def stream_thumbnail(project_dir: Path, thumbnail_name: str) -> Path:
    safe = Path(thumbnail_name).name
    result = (project_dir / "previews" / safe).resolve()
    if not result.is_relative_to((project_dir / "previews").resolve()):
        raise ValueError("Invalid thumbnail path")
    return result


def load_audio(path: Path) -> np.ndarray:
    samples, sample_rate = sf.read(str(path), dtype="int16", always_2d=False)
    if sample_rate != 16000:
        raise RuntimeError("The speech sample rate must be 16 kHz.")
    return samples


def loudness_per_second(audio: np.ndarray) -> np.ndarray:
    n = len(audio) // 16000
    if not n:
        return np.zeros(1, dtype=np.float32)
    samples = audio[: n * 16000].reshape(n, 16000).astype(np.float32) / 32768.0
    rms = np.sqrt((samples * samples).mean(axis=1) + 1e-10)
    return (20 * np.log10(rms)).astype(np.float32)


def scene_times(source: Path, duration: float, cancel_check=lambda: None) -> list[float]:
    """Sample at 1fps and ask FFmpeg for scene changes; return times, never visual labels."""
    if not command_path("ffmpeg") or duration < 5:
        return []
    cancel_check()
    result = run([
        command_path("ffmpeg"), "-hide_banner", "-nostdin", "-i", str(source),
        "-vf", "fps=1,scale=160:-2,select=gt(scene\\,0.28),showinfo",
        "-an", "-f", "null", "-",
    ], timeout=max(120, min(7200, int(duration * 2.5))), check=False)
    cancel_check()
    times = []
    for match in re.finditer(r"pts_time:([0-9]+(?:\.[0-9]+)?)", result.stderr or ""):
        value = float(match.group(1))
        if 0 <= value <= duration:
            times.append(value)
    return times[:5000]


def _sentences(words: list[dict]) -> list[dict]:
    sentences, current = [], []

    def flush():
        if not current:
            return
        sentences.append({
            "start": float(current[0]["s"]),
            "end": max(float(current[-1].get("e", current[-1]["s"] + 0.25)), float(current[0]["s"]) + 0.2),
            "text": " ".join(str(word["w"]) for word in current).strip(),
        })
        current.clear()

    for word in words:
        token = str(word.get("w") or "").strip()
        if not token:
            continue
        if current and (float(word["s"]) - float(current[-1].get("e", current[-1]["s"])) > 1.0
                        or float(word["s"]) - float(current[0]["s"]) >= 16):
            flush()
        current.append(word)
        if re.search(r"[.!?][\]\)}\"']*$", token):
            flush()
    flush()
    return [sentence for sentence in sentences if sentence["text"]]


def _category(text: str) -> str:
    value = text.lower()
    if re.search(r"\b(why|how|what if|what is|what's|question)\b", value):
        return "Question"
    if re.search(r"\b(mistake|wrong|failed|failure|problem|fixed|fix)\b", value):
        return "Lesson"
    if re.search(r"\b(when i|i remember|story|first time|then we|one day)\b", value):
        return "Story"
    if re.search(r"\b(should|tip|try|step|start with|make sure)\b", value):
        return "Advice"
    return "Insight"


def _text_signal(text: str) -> tuple[float, list[str]]:
    terms = re.findall(r"[a-zA-Z']+", text.lower())
    if not terms:
        return 0.0, []
    cues = [
        "why", "how", "what if", "mistake", "surprising", "realized", "actually", "never",
        "first time", "the truth", "the reason", "secret", "lesson", "instead", "but then", "finally",
    ]
    found = [cue for cue in cues if cue in text.lower()]
    diversity = len(set(terms)) / max(1, len(terms))
    signal = min(1.0, diversity * 0.72 + min(len(found), 3) * 0.09 + min(len(terms) / 35, 0.12))
    return signal, found


def _pause_cuts(words: list[dict], start: float, end: float, mode: str) -> list[dict]:
    """Suggest short removals inside transcript gaps; keep word edges and long dramatic beats."""
    profiles = {
        "Off": None,
        "Gentle": (1.65, 4.25, 1.25),
        "Balanced": (1.2, 5.0, 2.1),
        "Aggressive": (0.85, 6.0, 3.0),
    }
    profile = profiles.get(mode, profiles["Gentle"])
    if profile is None:
        return []
    minimum, maximum, remove_limit = profile
    speech = sorted(
        (word for word in words if float(word.get("e", 0)) > start and float(word.get("s", 0)) < end),
        key=lambda word: float(word.get("s", 0)),
    )
    cuts = []
    for before, after in zip(speech, speech[1:]):
        left, right = float(before.get("e", before["s"])), float(after["s"])
        gap = right - left
        if gap < minimum or gap > maximum:
            continue
        if re.search(r"[.!?][\]\)}\"']*$", str(before.get("w", ""))) and gap >= 2.5:
            continue
        cut_start, cut_end = max(start, left + 0.12), min(end, right - 0.12)
        available = cut_end - cut_start
        if available <= 0.45:
            continue
        if available > remove_limit:
            margin = (available - remove_limit) / 2
            cut_start += margin
            cut_end -= margin
        cuts.append({"start": round(cut_start, 2), "end": round(cut_end, 2)})
    return cuts


def find_candidates(words: list[dict], energy: np.ndarray, scenes: list[float], duration: float,
                    limit: int, min_seconds=15, max_seconds=60, pause_mode="Gentle", timeline=None) -> list[dict]:
    sentences = _sentences(words)
    windows = []
    if sentences:
        target = min(max_seconds, max(min_seconds, 38))
        cursor = 0
        while cursor < len(sentences):
            start = float(sentences[cursor]["start"])
            if start >= duration:
                break
            chosen, last_end, idx = [], start, cursor
            while idx < len(sentences):
                sentence = sentences[idx]
                if sentence["end"] - start > max_seconds:
                    break
                chosen.append(sentence)
                last_end = float(sentence["end"])
                idx += 1
                if last_end - start >= target:
                    break
            if not chosen:
                cursor += 1
                continue
            
            # Boundary refinement: snap to quiet pauses near edges using timeline troughs
            if timeline is not None and len(timeline.rms) > 0:
                speech_start = max(0.0, timeline.trough_near(max(0.0, start - 0.8), radius=0.8))
                speech_end = min(duration, timeline.trough_near(min(duration, last_end + 1.2), radius=0.8))
            else:
                speech_start = max(0.0, start - 1.2)
                speech_end = min(duration, last_end + 1.5)
                
            if speech_end - speech_start >= min(8, min_seconds * 0.6):
                text = " ".join(item["text"] for item in chosen).strip()
                words_in_clip = re.findall(r"[\w']+", text)
                if len(words_in_clip) >= 7:
                    windows.append({"start": round(speech_start, 2), "end": round(speech_end, 2), "text": text})
            cursor = max(cursor + 1, idx)
    elif duration > 0:
        # Fallback when no speech sentences are detected (ambient/music/instrumental/action clip):
        clip_len = min(duration, float(max_seconds))
        if duration <= max_seconds:
            windows.append({"start": 0.0, "end": round(duration, 2), "text": ""})
        elif timeline is not None and len(timeline.peak_times(min_gap=float(min_seconds))) > 0:
            # Anchor windows around true audio energy peaks
            peaks = timeline.peak_times(min_gap=float(min_seconds))
            for peak in peaks[:limit]:
                p_start = max(0.0, peak - clip_len * 0.35)
                p_end = min(duration, p_start + clip_len)
                windows.append({"start": round(p_start, 2), "end": round(p_end, 2), "text": ""})
        else:
            step = max(float(min_seconds), clip_len * 0.75)
            curr = 0.0
            while curr < duration and len(windows) < limit:
                end_pos = min(duration, curr + clip_len)
                windows.append({"start": round(curr, 2), "end": round(end_pos, 2), "text": ""})
                curr += step

    scored = []
    for window in windows:
        start, end = float(window["start"]), float(window["end"])
        text_signal, cues = _text_signal(window["text"])
        scene_count = sum(start <= point <= end for point in scenes)
        scene_signal = min(1.0, scene_count / 4.0)
        
        reasons = []
        if cues:
            reasons.append("Hook: " + ", ".join(cues[:2]))
        elif window["text"]:
            reasons.append("Complete thought")
            
        ev = None
        if timeline is not None:
            ev = timeline.score(start, end)
            db_over = ev["peak_db_over_baseline"]
            audio_score = ev["score"]
            boundary_quiet = ev["boundary_quiet"]
            if db_over >= 4.0:
                reasons.append(f"+{db_over}dB audio surge")
            if ev["spectral_flux"] >= 0.65:
                reasons.append("high dynamic energy")
            if boundary_quiet >= 0.5:
                reasons.append("natural boundary pause")
            score = max(1, min(100, round(
                10 + 44 * text_signal + 26 * (audio_score / 10.0) + 12 * scene_signal + 8 * boundary_quiet
            )))
        else:
            a, b = int(start), max(int(start) + 1, int(math.ceil(end)))
            levels = energy[a:min(len(energy), b)] if len(energy) else np.array([])
            energy_signal = 0.0
            if len(levels):
                median = float(np.median(energy)) if len(energy) else -45.0
                energy_signal = min(1.0, max(0.0, (float(np.percentile(levels, 70)) - median + 8.0) / 22.0))
            if energy_signal >= 0.55:
                reasons.append("above-baseline audio energy")
            score = max(1, min(100, round(12 + 53 * text_signal + 21 * energy_signal + 14 * scene_signal)))
            
        if scene_count:
            reasons.append(f"{scene_count} scene change{'s' if scene_count != 1 else ''}")
            
        text_words = re.findall(r"[\w']+", window["text"])
        clip_title = (" ".join(text_words[:9]).strip(" .,!?;:") + ("…" if len(text_words) > 9 else "")) if text_words else f"Moment {len(scored) + 1}"
        
        scored.append({
            **window,
            "title": clip_title,
            "cuts": _pause_cuts(words, start, end, pause_mode),
            "score": score,
            "category": _category(window["text"]),
            "reason": "; ".join(reasons) if reasons else "Continuous moment with stable pacing.",
            "evidence": ev,
        })

    # Rank for usefulness, then restore chronological order. The intervals never combine distant source times.
    chosen = sorted(scored, key=lambda item: item["score"], reverse=True)[: max(1, min(50, int(limit)))]
    chosen.sort(key=lambda item: item["start"])
    return chosen

