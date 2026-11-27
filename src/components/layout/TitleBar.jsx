import React from "react";
import {
  Sun,
  Moon,
  Bell,
  Gear,
} from "@phosphor-icons/react";

export function TitleBar({
  engineReady = false,
  theme = "dark",
  onToggleTheme,
  onOpenSettings,
  activeScreen = "home",
}) {
  return (
    <header className="window-bar" aria-label="Desktop Titlebar">
      <div className="window-brand-minimal">
        <span className="app-edition-tag">STUDIO</span>
        <span className="app-edition-name">Cosmic Cutz 2.0</span>
      </div>

      <div className="window-controls-cluster">
        {/* Local Engine Status Pill */}
        <div
          className={`titlebar-engine-pill ${
            engineReady ? "status-online" : "status-offline"
          }`}
          title={
            engineReady
              ? "Local media & AI engine running on this device"
              : "Engine disconnected"
          }
        >
          <span className="engine-dot" />
          <span className="engine-text">
            {engineReady ? "Local Engine (Online)" : "Local Engine (Offline)"}
          </span>
        </div>

        {/* Apple-style Theme Toggle Pill Switch */}
        <button
          className={`theme-toggle-switch ${theme === "dark" ? "is-dark" : "is-light"}`}
          onClick={onToggleTheme}
          type="button"
          role="switch"
          aria-checked={theme === "dark"}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          aria-label={`Current theme is ${theme}. Click to switch to ${theme === "dark" ? "light" : "dark"} theme.`}
        >
          <span className="theme-toggle-thumb" aria-hidden="true" />
          <span className="theme-toggle-slot slot-sun" aria-hidden="true">
            <Sun size={15} weight={theme === "light" ? "bold" : "regular"} />
          </span>
          <span className="theme-toggle-slot slot-moon" aria-hidden="true">
            <Moon size={15} weight={theme === "dark" ? "fill" : "regular"} />
          </span>
        </button>

        {/* Notifications */}
        <button
          className="titlebar-tool-btn"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={17} />
          <span className="notification-badge" />
        </button>

        {/* Settings */}
        <button
          className={`titlebar-tool-btn ${activeScreen === "settings" ? "active" : ""}`}
          onClick={onOpenSettings}
          title="Studio Settings"
          aria-label="Studio Settings"
        >
          <Gear size={17} weight={activeScreen === "settings" ? "fill" : "regular"} />
        </button>
      </div>
    </header>
  );
}
