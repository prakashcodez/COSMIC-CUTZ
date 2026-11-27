import React, { useEffect, useState } from "react";
import { HeroBanner } from "./components/HeroBanner";
import { QuickStart } from "./components/QuickStart";
import { RecentProjects } from "./components/RecentProjects";
import { SystemStatus } from "./components/SystemStatus";
import { UsageStatistics } from "./components/UsageStatistics";
import { ContinueWorking } from "./components/ContinueWorking";
import { api } from "../../api";

export function HomePage({
  theme = "dark",
  projects = [],
  activeProject = null,
  engineReady = false,
  diagnostics = null,
  onNavigate,
  onOpenProject,
  onDeleteProject,
}) {
  const [metrics, setMetrics] = useState(null);

  // Poll system metrics periodically
  useEffect(() => {
    let alive = true;
    const fetchMetrics = async () => {
      try {
        const data = await api.systemMetrics();
        if (alive) setMetrics(data);
      } catch (err) {
        // Fallback gracefully to diagnostics if metrics endpoint is temporarily unreachable
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 3500);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  // Compute latest project for "Continue Working"
  const latestProject =
    activeProject ||
    (projects.length > 0 ? projects[0] : metrics?.continue_working);

  return (
    <div className="home-dashboard-layout">
      {/* Primary Left/Center Column */}
      <div className="home-primary-column">
        {/* Section A: Hero Banner */}
        <HeroBanner
          theme={theme}
          onNewProject={() => onNavigate("create")}
          onOpenProject={() => onNavigate("projects")}
        />

        {/* Section B: Quick Start Actions */}
        <QuickStart
          onNavigate={onNavigate}
          onAutoClip={() => {
            if (activeProject) onNavigate("analysis");
            else onNavigate("create");
          }}
          hasActiveProject={Boolean(activeProject)}
        />

        {/* Section C: Recent Projects */}
        <RecentProjects
          projects={projects}
          onOpenProject={onOpenProject}
          onDeleteProject={onDeleteProject}
          onViewAll={() => onNavigate("projects")}
          onNewProject={() => onNavigate("create")}
        />
      </div>

      {/* Secondary Right Column */}
      <aside className="home-secondary-column" aria-label="System Metrics and Activity">
        {/* Section D: System Status Telemetry */}
        <SystemStatus
          metrics={metrics}
          speechReady={diagnostics?.speech?.model_ready ?? engineReady}
        />

        {/* Section E: Usage Analytics */}
        <UsageStatistics
          analytics={metrics?.analytics || {
            videos_processed: projects.length,
            clips_generated: projects.reduce((sum, p) => sum + (p.clip_count || 0), 0),
            storage_used_gb: metrics?.storage?.used_gb ?? 0.8,
          }}
        />

        {/* Section F: Continue Working */}
        <ContinueWorking
          project={latestProject}
          onOpen={onOpenProject}
        />
      </aside>
    </div>
  );
}
