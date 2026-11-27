import React from "react";
import {
  Folder,
  Cpu,
  Radio,
  Export,
  HardDrives,
  Info,
  CaretRight,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";

export const SETTINGS_CATEGORIES = [
  { id: "general", label: "General", desc: "Workspace & output paths", Icon: Folder },
  { id: "processing", label: "Processing", desc: "GPU, NVENC & background jobs", Icon: Cpu },
  { id: "youtube-live", label: "YouTube Live", desc: "Live stream capture & DVR", Icon: Radio },
  { id: "export", label: "Export", desc: "Resolution, codec & frame rates", Icon: Export },
  { id: "storage", label: "Storage", desc: "Buffer limits & cache cleanup", Icon: HardDrives },
  { id: "diagnostics", label: "Diagnostics", desc: "System health & engine checks", Icon: Info },
];

export function SettingsCategoryNav({
  activeCategory = "processing",
  onSelectCategory,
  onResetDefaults,
}) {
  return (
    <nav className="settings-category-rail" aria-label="Settings Categories">
      {SETTINGS_CATEGORIES.map(({ id, label, desc, Icon }) => {
        const isActive = activeCategory === id;
        return (
          <button
            key={id}
            type="button"
            className={`settings-nav-btn ${isActive ? "active" : ""}`}
            onClick={() => onSelectCategory(id)}
            aria-current={isActive ? "true" : undefined}
          >
            <div className="settings-nav-btn-left">
              <Icon
                size={18}
                weight={isActive ? "fill" : "regular"}
                className="settings-nav-icon"
              />
              <div className="settings-nav-btn-text">
                <span className="settings-nav-label">{label}</span>
                <span className="settings-nav-desc">{desc}</span>
              </div>
            </div>
            {isActive && (
              <CaretRight size={14} weight="bold" className="settings-nav-chevron" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
