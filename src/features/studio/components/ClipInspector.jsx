import React from "react";
import {
  SlidersHorizontal,
  ArrowCounterClockwise,
  ArrowClockwise,
  Check,
  SpeakerHigh,
  SpeakerSlash,
  Crop,
  ArrowsIn,
  ArrowsOut,
  Info,
  Clock,
  Sparkle,
  Trash,
} from "@phosphor-icons/react";

function formatTime(seconds = 0) {
  const n = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ClipInspector({
  project,
  activeClip,
  editorDraft,
  onEditDraft,
  editorSaveState = "saved",
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}) {
  if (!activeClip || !editorDraft) {
    return (
      <aside className="studio-inspector-pane studio-inspector-empty" aria-label="Clip Inspector">
        <div className="inspector-placeholder">
          <SlidersHorizontal size={28} weight="duotone" />
          <h3>No Clip Selected</h3>
          <p>Select a clip from the moment browser to inspect framing, pause cuts, and audio settings.</p>
        </div>
      </aside>
    );
  }

  const cuts = Array.isArray(editorDraft.cuts) ? editorDraft.cuts : [];
  const removed = cuts.reduce((sum, cut) => sum + (cut.end - cut.start), 0);
  const netDuration = Math.max(0.1, (editorDraft.end || 0) - (editorDraft.start || 0) - removed);

  const aspectOptions = [
    { v: "9:16", label: "Vertical", sub: "TikTok / Shorts" },
    { v: "16:9", label: "Landscape", sub: "YouTube" },
    { v: "1:1", label: "Square", sub: "Instagram" },
    { v: "Source", label: "Original", sub: `${project?.width || 1920}×${project?.height || 1080}` },
    { v: "Custom", label: "Custom", sub: "Set size" },
  ];

  const handleZoomChange = (val) => {
    onEditDraft?.({ zoom: Math.max(70, Math.min(180, Number(val))) });
  };

  const stepZoom = (delta) => {
    const cur = editorDraft.zoom || 100;
    const rounded = Math.round(cur / 5) * 5;
    handleZoomChange(rounded + delta);
  };

  const handleResetFraming = () => {
    onEditDraft?.({
      zoom: 100,
      x: 50,
      y: 50,
      fit: "Fill",
    });
  };

  const removePauseCut = (index) => {
    onEditDraft?.({
      cuts: cuts.filter((_, idx) => idx !== index),
    });
  };

  const restoreAllPauses = () => {
    onEditDraft?.({ cuts: [] });
  };

  return (
    <aside className="studio-inspector-pane" aria-label="Clip Inspector">
      {/* Inspector Header */}
      <div className="inspector-header">
        <div className="inspector-title-row">
          <div className="inspector-badge-row">
            <span className="inspector-kicker">CLIP INSPECTOR</span>
            <span className={`inspector-save-status ${editorSaveState}`}>
              <i />
              {editorSaveState === "saved"
                ? "Autosaved"
                : editorSaveState === "saving"
                ? "Saving..."
                : editorSaveState === "error"
                ? "Save Error"
                : "Unsaved"}
            </span>
          </div>
          <div className="inspector-history-actions">
            <button
              className="inspector-tool-btn"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo change (Ctrl+Z)"
              aria-label="Undo"
            >
              <ArrowCounterClockwise size={14} />
            </button>
            <button
              className="inspector-tool-btn"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo change (Ctrl+Y)"
              aria-label="Redo"
            >
              <ArrowClockwise size={14} />
            </button>
          </div>
        </div>
        <h2 className="inspector-clip-title" title={activeClip.title}>
          {activeClip.title}
        </h2>
        <div className="inspector-clip-meta">
          <span className="meta-tag meta-category">{activeClip.category || "Moment"}</span>
          <span className="meta-tag meta-score">
            <Sparkle size={12} weight="fill" /> {activeClip.score || 85} signal
          </span>
          <span className="meta-duration">
            <Clock size={12} /> {formatTime(netDuration)} net
          </span>
        </div>
      </div>

      <div className="inspector-scroll-body">
        {/* Aspect Ratio Section */}
        <div className="inspector-section">
          <div className="section-label-row">
            <label className="section-title">Canvas Aspect Ratio</label>
            <span className="section-subtext">{editorDraft.aspect || "9:16"}</span>
          </div>
          <div className="aspect-ratio-grid">
            {aspectOptions.map((opt) => {
              const active = (editorDraft.aspect || "9:16") === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  className={`aspect-option-btn ${active ? "active" : ""}`}
                  onClick={() => onEditDraft?.({ aspect: opt.v })}
                >
                  <span className={`aspect-shape-icon shape-${opt.v.replace(":", "-").toLowerCase()}`} />
                  <span className="aspect-name">{opt.v}</span>
                  <span className="aspect-desc">{opt.sub}</span>
                </button>
              );
            })}
          </div>

          {editorDraft.aspect === "Custom" && (
            <div className="custom-dim-row">
              <label>
                <span>Width</span>
                <input
                  type="number"
                  min="100"
                  max="3840"
                  value={editorDraft.custom_w || 1080}
                  onChange={(e) => onEditDraft?.({ custom_w: Number(e.target.value) })}
                />
              </label>
              <span className="dim-times">×</span>
              <label>
                <span>Height</span>
                <input
                  type="number"
                  min="100"
                  max="3840"
                  value={editorDraft.custom_h || 1920}
                  onChange={(e) => onEditDraft?.({ custom_h: Number(e.target.value) })}
                />
              </label>
            </div>
          )}
        </div>

        {/* Framing & Crop Section */}
        <div className="inspector-section">
          <div className="section-label-row">
            <label className="section-title">Framing & Focal Point</label>
            <button
              type="button"
              className="inspector-text-btn reset-btn"
              onClick={handleResetFraming}
              title="Reset zoom and crop center"
            >
              Reset
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="control-group">
            <div className="control-header">
              <span className="control-name">Zoom Scale</span>
              <div className="zoom-stepper-wrap">
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepZoom(-5)}
                  disabled={(editorDraft.zoom || 100) <= 70}
                >
                  −
                </button>
                <span className="zoom-readout">{Math.round(editorDraft.zoom || 100)}%</span>
                <button
                  type="button"
                  className="step-btn"
                  onClick={() => stepZoom(5)}
                  disabled={(editorDraft.zoom || 100) >= 180}
                >
                  +
                </button>
              </div>
            </div>
            <input
              type="range"
              className="inspector-slider"
              min="70"
              max="180"
              step="1"
              value={editorDraft.zoom || 100}
              onChange={(e) => handleZoomChange(e.target.value)}
            />
            <div className="slider-ticks">
              <span>70%</span>
              <span className="tick-center">100% (Native)</span>
              <span>180%</span>
            </div>
          </div>

          {/* Position Sliders */}
          <div className="position-grid">
            <div className="control-group">
              <div className="control-header">
                <span className="control-name">X-Focus (Pan)</span>
                <span className="val-badge">{Math.round(editorDraft.x ?? 50)}%</span>
              </div>
              <input
                type="range"
                className="inspector-slider"
                min="0"
                max="100"
                step="1"
                value={editorDraft.x ?? 50}
                onChange={(e) => onEditDraft?.({ x: Number(e.target.value) })}
              />
            </div>

            <div className="control-group">
              <div className="control-header">
                <span className="control-name">Y-Focus (Tilt)</span>
                <span className="val-badge">{Math.round(editorDraft.y ?? 50)}%</span>
              </div>
              <input
                type="range"
                className="inspector-slider"
                min="0"
                max="100"
                step="1"
                value={editorDraft.y ?? 50}
                onChange={(e) => onEditDraft?.({ y: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Quick Presets */}
          <div className="preset-row">
            <button
              type="button"
              className={`preset-btn ${editorDraft.x === 50 && editorDraft.y === 50 ? "active" : ""}`}
              onClick={() => onEditDraft?.({ x: 50, y: 50 })}
            >
              Center
            </button>
            <button
              type="button"
              className={`preset-btn ${editorDraft.x === 50 && editorDraft.y === 24 ? "active" : ""}`}
              onClick={() => onEditDraft?.({ x: 50, y: 24 })}
            >
              Speaker Upper
            </button>
            <button
              type="button"
              className={`preset-btn ${editorDraft.x === 50 && editorDraft.y === 76 ? "active" : ""}`}
              onClick={() => onEditDraft?.({ x: 50, y: 76 })}
            >
              Screen Lower
            </button>
          </div>

          {/* Fit vs Fill */}
          <div className="fit-toggle-row">
            <button
              type="button"
              className={`fit-btn ${(editorDraft.fit || "Fill") === "Fit" ? "active" : ""}`}
              onClick={() => onEditDraft?.({ fit: "Fit" })}
            >
              <ArrowsIn size={14} />
              <span>Fit to frame</span>
            </button>
            <button
              type="button"
              className={`fit-btn ${(editorDraft.fit || "Fill") === "Fill" ? "active" : ""}`}
              onClick={() => onEditDraft?.({ fit: "Fill" })}
            >
              <ArrowsOut size={14} />
              <span>Fill frame</span>
            </button>
          </div>
        </div>

        {/* Audio & Pause Cuts */}
        <div className="inspector-section">
          <div className="section-label-row">
            <label className="section-title">Audio & Speech Cuts</label>
            <span className="section-subtext">
              {cuts.length} {cuts.length === 1 ? "pause" : "pauses"} cut
            </span>
          </div>

          {/* Original Audio Toggle */}
          <div className="audio-toggle-card">
            <div className="toggle-info">
              {editorDraft.audio !== false ? (
                <SpeakerHigh size={18} className="audio-icon on" />
              ) : (
                <SpeakerSlash size={18} className="audio-icon off" />
              )}
              <div>
                <strong>Original Audio Track</strong>
                <p>Preserve clean source dialogue without background music mixing</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={editorDraft.audio !== false}
              className={`modern-toggle ${editorDraft.audio !== false ? "on" : ""}`}
              onClick={() => onEditDraft?.({ audio: editorDraft.audio === false })}
            >
              <span className="toggle-thumb" />
            </button>
          </div>

          {/* Pause Cuts List */}
          {cuts.length > 0 ? (
            <div className="pause-cuts-container">
              <div className="pause-list-header">
                <span>Detected Speech Silences</span>
                <button
                  type="button"
                  className="inspector-text-btn restore-all-btn"
                  onClick={restoreAllPauses}
                >
                  Restore All
                </button>
              </div>
              <div className="pause-cuts-list">
                {cuts.map((cut, idx) => (
                  <div key={`${cut.start}-${cut.end}-${idx}`} className="pause-cut-item">
                    <div className="pause-item-meta">
                      <span className="pause-index">PAUSE #{idx + 1}</span>
                      <span className="pause-times">
                        {cut.start.toFixed(1)}s → {cut.end.toFixed(1)}s ({(cut.end - cut.start).toFixed(1)}s)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="pause-restore-btn"
                      onClick={() => removePauseCut(idx)}
                      title="Keep this silence in final clip"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="pause-empty-state">
              <p>No pause cuts marked. Audio will play continuously without speech silence skips.</p>
            </div>
          )}
        </div>

        {/* Non-destructive notice */}
        <div className="inspector-safety-footer">
          <Info size={14} />
          <span>Non-destructive per-clip parameters. Source video stays unchanged.</span>
        </div>
      </div>
    </aside>
  );
}
