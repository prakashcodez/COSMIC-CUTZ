import React, { useRef, useCallback } from "react";
import {
  Clock,
  Waveform,
  Sliders,
  Scissors,
  SpeakerHigh,
  TextT,
  Info,
} from "@phosphor-icons/react";

function formatTime(seconds = 0, showSubseconds = true) {
  const s = Math.max(0, Number(seconds) || 0);
  const totalSeconds = Math.floor(s);
  const m = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((s - totalSeconds) * 10);
  const h = Math.floor(m / 60);
  const mins = m % 60;

  let base = "";
  if (h > 0) {
    base = `${h}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  } else {
    base = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return showSubseconds ? `${base}.${tenths}` : base;
}

export function TimelineTrack({
  project,
  activeClip,
  editorDraft,
  currentTime = 0,
  waveform = [],
  onTimeSeek,
  onTrimChange,
  onRestoreCut,
}) {
  const trackRef = useRef(null);
  const totalDuration = Math.max(1, project?.duration || 60);

  const start = editorDraft?.start ?? 0;
  const end = editorDraft?.end ?? totalDuration;
  const clipDuration = Math.max(0.1, end - start);
  const cuts = Array.isArray(editorDraft?.cuts) ? editorDraft.cuts : [];

  // Percentages for timeline track layout
  const startPercent = Math.max(0, Math.min(100, (start / totalDuration) * 100));
  const endPercent = Math.max(0, Math.min(100, (end / totalDuration) * 100));
  const playheadPercent = Math.max(0, Math.min(100, (currentTime / totalDuration) * 100));

  // Handle clicking on timeline track to seek
  const handleTrackClick = (e) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const targetTime = ratio * totalDuration;

    // Clamp seek to clip boundary
    const clamped = Math.max(start, Math.min(end, targetTime));
    onTimeSeek?.(clamped);
  };

  // Adjust Start trim with step
  const stepStart = (delta) => {
    const nextStart = Math.max(0, Math.min(end - 0.5, Number((start + delta).toFixed(1))));
    onTrimChange?.("start", nextStart);
  };

  // Adjust End trim with step
  const stepEnd = (delta) => {
    const nextEnd = Math.max(start + 0.5, Math.min(totalDuration, Number((end + delta).toFixed(1))));
    onTrimChange?.("end", nextEnd);
  };

  // Normalized waveform bars (slice or repeat to 96 bars)
  const bars = (waveform && waveform.length > 0
    ? waveform
    : Array.from({ length: 96 }, (_, i) => Math.sin(i * 0.2) * 20 - 40)
  ).slice(0, 96);

  return (
    <footer className="studio-timeline-panel" aria-label="Timeline & Audio Waveform">
      {/* Timeline Header Row */}
      <div className="timeline-header-bar">
        <div className="timeline-meta-left">
          <div className="timecode-badge current">
            <span className="tc-label">PLAYHEAD</span>
            <span className="tc-digits">{formatTime(currentTime)}</span>
          </div>
          <div className="timecode-divider">/</div>
          <div className="timecode-badge clip-len">
            <span className="tc-label">CLIP DURATION</span>
            <span className="tc-digits">{formatTime(clipDuration, false)} ({clipDuration.toFixed(1)}s)</span>
          </div>
        </div>

        {/* Synced speech snippet ticker */}
        <div className="timeline-transcript-ticker" title="Transcript preview synced with playhead">
          <TextT size={14} className="ticker-icon" />
          <span className="ticker-text">
            {activeClip?.transcript ? `“${activeClip.transcript}”` : "Original audio dialogue"}
          </span>
        </div>

        <div className="timeline-meta-right">
          <div className="trim-badge in-point">
            <span className="tc-label">IN</span>
            <span className="tc-digits">{formatTime(start)}</span>
          </div>
          <div className="trim-badge out-point">
            <span className="tc-label">OUT</span>
            <span className="tc-digits">{formatTime(end)}</span>
          </div>
        </div>
      </div>

      {/* Main Interactive Waveform Track */}
      <div
        className="timeline-track-wrapper"
        ref={trackRef}
        onClick={handleTrackClick}
        title="Click to seek within clip range"
      >
        {/* Out-of-bounds dimmed overlay left */}
        <div
          className="timeline-dimmed-overlay left"
          style={{ width: `${startPercent}%` }}
        />

        {/* Active Range Highlight */}
        <div
          className="timeline-active-range"
          style={{
            left: `${startPercent}%`,
            width: `${Math.max(0.5, endPercent - startPercent)}%`,
          }}
        >
          <div className="range-border top" />
          <div className="range-border bottom" />
          <div className="range-glow" />
        </div>

        {/* Out-of-bounds dimmed overlay right */}
        <div
          className="timeline-dimmed-overlay right"
          style={{ left: `${endPercent}%`, width: `${100 - endPercent}%` }}
        />

        {/* Audio Waveform Bars */}
        <div className="timeline-waveform-bars">
          {bars.map((val, idx) => {
            const barPosPercent = (idx / bars.length) * 100;
            const isInRange = barPosPercent >= startPercent && barPosPercent <= endPercent;
            const heightPercent = Math.max(12, Math.min(100, ((Number(val) || -48) + 60) * 2.2));

            return (
              <span
                key={idx}
                className={`wf-bar ${isInRange ? "in-range" : "out-range"}`}
                style={{ height: `${heightPercent}%` }}
              />
            );
          })}
        </div>

        {/* Pause Cut Markers */}
        {cuts.map((cut, idx) => {
          const cutLeft = Math.max(0, (cut.start / totalDuration) * 100);
          const cutWidth = Math.max(0.3, ((cut.end - cut.start) / totalDuration) * 100);
          return (
            <button
              key={`${cut.start}-${cut.end}-${idx}`}
              type="button"
              className="timeline-pause-marker"
              style={{ left: `${cutLeft}%`, width: `${cutWidth}%` }}
              title={`Speech silence cut (${cut.start.toFixed(1)}s - ${cut.end.toFixed(1)}s). Click to restore.`}
              onClick={(e) => {
                e.stopPropagation();
                onRestoreCut?.(idx);
              }}
            >
              <Scissors size={10} className="cut-icon" />
            </button>
          );
        })}

        {/* Playhead Indicator */}
        <div
          className="timeline-playhead-line"
          style={{ left: `${playheadPercent}%` }}
        >
          <div className="playhead-cap" />
        </div>
      </div>

      {/* Fine-Trim Stepper Controls */}
      <div className="timeline-controls-bar">
        <div className="trim-steppers-group">
          <div className="trim-stepper in-stepper">
            <span className="stepper-label">Trim Start (In):</span>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepStart(-0.5)}
              title="Expand clip 0.5s earlier"
            >
              -0.5s
            </button>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepStart(-0.1)}
              title="Expand clip 0.1s earlier"
            >
              -0.1s
            </button>
            <span className="fine-tc-readout">{formatTime(start)}</span>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepStart(0.1)}
              title="Trim clip 0.1s later"
            >
              +0.1s
            </button>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepStart(0.5)}
              title="Trim clip 0.5s later"
            >
              +0.5s
            </button>
          </div>

          <div className="trim-stepper out-stepper">
            <span className="stepper-label">Trim End (Out):</span>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepEnd(-0.5)}
              title="Trim clip 0.5s earlier"
            >
              -0.5s
            </button>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepEnd(-0.1)}
              title="Trim clip 0.1s earlier"
            >
              -0.1s
            </button>
            <span className="fine-tc-readout">{formatTime(end)}</span>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepEnd(0.1)}
              title="Extend clip 0.1s later"
            >
              +0.1s
            </button>
            <button
              type="button"
              className="fine-step-btn"
              onClick={() => stepEnd(0.5)}
              title="Extend clip 0.5s later"
            >
              +0.5s
            </button>
          </div>
        </div>

        <div className="timeline-summary-hint">
          <Info size={13} />
          <span>Source duration: {formatTime(totalDuration, false)} · Non-destructive sub-second precision</span>
        </div>
      </div>
    </footer>
  );
}
