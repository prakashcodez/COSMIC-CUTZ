import React from "react";
import { FilmSlate, CaretRight, Plus } from "@phosphor-icons/react";
import { ProjectCard } from "./ProjectCard";

export function RecentProjects({
  projects = [],
  onOpenProject,
  onDeleteProject,
  onViewAll,
  onNewProject,
}) {
  const recentList = projects.slice(0, 4);

  return (
    <section className="home-recent-projects" aria-label="Recent Projects">
      <div className="section-header-split">
        <div className="section-title-lockup">
          <FilmSlate size={20} weight="fill" className="section-header-icon" />
          <h2 className="section-heading">Recent Projects</h2>
        </div>

        <button className="view-all-link" onClick={onViewAll}>
          <span>View All</span>
          <CaretRight size={13} weight="bold" />
        </button>
      </div>

      {recentList.length > 0 ? (
        <div className="recent-projects-grid">
          {recentList.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={onOpenProject}
              onDelete={onDeleteProject}
            />
          ))}
        </div>
      ) : (
        <div className="empty-projects-card">
          <div className="empty-projects-content">
            <FilmSlate size={32} weight="duotone" className="empty-slate-icon" />
            <h3>No video projects yet</h3>
            <p>Import your first source file or capture a live stream to start clipping.</p>
            <button className="hero-btn hero-btn-primary" onClick={onNewProject}>
              <Plus size={16} weight="bold" />
              <span>New Project</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
