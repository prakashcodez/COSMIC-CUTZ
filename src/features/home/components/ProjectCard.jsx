import React, { useState } from "react";
import { DotsThreeVertical, Trash, Play } from "@phosphor-icons/react";

export function ProjectCard({
  project,
  onOpen,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Status mapping
  const status = project.state === "ready" ? "Edited" : project.state === "analyzing" ? "In Progress" : "Draft";
  const statusClass =
    status === "Edited"
      ? "status-edited"
      : status === "In Progress"
      ? "status-progress"
      : "status-draft";

  // Relative time helper
  const formatTimeAgo = (isoString) => {
    if (!isoString) return "Recently";
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return "Just now";
    if (diffHours === 1) return "1 hour ago";
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
  };

  return (
    <div className="recent-project-card">
      {/* Thumbnail area */}
      <div
        className="project-thumb-box"
        onClick={() => onOpen(project)}
        role="button"
        tabIndex={0}
        title={`Open ${project.title}`}
      >
        <img
          src={project.thumbnail_url || "/assets/creator-preview.png"}
          alt={project.title}
          className="project-thumb-img"
          onError={(e) => {
            e.currentTarget.src = "/assets/creator-preview.png";
          }}
        />
        <span className="project-duration-badge">
          {project.duration_label || "00:00"}
        </span>
        <div className="project-play-overlay">
          <Play size={24} weight="fill" />
        </div>
      </div>

      {/* Info footer */}
      <div className="project-meta-row">
        <div className="project-text-block">
          <strong
            className="project-name"
            onClick={() => onOpen(project)}
            title={project.title}
          >
            {project.title}
          </strong>
          <div className="project-sub-row">
            <span className={`project-status-dot ${statusClass}`} />
            <span className="project-status-text">{status}</span>
            <span className="project-meta-separator">·</span>
            <span className="project-time-ago">
              {formatTimeAgo(project.updated_at || project.created_at)}
            </span>
          </div>
        </div>

        {/* Options menu */}
        <div className="project-menu-wrap">
          <button
            className="project-menu-btn"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            aria-label="Project actions"
          >
            <DotsThreeVertical size={16} weight="bold" />
          </button>

          {menuOpen && (
            <div className="project-dropdown-menu">
              <button
                className="dropdown-item"
                onClick={() => {
                  setMenuOpen(false);
                  onOpen(project);
                }}
              >
                <Play size={14} /> Open
              </button>
              <button
                className="dropdown-item danger"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(project);
                }}
              >
                <Trash size={14} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
