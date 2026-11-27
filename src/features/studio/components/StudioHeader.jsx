import React from "react";
import {
  FilmStrip,
  Plus,
  ArrowClockwise,
  Export,
  ArrowRight,
  CheckCircle,
} from "@phosphor-icons/react";

export function StudioHeader({
  project,
  clips = [],
  selectedIds = new Set(),
  activeFilter = "All moments",
  onFilterChange,
  onAddSource,
  onAnalyseAgain,
  onExportSelected,
}) {
  const formatTimecode = (seconds = 0) => {
    const s = Math.max(0, Math.floor(seconds));
    const m = Math.floor(s / 60);
    const secs = s % 60;
    const h = Math.floor(m / 60);
    const mins = m % 60;
    if (h > 0) {
      return `${h}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const counts = {
    all: clips.length,
    accepted: clips.filter((c) => c.decision === "accepted").length,
    suggestions: clips.filter((c) => c.decision === "suggested").length,
    rejected: clips.filter((c) => c.decision === "rejected").length,
  };

  const filters = [
    { id: "All moments", label: "All moments", count: counts.all },
    { id: "Accepted", label: "Accepted", count: counts.accepted },
    { id: "Suggestions", label: "Suggestions", count: counts.suggestions },
    { id: "Rejected", label: "Rejected", count: counts.rejected },
  ];

  return (
    <header className="studio-top-header" aria-label="Studio Toolbar">
      <div className="studio-header-left">
        <div className="studio-project-meta">
          <span className="studio-kicker">STUDIO WORKSPACE</span>
          <h1 className="studio-project-title" title={project?.title || "Video Project"}>
            {project?.title || "Untitled Project"}
          </h1>
          <span className="studio-source-pill">
            {project?.source_resolution || "1080p"} · {formatTimecode(project?.duration)} total
          </span>
        </div>
      </div>

      <div className="studio-header-center">
        <div className="studio-filter-tabs" role="tablist">
          {filters.map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                role="tab"
                aria-selected={isActive}
                className={`studio-filter-tab ${isActive ? "active" : ""}`}
                onClick={() => onFilterChange(f.id)}
              >
                <span>{f.label}</span>
                <span className="filter-count-badge">{f.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="studio-header-right">
        <button
          className="studio-btn studio-btn-secondary"
          onClick={onAddSource}
          title="Add another source media file"
        >
          <Plus size={15} weight="bold" />
          <span>Add Source</span>
        </button>

        <button
          className="studio-btn studio-btn-secondary"
          onClick={onAnalyseAgain}
          title="Re-run AI speech and scene analysis"
        >
          <ArrowClockwise size={15} />
          <span>Re-analyse</span>
        </button>

        <button
          className="studio-btn studio-btn-primary"
          onClick={onExportSelected}
          disabled={selectedIds.size === 0}
          title={
            selectedIds.size > 0
              ? `Export ${selectedIds.size} selected clip${selectedIds.size === 1 ? "" : "s"}`
              : "Select at least one clip to export"
          }
        >
          <Export size={15} weight="bold" />
          <span>Export ({selectedIds.size})</span>
          <ArrowRight size={13} weight="bold" />
        </button>
      </div>
    </header>
  );
}
