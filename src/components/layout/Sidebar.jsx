import React from "react";
import {
  House,
  Plus,
  Radio,
  Folder,
  FilmStrip,
  Stack,
  Export,
} from "@phosphor-icons/react";
import cosmicCutzLogo from "../../assets/brand/cosmic-cutz-mascot-red.png";

export function Sidebar({
  screen = "home",
  onNavigate,
  liveActive = false,
}) {
  const navItems = [
    { id: "home", label: "Home", Icon: House },
    { id: "create", label: "Create", Icon: Plus },
    { id: "live", label: "Live Monitor", Icon: Radio },
    { id: "projects", label: "Projects", Icon: Folder },
    { id: "editor", label: "Editor", Icon: FilmStrip },
    { id: "assets", label: "Assets", Icon: Stack },
    { id: "export", label: "Exports", Icon: Export },
  ];

  return (
    <aside className="app-sidebar" aria-label="Main Navigation">
      {/* Brand Header */}
      <button
        className="sidebar-brand"
        onClick={() => onNavigate("home")}
        title="Go to Home"
      >
        <img
          className="sidebar-logo"
          src={cosmicCutzLogo}
          alt="Cosmic Cutz Logo"
        />
        <div className="sidebar-brand-text">
          <span className="brand-title">
            Cosmic <b>Cutz</b>
          </span>
          <span className="brand-subtitle">AI VIDEO EDITING STUDIO</span>
        </div>
      </button>

      {/* Main Nav Items */}
      <nav className="sidebar-nav">
        {navItems.map(({ id, label, Icon }) => {
          const isActive = screen === id;
          return (
            <button
              key={id}
              className={`sidebar-nav-item ${isActive ? "active" : ""}`}
              onClick={() => onNavigate(id)}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon
                size={18}
                weight="duotone"
                className="nav-icon"
              />
              <span className="nav-label">{label}</span>
              {id === "live" && liveActive && (
                <span className="nav-live-pulse" title="Live stream recording" />
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
