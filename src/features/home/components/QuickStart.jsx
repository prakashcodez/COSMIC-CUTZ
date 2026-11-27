import React from "react";
import {
  VideoCamera,
  Radio,
  Scissors,
  FilmStrip,
  Export,
  ArrowRight,
} from "@phosphor-icons/react";

export function QuickStart({ onNavigate, onAutoClip, hasActiveProject = false }) {
  const cards = [
    {
      id: "import",
      title: "Import Video",
      subtitle: "Local / YouTube",
      colorClass: "card-red",
      Icon: VideoCamera,
      action: () => onNavigate("create"),
    },
    {
      id: "live",
      title: "Capture Live",
      subtitle: "YouTube / RTMP",
      colorClass: "card-blue",
      Icon: Radio,
      action: () => onNavigate("live"),
    },
    {
      id: "autoclip",
      title: "Auto-Clip",
      subtitle: "Find best moments",
      colorClass: "card-purple",
      Icon: Scissors,
      action: () => (hasActiveProject ? onAutoClip() : onNavigate("create")),
    },
    {
      id: "edit",
      title: "Edit Clip",
      subtitle: "Trim, crop, enhance",
      colorClass: "card-green",
      Icon: FilmStrip,
      action: () => onNavigate("editor"),
    },
    {
      id: "export",
      title: "Export",
      subtitle: "Up to 4K",
      colorClass: "card-amber",
      Icon: Export,
      action: () => onNavigate("export"),
    },
  ];

  return (
    <section className="home-quick-start" aria-label="Quick Start Workflow">
      <div className="section-title-row">
        <span className="quick-start-kicker">
          <span className="lightning-symbol">⚡</span> Quick Start
        </span>
      </div>

      <div className="quick-start-grid">
        {cards.map(({ id, title, subtitle, colorClass, Icon, action }) => (
          <button
            key={id}
            className={`quick-card ${colorClass}`}
            onClick={action}
            title={`${title} - ${subtitle}`}
          >
            <div className="quick-card-icon-wrap">
              <Icon size={24} weight="fill" className="quick-card-icon" />
            </div>

            <div className="quick-card-copy">
              <strong className="quick-card-title">{title}</strong>
              <small className="quick-card-sub">{subtitle}</small>
            </div>

            <div className="quick-card-arrow" aria-hidden="true">
              <ArrowRight size={15} weight="bold" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
