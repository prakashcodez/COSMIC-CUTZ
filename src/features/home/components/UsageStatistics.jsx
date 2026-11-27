import React from "react";
import { ChartBar, FilmStrip, Scissors, HardDrives } from "@phosphor-icons/react";

export function UsageStatistics({
  analytics = null,
}) {
  const videosCount = analytics?.videos_processed ?? 0;
  const clipsCount = analytics?.clips_generated ?? 0;
  const storageGb = analytics?.storage_used_gb ?? 0.8;

  return (
    <aside className="usage-statistics-card" aria-label="Usage Analytics">
      <div className="status-header">
        <div className="status-title-wrap">
          <ChartBar size={18} weight="fill" className="chart-icon" />
          <h3 className="status-title">Usage Statistics</h3>
        </div>
      </div>

      <div className="usage-grid">
        {/* Videos Processed */}
        <div className="stat-card stat-blue">
          <div className="stat-icon-wrap">
            <FilmStrip size={18} weight="fill" className="stat-icon" />
          </div>
          <div className="stat-data-wrap">
            <span className="stat-label">Videos Processed</span>
            <strong className="stat-value">{videosCount}</strong>
          </div>
        </div>

        {/* Clips Generated */}
        <div className="stat-card stat-green">
          <div className="stat-icon-wrap">
            <Scissors size={18} weight="fill" className="stat-icon" />
          </div>
          <div className="stat-data-wrap">
            <span className="stat-label">Clips Generated</span>
            <strong className="stat-value">{clipsCount}</strong>
          </div>
        </div>

        {/* Storage Used */}
        <div className="stat-card stat-purple">
          <div className="stat-icon-wrap">
            <HardDrives size={18} weight="fill" className="stat-icon" />
          </div>
          <div className="stat-data-wrap">
            <span className="stat-label">Storage Used</span>
            <strong className="stat-value">{storageGb} GB</strong>
          </div>
        </div>
      </div>
    </aside>
  );
}
