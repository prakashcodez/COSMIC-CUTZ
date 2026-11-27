import React, { useMemo } from "react";
import {
  MagnifyingGlass,
  Sparkle,
  Clock,
  Check,
  X,
  CheckCircle,
  Funnel,
  FilmStrip,
  ArrowsDownUp,
} from "@phosphor-icons/react";

export function MomentBrowser({
  clips = [],
  activeClipId = "",
  selectedIds = new Set(),
  search = "",
  categoryFilter = "All categories",
  sortBy = "Source time",
  activeFilter = "All moments",
  onSelectClip,
  onToggleSelected,
  onSelectVisible,
  onDecideClip,
  onSearchChange,
  onCategoryChange,
  onSortChange,
}) {
  const categories = useMemo(() => {
    const set = new Set(clips.map((c) => c.category).filter(Boolean));
    return ["All categories", ...Array.from(set).sort()];
  }, [clips]);

  const filteredClips = useMemo(() => {
    let list = clips.filter((clip) => {
      if (activeFilter === "Suggestions" && clip.decision !== "suggested") return false;
      if (activeFilter === "Accepted" && clip.decision !== "accepted") return false;
      if (activeFilter === "Rejected" && clip.decision !== "rejected") return false;
      if (categoryFilter !== "All categories" && clip.category !== categoryFilter) return false;
      if (search.trim()) {
        const query = search.trim().toLowerCase();
        const haystack = `${clip.title} ${clip.transcript || ""} ${clip.category || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === "Duration") {
      list = [...list].sort((a, b) => (b.duration || 0) - (a.duration || 0));
    } else if (sortBy === "Signal score") {
      list = [...list].sort((a, b) => (b.score || 0) - (a.score || 0));
    } else {
      list = [...list].sort((a, b) => (a.start || 0) - (b.start || 0));
    }

    return list;
  }, [clips, activeFilter, categoryFilter, search, sortBy]);

  const allVisibleSelected =
    filteredClips.length > 0 && filteredClips.every((c) => selectedIds.has(c.id));

  return (
    <aside className="moment-browser-pane" aria-label="Moment Candidate Library">
      {/* Search and Filters Bar */}
      <div className="moment-search-container">
        <div className="moment-search-box">
          <MagnifyingGlass size={15} className="search-icon" />
          <input
            type="text"
            className="moment-search-input"
            placeholder="Search moments & speech..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              className="search-clear-btn"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="moment-filter-row">
          <div className="custom-select-wrap">
            <select
              className="moment-select"
              value={categoryFilter}
              onChange={(e) => onCategoryChange(e.target.value)}
              aria-label="Filter by category"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="custom-select-wrap">
            <select
              className="moment-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort moments by"
            >
              <option value="Source time">Source time</option>
              <option value="Signal score">Signal score</option>
              <option value="Duration">Duration</option>
            </select>
          </div>
        </div>

        {/* Selection Bar */}
        <div className="moment-selection-subbar">
          <button
            className="select-visible-link"
            onClick={() => onSelectVisible(filteredClips)}
          >
            <Check size={13} weight="bold" />
            <span>{allVisibleSelected ? "Deselect visible" : "Select visible"}</span>
          </button>

          <span className="selection-count-pill">
            {selectedIds.size} / {clips.length} selected
          </span>
        </div>
      </div>

      {/* Moment Cards List */}
      <div className="moment-cards-scroll">
        {filteredClips.length > 0 ? (
          filteredClips.map((clip) => {
            const isActive = clip.id === activeClipId;
            const isSelected = selectedIds.has(clip.id);

            return (
              <div
                key={clip.id}
                className={`moment-card-item ${isActive ? "active-moment" : ""} ${
                  isSelected ? "selected-moment" : ""
                }`}
                onClick={() => onSelectClip(clip.id)}
                role="button"
                tabIndex={0}
                aria-current={isActive ? "true" : undefined}
              >
                {/* Thumbnail Column */}
                <div className="moment-thumb-column">
                  <div className="moment-thumb-wrapper">
                    <img
                      src={clip.thumbnail_url || "/assets/creator-preview.png"}
                      alt=""
                      className="moment-thumb-img"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = "/assets/creator-preview.png";
                      }}
                    />
                    <span className="moment-duration-tag">
                      {clip.duration_label || "0:30"}
                    </span>
                  </div>

                  <button
                    className={`moment-checkbox ${isSelected ? "checked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelected(clip.id);
                    }}
                    title={isSelected ? "Remove from export" : "Select for export"}
                    aria-label={isSelected ? "Deselect clip" : "Select clip"}
                  >
                    {isSelected && <Check size={12} weight="bold" />}
                  </button>
                </div>

                {/* Content Column */}
                <div className="moment-content-column">
                  <div className="moment-meta-line">
                    <span
                      className={`moment-cat-badge ${
                        clip.category === "Question"
                          ? "badge-amber"
                          : clip.category === "Hook"
                          ? "badge-red"
                          : "badge-purple"
                      }`}
                    >
                      {clip.category || "Moment"}
                    </span>

                    <span className="moment-signal-pill" title="AI excitement & energy signal">
                      <Sparkle size={11} weight="fill" />
                      <span>{clip.score ? `${clip.score}%` : "85%"}</span>
                    </span>
                  </div>

                  <strong className="moment-card-title">{clip.title}</strong>

                  <p className="moment-transcript-preview">
                    {clip.transcript || clip.reason || "High energy speech moment"}
                  </p>

                  <div className="moment-card-footer">
                    <span className="moment-time-range">
                      <Clock size={11} />
                      <span>
                        {clip.start_label || "00:00"} – {clip.end_label || "00:30"}
                      </span>
                    </span>

                    {/* Quick Decision Action */}
                    <div className="moment-decision-group">
                      {clip.decision === "accepted" ? (
                        <button
                          className="decision-btn accepted-badge"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDecideClip(clip, "suggested");
                          }}
                          title="Click to revert to suggestion"
                        >
                          <CheckCircle size={13} weight="fill" />
                          <span>Accepted</span>
                        </button>
                      ) : clip.decision === "rejected" ? (
                        <button
                          className="decision-btn restore-badge"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDecideClip(clip, "suggested");
                          }}
                          title="Restore to suggestions"
                        >
                          <span>Restore</span>
                        </button>
                      ) : (
                        <>
                          <button
                            className="decision-btn accept-action"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDecideClip(clip, "accepted");
                            }}
                            title="Accept moment for export"
                          >
                            <Check size={12} weight="bold" />
                            <span>Accept</span>
                          </button>

                          <button
                            className="decision-btn reject-action"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDecideClip(clip, "rejected");
                            }}
                            title="Reject moment"
                          >
                            <X size={12} weight="bold" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="moment-empty-state">
            <FilmStrip size={32} weight="duotone" className="empty-icon" />
            <h4>No matching moments</h4>
            <p>Try adjusting your search query or category filters.</p>
          </div>
        )}
      </div>
    </aside>
  );
}
