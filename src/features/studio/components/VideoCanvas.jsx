import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  ArrowCounterClockwise,
  ArrowClockwise,
  Repeat,
  ArrowsOut,
  ArrowsIn,
  Crop,
  SpeakerHigh,
  SpeakerSlash,
} from "@phosphor-icons/react";

export function VideoCanvas({
  project,
  activeClip,
  editorDraft,
  currentTime = 0,
  onTimeUpdate,
  videoRef,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageContainerRef = useRef(null);

  const start = editorDraft?.start ?? 0;
  const end = editorDraft?.end ?? 1;
  const duration = Math.max(0.1, end - start);
  const clipCurrentTime = Math.max(0, Math.min(duration, currentTime - start));

  // Reset playhead to clip start whenever active clip or draft changes
  useEffect(() => {
    if (videoRef?.current && editorDraft) {
      videoRef.current.currentTime = editorDraft.start;
      onTimeUpdate?.(editorDraft.start);
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [activeClip?.id, editorDraft?.start]);

  // Handle Play / Pause toggle with boundary checks
  const togglePlay = () => {
    const video = videoRef?.current;
    if (!video) return;

    if (video.paused) {
      if (video.currentTime >= end - 0.05 || video.currentTime < start) {
        video.currentTime = start;
        onTimeUpdate?.(start);
      }
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Strict interval clamping to fix the playback boundary leak
  const handleTimeUpdate = (e) => {
    const video = e.currentTarget;
    const time = video.currentTime;

    if (time >= end) {
      if (isLooping) {
        video.currentTime = start;
        onTimeUpdate?.(start);
        video.play().catch(() => {});
      } else {
        video.currentTime = end;
        onTimeUpdate?.(end);
        video.pause();
        setIsPlaying(false);
      }
    } else if (time < start) {
      video.currentTime = start;
      onTimeUpdate?.(start);
    } else {
      onTimeUpdate?.(time);
    }
  };

  // Step relative frames / seconds
  const stepTime = (deltaSeconds) => {
    const video = videoRef?.current;
    if (!video) return;
    const target = Math.max(start, Math.min(end, video.currentTime + deltaSeconds));
    video.currentTime = target;
    onTimeUpdate?.(target);
  };

  // Scrub within clip boundaries
  const handleScrub = (e) => {
    const ratio = Number(e.target.value) / 100;
    const target = start + ratio * duration;
    const video = videoRef?.current;
    if (video) {
      video.currentTime = target;
      onTimeUpdate?.(target);
    }
  };

  const toggleFullscreen = () => {
    if (!stageContainerRef.current) return;
    if (!document.fullscreenElement) {
      stageContainerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Format seconds to mm:ss.d
  const formatTimecode = (sec = 0) => {
    const s = Math.max(0, sec);
    const mins = Math.floor(s / 60);
    const secs = (s % 60).toFixed(1);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(4, "0")}`;
  };

  // Compute aspect ratio styles
  const aspect = editorDraft?.aspect || "9:16";
  const ratioString =
    aspect === "16:9"
      ? "16 / 9"
      : aspect === "1:1"
      ? "1 / 1"
      : aspect === "Source" && project?.width && project?.height
      ? `${project.width} / ${project.height}`
      : aspect === "Custom"
      ? `${editorDraft?.custom_w || 1080} / ${editorDraft?.custom_h || 1920}`
      : "9 / 16";

  const zoomPercent = editorDraft?.zoom ?? 100;
  const posX = editorDraft?.x ?? 50;
  const posY = editorDraft?.y ?? 50;
  const fitMode = editorDraft?.fit === "Fit" ? "contain" : "cover";

  return (
    <section
      ref={stageContainerRef}
      className={`studio-canvas-stage ${isFullscreen ? "is-fullscreen" : ""}`}
      aria-label="Video Preview Canvas"
    >
      {/* Canvas Header Pill HUD */}
      <div className="canvas-header-hud">
        <div className="canvas-hud-tags">
          <span className="hud-badge aspect-badge">
            <Crop size={12} weight="bold" />
            <span>{aspect} Portrait</span>
          </span>
          <span className="hud-badge zoom-badge">
            Zoom {Math.round(zoomPercent)}%
          </span>
          <span className="hud-badge focus-badge">
            Focus ({Math.round(posX)}%, {Math.round(posY)}%)
          </span>
        </div>

        <button
          className="canvas-hud-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
          aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
        >
          {isFullscreen ? <ArrowsIn size={14} /> : <ArrowsOut size={14} />}
        </button>
      </div>

      {/* Main Viewport Stage */}
      <div className="canvas-viewport-center">
        <div
          className="canvas-frame-container"
          style={{ aspectRatio: ratioString }}
          onClick={togglePlay}
          role="button"
          tabIndex={0}
          title={isPlaying ? "Click to Pause" : "Click to Play"}
        >
          <video
            ref={videoRef}
            src={project?.source_url}
            poster={activeClip?.thumbnail_url}
            playsInline
            muted={isMuted || editorDraft?.audio === false}
            onTimeUpdate={handleTimeUpdate}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              e.currentTarget.currentTime = start;
              onTimeUpdate?.(start);
            }}
            style={{
              objectFit: fitMode,
              objectPosition: `${posX}% ${posY}%`,
              transform: `scale(${zoomPercent / 100})`,
              transformOrigin: `${posX}% ${posY}%`,
            }}
          />

          {/* Social Safe Area Guidelines (Overlay) */}
          <div className="social-safe-overlay" aria-hidden="true">
            <div className="safe-margin-top" />
            <div className="safe-margin-right" />
            <div className="safe-margin-bottom" />
            <div className="focus-crosshair" style={{ left: `${posX}%`, top: `${posY}%` }} />
          </div>

          {/* Play/Pause Center Splash (appears briefly on pause) */}
          {!isPlaying && (
            <div className="canvas-center-play-splash">
              <Play size={32} weight="fill" />
            </div>
          )}
        </div>
      </div>

      {/* Transport Controls Bar */}
      <div className="canvas-transport-bar">
        {/* Scrubber Track */}
        <div className="transport-scrub-row">
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            className="transport-scrub-slider"
            value={duration > 0 ? (clipCurrentTime / duration) * 100 : 0}
            onChange={handleScrub}
            aria-label="Scrub clip timeline"
          />
        </div>

        {/* Buttons and Timecode Readout */}
        <div className="transport-controls-row">
          <div className="transport-btn-group">
            <button
              className="transport-btn"
              onClick={() => stepTime(-1)}
              title="Step back 1 second"
              aria-label="Step back 1 second"
            >
              <ArrowCounterClockwise size={16} />
              <span className="step-tag">-1s</span>
            </button>

            <button
              className={`transport-btn-primary ${isPlaying ? "playing" : ""}`}
              onClick={togglePlay}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause size={18} weight="fill" />
              ) : (
                <Play size={18} weight="fill" />
              )}
            </button>

            <button
              className="transport-btn"
              onClick={() => stepTime(1)}
              title="Step forward 1 second"
              aria-label="Step forward 1 second"
            >
              <ArrowClockwise size={16} />
              <span className="step-tag">+1s</span>
            </button>

            <button
              className={`transport-btn ${isLooping ? "active-loop" : ""}`}
              onClick={() => setIsLooping(!isLooping)}
              title={isLooping ? "Looping Enabled" : "Play Once"}
              aria-label="Toggle Looping"
            >
              <Repeat size={16} weight={isLooping ? "bold" : "regular"} />
            </button>

            <button
              className="transport-btn"
              onClick={() => setIsMuted(!isMuted)}
              title={isMuted ? "Unmute" : "Mute"}
              aria-label="Toggle Mute"
            >
              {isMuted ? <SpeakerSlash size={16} /> : <SpeakerHigh size={16} />}
            </button>
          </div>

          <div className="transport-timecode-group">
            <div className="clip-time-counter">
              <strong className="time-current">{formatTimecode(clipCurrentTime)}</strong>
              <span className="time-divider">/</span>
              <span className="time-total">{formatTimecode(duration)}</span>
            </div>

            <span className="source-time-pill" title="Source interval">
              SOURCE {formatTimecode(start)} – {formatTimecode(end)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
