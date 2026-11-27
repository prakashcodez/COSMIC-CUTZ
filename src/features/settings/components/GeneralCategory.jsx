import React, { useState } from "react";
import { Folder, HardDrives, FolderOpen, ArrowSquareOut, MonitorPlay, Desktop, DownloadSimple } from "@phosphor-icons/react";
import { api } from "../../../api";

export function GeneralCategory({
  settings = {},
  onChangeSetting,
  diagnostics = null,
}) {
  const [browsing, setBrowsing] = useState(false);

  const handleBrowseFolder = async () => {
    setBrowsing(true);
    try {
      // Try backend native Windows folder browser dialog
      const res = await api.browseFolder();
      if (res && res.path) {
        onChangeSetting("output_dir", res.path);
      }
      // Clean cancel ({ path: null, cancelled: true }) returns directly without popping another dialog
    } catch (e) {
      // Only fall back to browser picker if the local backend request itself failed/offline
      try {
        if (typeof window !== "undefined" && window.showDirectoryPicker) {
          const handle = await window.showDirectoryPicker();
          if (handle && handle.name) {
            onChangeSetting("output_dir", handle.name);
          }
        }
      } catch {
        // User cancelled browser picker or permission denied
      }
    } finally {
      setBrowsing(false);
    }
  };

  const handleOpenCurrentFolder = () => {
    if (settings.output_dir) {
      api.openOutput(settings.output_dir).catch(() => {});
    }
  };

  const normalizePath = (p) => String(p || "").trim().replace(/[\\/]+$/, "").toLowerCase();
  const commonFolders = settings.common_folders || {};
  const folderPresets = [
    { key: "videos", label: "Videos", path: commonFolders.videos, Icon: MonitorPlay },
    { key: "desktop", label: "Desktop", path: commonFolders.desktop, Icon: Desktop },
    { key: "downloads", label: "Downloads", path: commonFolders.downloads, Icon: DownloadSimple },
  ].filter((item) => Boolean(item.path));

  return (
    <div className="general-category-container">
      {/* Category Header */}
      <div className="category-header">
        <div className="category-header-icon">
          <Folder size={22} weight="fill" />
        </div>
        <div className="category-header-text">
          <h2 className="category-title">General & Workspace</h2>
          <p className="category-description">
            Manage workspace destinations, output locations, and storage defaults.
          </p>
        </div>
      </div>

      <div className="settings-rows-list">
        {/* Default Export Directory Group */}
        <div className="setting-subgroup-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-red">
              <Folder size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Default Export Directory</span>
              <span className="setting-subtext">
                Folder for exported clips, renders, and final outputs.
              </span>
            </div>
          </div>

          <div className="settings-input-action-group">
            <div className="settings-path-input-wrap">
              <FolderOpen size={16} className="path-leading-icon" />
              <input
                type="text"
                className="settings-input-field with-icon"
                value={settings.output_dir || ""}
                placeholder="C:\Users\you\Videos\Cosmic Cutz"
                onChange={(e) => onChangeSetting("output_dir", e.target.value)}
              />
            </div>
            <button
              type="button"
              className="settings-browse-btn"
              onClick={handleBrowseFolder}
              disabled={browsing}
              title="Select folder from Windows dialog"
            >
              <Folder size={15} weight="bold" />
              <span>{browsing ? "Selecting…" : "Browse"}</span>
            </button>
            {settings.output_dir && (
              <button
                type="button"
                className="settings-action-icon-btn"
                onClick={handleOpenCurrentFolder}
                title="Open export folder in File Explorer"
              >
                <ArrowSquareOut size={16} />
              </button>
            )}
          </div>

          {folderPresets.length > 0 && (
            <div className="quick-folder-presets">
              <span className="quick-preset-label">Quick presets:</span>
              <div className="quick-preset-chips">
                {folderPresets.map(({ key, label, path, Icon }) => {
                  const isMatch = normalizePath(settings.output_dir) === normalizePath(path);
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`quick-preset-btn ${isMatch ? "active" : ""}`}
                      onClick={() => onChangeSetting("output_dir", path)}
                      title={path}
                      aria-pressed={isMatch}
                    >
                      <Icon size={14} weight={isMatch ? "fill" : "duotone"} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Working Storage */}
        <div className="setting-row-card setting-row-aligned">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-blue">
              <HardDrives size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Device Working Storage</span>
              <span className="setting-subtext">
                Internal scratch root for project copies, waveform peaks, and speech cache.
              </span>
            </div>
          </div>
          <div className="setting-row-right-cluster">
            <span className="storage-path-badge monospace" title={diagnostics?.storage?.path}>
              {diagnostics?.storage?.path || "Checking…"}
            </span>
            {diagnostics?.storage?.path && (
              <button
                type="button"
                className="settings-action-icon-btn"
                onClick={() => api.openOutput(diagnostics.storage.path).catch(() => {})}
                title="Open data folder in File Explorer"
              >
                <ArrowSquareOut size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Info notice */}
      <div className="settings-info-banner" role="note">
        <Folder size={18} weight="fill" className="info-icon" />
        <span>
          Original source footage is never modified or moved. Completed clips are saved directly to your chosen export folder.
        </span>
      </div>
    </div>
  );
}
