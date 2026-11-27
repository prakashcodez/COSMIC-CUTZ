import React from "react";
import { Plus, FolderOpen } from "@phosphor-icons/react";

export function HeroBanner({
  theme = "dark",
  onNewProject,
  onOpenProject,
}) {
  const astronautImage =
    theme === "light"
      ? "/assets/hero/hero-astronaut-light.png"
      : "/assets/hero/hero-astronaut-dark.png";

  return (
    <section className="home-hero-banner" aria-label="Hero Overview">
      {/* Background Astronaut Artwork */}
      <div className="hero-artwork-wrap" aria-hidden="true">
        <img
          key={theme}
          className="hero-artwork-img"
          src={astronautImage}
          alt=""
        />
        <div className="hero-gradient-overlay" />
      </div>

      {/* Content Foreground */}
      <div className="hero-content">
        <div className="hero-greeting">
          <span>Welcome back! 👋</span>
        </div>

        <h1 className="hero-headline">
          Create. Clip. Edit. <span className="highlight-red">Share.</span>
        </h1>

        <p className="hero-description">
          Turn long videos and livestreams into impactful, shareable clips —
          locally on your device.
        </p>

        <div className="hero-actions">
          <button
            className="hero-btn hero-btn-primary"
            onClick={onNewProject}
          >
            <Plus size={18} weight="bold" />
            <span>New Project</span>
          </button>

          <button
            className="hero-btn hero-btn-secondary"
            onClick={onOpenProject}
          >
            <FolderOpen size={18} />
            <span>Open Project</span>
          </button>
        </div>
      </div>
    </section>
  );
}
