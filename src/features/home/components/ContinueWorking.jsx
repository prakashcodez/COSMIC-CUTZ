import React from "react";
import { Play, CaretRight } from "@phosphor-icons/react";

export function ContinueWorking({
  project = null,
  onOpen,
}) {
  if (!project) return null;

  return (
    <aside className="continue-working-card" aria-label="Continue Working">
      <div className="status-header">
        <div className="status-title-wrap">
          <span className="continue-play-dot">
            <Play size={11} weight="fill" />
          </span>
          <h3 className="status-title">Continue Working</h3>
        </div>
      </div>

      <div
        className="continue-project-box"
        onClick={() => onOpen(project)}
        role="button"
        tabIndex={0}
        title={`Continue working on ${project.title}`}
      >
        <div className="continue-thumb-box">
          <img
            src={project.thumbnail_url || "/assets/creator-preview.png"}
            alt={project.title}
            className="continue-thumb-img"
            onError={(e) => {
              e.currentTarget.src = "/assets/creator-preview.png";
            }}
          />
        </div>

        <div className="continue-info-box">
          <strong className="continue-project-title">{project.title}</strong>
          <span className="continue-subtext">
            Last edited: Today, 10:24 AM
          </span>

          <div className="continue-progress-wrap">
            <div className="continue-progress-track">
              <div className="continue-progress-fill" style={{ width: "72%" }} />
            </div>
            <span className="continue-percent-label">72%</span>
          </div>
        </div>

        <CaretRight size={18} weight="bold" className="continue-caret" />
      </div>
    </aside>
  );
}
