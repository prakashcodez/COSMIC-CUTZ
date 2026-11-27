import React from "react";
import { Broadcast, VideoCamera, CheckCircle, Info } from "@phosphor-icons/react";
import { CustomSelect } from "../../../components/ui/CustomSelect";

export function YouTubeLiveCategory({
  settings = {},
  onChangeSetting,
  diagnostics = null,
}) {
  const isAvailable = Boolean(diagnostics?.youtube_live?.available);

  const qualityOptions = [
    { value: "best", label: "Best Available Quality (Recommended)", icon: VideoCamera },
    { value: "1080p", label: "1080p · Full HD", icon: VideoCamera },
    { value: "720p", label: "720p · HD", icon: VideoCamera },
    { value: "480p", label: "480p · Standard", icon: VideoCamera },
    { value: "360p", label: "360p · Low Bandwidth", icon: VideoCamera },
  ];

  return (
    <div className="youtube-category-container">
      <div className="category-header">
        <div className="category-header-icon">
          <Broadcast size={22} weight="fill" />
        </div>
        <div className="category-header-text">
          <h2 className="category-title">YouTube Live Capture</h2>
          <p className="category-description">
            Configure livestream DVR backfill and preferred recording resolution.
          </p>
        </div>
      </div>

      <div className="settings-rows-list">
        {/* Preferred Capture Quality */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-amber">
              <VideoCamera size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Preferred Capture Quality</span>
              <span className="setting-subtext">
                Target video resolution for YouTube livestream DVR capture
              </span>
            </div>
          </div>
          <CustomSelect
            value={settings.live_quality || "best"}
            onChange={(val) => onChangeSetting("live_quality", val)}
            options={qualityOptions}
            ariaLabel="Preferred Capture Quality"
          />
        </div>

        {/* ytarchive executable */}
        <div className="setting-subgroup-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-rose">
              <Broadcast size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">YouTube Livestream DVR Engine (ytarchive)</span>
              <span className="setting-subtext">
                Desktop helper used to fetch past hours of active YouTube livestreams. Leave blank to automatically use PATH.
              </span>
            </div>
          </div>

          <div className="settings-input-action-group">
            <input
              type="text"
              className="settings-input-field"
              value={settings.ytarchive_path || ""}
              placeholder="C:\Tools\ytarchive.exe (leave blank to search PATH)"
              onChange={(e) => onChangeSetting("ytarchive_path", e.target.value)}
            />
          </div>

          <div className="helper-status-row">
            <span className="helper-status-label">Engine Status:</span>
            <span className="helper-status-text">
              {isAvailable ? diagnostics.youtube_live.path : "Not detected on PATH (Optional for DVR backfill)"}
            </span>
            <div className={isAvailable ? "status-pill-green" : "status-pill-offline"}>
              {isAvailable && <CheckCircle size={13} weight="fill" />}
              <span>{isAvailable ? "READY" : "OPTIONAL"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Info notice */}
      <div className="settings-info-banner" role="note">
        <Info size={18} weight="fill" className="info-icon" />
        <span>
          If your chosen resolution is unavailable on the live stream, the capture engine automatically falls back to the next highest available quality.
        </span>
      </div>
    </div>
  );
}
