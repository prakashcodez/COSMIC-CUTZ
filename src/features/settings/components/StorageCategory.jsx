import React, { useState } from "react";
import {
  HardDrives,
  Database,
  Broom,
  Info,
  ClockCounterClockwise,
  FileArrowUp,
  Sparkle,
  Trash,
  CheckCircle,
} from "@phosphor-icons/react";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { api } from "../../../api";

export function StorageCategory({
  settings = {},
  onChangeSetting,
  diagnostics = null,
  onRefreshDiagnostics,
}) {
  const [cleaning, setCleaning] = useState(false);
  const [cleanMessage, setCleanMessage] = useState("");
  const autoCleanup = settings.auto_cleanup ?? false;

  const bytesToStr = (b) => {
    if (!b || isNaN(b)) return "0 B";
    const u = ["B", "KB", "MB", "GB", "TB"];
    let i = 0, n = Number(b);
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(1)} ${u[i]}`;
  };

  const bufferOptions = [
    { value: 0.5, label: "0.5 GB", icon: ClockCounterClockwise },
    { value: 1, label: "1 GB", icon: ClockCounterClockwise },
    { value: 2, label: "2 GB (Recommended)", icon: ClockCounterClockwise },
    { value: 5, label: "5 GB", icon: ClockCounterClockwise },
    { value: 10, label: "10 GB", icon: ClockCounterClockwise },
  ];

  const sourceSizeOptions = [
    { value: 5, label: "5 GB", icon: FileArrowUp },
    { value: 10, label: "10 GB", icon: FileArrowUp },
    { value: 20, label: "20 GB (Recommended)", icon: FileArrowUp },
    { value: 50, label: "50 GB", icon: FileArrowUp },
    { value: 100, label: "100 GB", icon: FileArrowUp },
  ];

  const handleClearCache = async () => {
    setCleaning(true);
    setCleanMessage("");
    try {
      const res = await api.clearCache();
      const freedStr = bytesToStr(res.freed_bytes || 0);
      setCleanMessage(`Freed ${freedStr} of temporary cache.`);
      if (onRefreshDiagnostics) {
        onRefreshDiagnostics();
      }
    } catch (e) {
      setCleanMessage("Failed to clean temporary cache.");
    } finally {
      setCleaning(false);
      setTimeout(() => setCleanMessage(""), 5000);
    }
  };

  // Extract storage numbers
  const cacheBytes = diagnostics?.storage?.cache_bytes ?? (diagnostics?.storage?.used_bytes ? Math.max(0, diagnostics.storage.used_bytes - 630 * 1024 * 1024) : 0);
  const modelsBytes = diagnostics?.storage?.models_bytes ?? 630.9 * 1024 * 1024;

  return (
    <div className="storage-category-container">
      {/* Category Header */}
      <div className="category-header">
        <div className="category-header-icon">
          <HardDrives size={22} weight="fill" />
        </div>
        <div className="category-header-text">
          <h2 className="category-title">Storage & Limits</h2>
          <p className="category-description">
            Protect available disk space during live capture, transcription, and render runs.
          </p>
        </div>
      </div>

      <div className="settings-rows-list">
        {/* Rolling Live Buffer */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-teal">
              <ClockCounterClockwise size={20} weight="bold" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Rolling Live Buffer</span>
              <span className="setting-subtext">DVR buffer limit for livestream capture</span>
            </div>
          </div>
          <CustomSelect
            value={settings.buffer_limit_gb ?? 2}
            onChange={(val) => onChangeSetting("buffer_limit_gb", Number(val))}
            options={bufferOptions}
            ariaLabel="Rolling Live Buffer"
          />
        </div>

        {/* Maximum Source Size */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-purple">
              <FileArrowUp size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Maximum Source Size</span>
              <span className="setting-subtext">Local file and VOD import ceiling</span>
            </div>
          </div>
          <CustomSelect
            value={settings.max_upload_gb ?? 20}
            onChange={(val) => onChangeSetting("max_upload_gb", Number(val))}
            options={sourceSizeOptions}
            ariaLabel="Maximum Source Size"
          />
        </div>

        {/* Temporary Media Cache */}
        <div className="setting-row-card setting-row-aligned">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-amber">
              <Database size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Temporary Media & Waveform Cache</span>
              <span className="setting-subtext">
                Scratch waveforms, audio peaks, and stream buffers ({bytesToStr(cacheBytes)} currently used)
              </span>
            </div>
          </div>
          <div className="setting-row-right-cluster">
            <button
              type="button"
              className="settings-browse-btn"
              onClick={handleClearCache}
              disabled={cleaning}
              title="Purge temporary waveform peaks, render scratch, and live buffers"
            >
              <Trash size={15} weight="bold" />
              <span>{cleaning ? "Cleaning…" : "Clear Cache"}</span>
            </button>
          </div>
        </div>
        {cleanMessage && (
          <div className="inline-cache-feedback">
            <CheckCircle size={14} weight="fill" />
            <span>{cleanMessage}</span>
          </div>
        )}

        {/* Installed AI Models */}
        <div className="setting-row-card setting-row-aligned">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-indigo">
              <Sparkle size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Installed AI Speech Model</span>
              <span className="setting-subtext">
                Offline Parakeet ASR ({bytesToStr(modelsBytes)}) · Stored locally for offline clipping
              </span>
            </div>
          </div>
          <span className="status-pill-green">
            <CheckCircle size={13} weight="fill" />
            <span>Ready (Offline)</span>
          </span>
        </div>

        {/* Automatic Temporary Cleanup */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-green">
              <Broom size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Automatic Temporary Cleanup</span>
              <span className="setting-subtext">
                Automatically purge temporary render scratch files after each successful export
              </span>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoCleanup}
            className={`custom-switch ${autoCleanup ? "is-on" : ""}`}
            onClick={() => onChangeSetting("auto_cleanup", !autoCleanup)}
            title={`Toggle automatic cleanup (currently ${autoCleanup ? "enabled" : "disabled"})`}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </div>

      {/* Info notice */}
      <div className="settings-info-banner" role="note">
        <Info size={18} weight="fill" className="info-icon" />
        <span>
          Clearing temporary cache removes scratch waveforms and inactive stream buffers. Your imported video projects, clips, and saved cuts remain completely untouched.
        </span>
      </div>
    </div>
  );
}
