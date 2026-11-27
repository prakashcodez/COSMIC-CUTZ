import React, { useState, useRef, useEffect, useMemo } from "react";
import { StudioHeader } from "./components/StudioHeader";
import { MomentBrowser } from "./components/MomentBrowser";
import { VideoCanvas } from "./components/VideoCanvas";
import { ClipInspector } from "./components/ClipInspector";
import { TimelineTrack } from "./components/TimelineTrack";

export function StudioPage({
  project,
  clips = [],
  activeClipId,
  onSelectClip,
  editorDraft,
  onEditDraft,
  onEditTrim,
  editorSaveState = "saved",
  editorUndo = [],
  editorRedo = [],
  onUndo,
  onRedo,
  onDecideClip,
  selectedIds = new Set(),
  onToggleSelected,
  onSelectVisible,
  onExportSelected,
  onAddSource,
  onAnalyseAgain,
  waveform = [],
}) {
  const [activeFilter, setActiveFilter] = useState("All moments");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [sortBy, setSortBy] = useState("Source time");
  const [currentTime, setCurrentTime] = useState(0);

  const videoRef = useRef(null);

  // Active clip resolution
  const activeClip = useMemo(() => {
    return clips.find((c) => c.id === activeClipId) || clips[0] || null;
  }, [clips, activeClipId]);

  // Ensure active clip is selected if none specified
  useEffect(() => {
    if (!activeClipId && clips.length > 0 && onSelectClip) {
      onSelectClip(clips[0].id);
    }
  }, [activeClipId, clips, onSelectClip]);

  // Seek handler from timeline
  const handleTimeSeek = (targetTime) => {
    if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
    }
    setCurrentTime(targetTime);
  };

  // Restore cut helper
  const handleRestoreCut = (index) => {
    if (!editorDraft || !editorDraft.cuts) return;
    const nextCuts = editorDraft.cuts.filter((_, idx) => idx !== index);
    onEditDraft?.({ cuts: nextCuts });
  };

  return (
    <div className="studio-workspace-container" aria-label="Unified Editing Studio">
      {/* Studio Top Toolbar */}
      <StudioHeader
        project={project}
        clips={clips}
        selectedIds={selectedIds}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        onAddSource={onAddSource}
        onAnalyseAgain={onAnalyseAgain}
        onExportSelected={onExportSelected}
      />

      {/* Main Studio 3-Pane Body */}
      <div className="studio-main-body">
        {/* Left Pane: Moment Browser */}
        <MomentBrowser
          clips={clips}
          activeClipId={activeClip?.id || ""}
          selectedIds={selectedIds}
          search={search}
          categoryFilter={categoryFilter}
          sortBy={sortBy}
          activeFilter={activeFilter}
          onSelectClip={onSelectClip}
          onToggleSelected={onToggleSelected}
          onSelectVisible={onSelectVisible}
          onDecideClip={onDecideClip}
          onSearchChange={setSearch}
          onCategoryChange={setCategoryFilter}
          onSortChange={setSortBy}
        />

        {/* Center Stage: Video Canvas + Timeline */}
        <div className="studio-center-stage">
          <div className="studio-canvas-wrapper">
            <VideoCanvas
              project={project}
              activeClip={activeClip}
              editorDraft={editorDraft}
              currentTime={currentTime}
              onTimeUpdate={setCurrentTime}
              videoRef={videoRef}
            />
          </div>

          <div className="studio-timeline-wrapper">
            <TimelineTrack
              project={project}
              activeClip={activeClip}
              editorDraft={editorDraft}
              currentTime={currentTime}
              waveform={waveform}
              onTimeSeek={handleTimeSeek}
              onTrimChange={onEditTrim}
              onRestoreCut={handleRestoreCut}
            />
          </div>
        </div>

        {/* Right Pane: Clip Inspector */}
        <ClipInspector
          project={project}
          activeClip={activeClip}
          editorDraft={editorDraft}
          onEditDraft={onEditDraft}
          editorSaveState={editorSaveState}
          canUndo={editorUndo.length > 0}
          canRedo={editorRedo.length > 0}
          onUndo={onUndo}
          onRedo={onRedo}
        />
      </div>
    </div>
  );
}
