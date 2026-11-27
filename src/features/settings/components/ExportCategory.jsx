import React from "react";
import {
  Export,
  Monitor,
  FilmStrip,
  ClockAfternoon,
  SlidersHorizontal,
  SpeakerHigh,
  Sparkle,
} from "@phosphor-icons/react";
import { CustomSelect } from "../../../components/ui/CustomSelect";

export function ExportCategory({
  settings = {},
  onChangeSetting,
  exportOptions = {},
  onChangeExportOptions,
  diagnostics = null,
}) {
  const preserveFps = settings.preserve_fps ?? true;

  const resolutionOptions = [
    { value: "720p", label: "720p · HD (Fast)", icon: Monitor },
    { value: "1080p", label: "1080p · Full HD (Recommended)", icon: Monitor },
    { value: "1440p", label: "1440p · 2K QHD (Crisp Creator)", icon: Monitor },
    { value: "2160p", label: "2160p · 4K UHD (Master)", icon: Monitor },
  ];

  const codecOptions = [
    { value: "H.264", label: "H.264 · High Compatibility (MP4)", icon: FilmStrip },
    {
      value: "HEVC",
      label: "HEVC / H.265 · High Efficiency",
      icon: FilmStrip,
      disabled: !diagnostics?.ffmpeg?.hevc,
    },
  ];

  const qualityOptions = [
    { value: "High Quality", label: "High Quality · Clean Visuals (12–20 Mbps)", icon: Sparkle },
    { value: "Balanced", label: "Balanced · Optimal Size & Speed", icon: Sparkle },
    { value: "Smaller File", label: "Smaller File · Compressed for Fast Upload", icon: Sparkle },
  ];

  const audioOptions = [
    { value: "192k", label: "192 kbps · High Standard AAC", icon: SpeakerHigh },
    { value: "320k", label: "320 kbps · Studio Fidelity AAC", icon: SpeakerHigh },
  ];

  return (
    <div className="export-category-container">
      {/* Category Header */}
      <div className="category-header">
        <div className="category-header-icon">
          <Export size={22} weight="bold" />
        </div>
        <div className="category-header-text">
          <h2 className="category-title">Export Defaults</h2>
          <p className="category-description">
            Configure default resolution, codec, bitrate, and frame rate settings for renders.
          </p>
        </div>
      </div>

      <div className="settings-rows-list">
        {/* Default Resolution */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-blue">
              <Monitor size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Default Resolution</span>
              <span className="setting-subtext">Applied to batch renders by default (720p to 4K)</span>
            </div>
          </div>
          <CustomSelect
            value={
              exportOptions.resolution === "2160p · 4K"
                ? "2160p"
                : exportOptions.resolution || "1080p"
            }
            onChange={(val) => onChangeExportOptions("resolution", val)}
            options={resolutionOptions}
            ariaLabel="Default Resolution"
          />
        </div>

        {/* Default Codec */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-purple">
              <FilmStrip size={20} weight="bold" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Default Codec</span>
              <span className="setting-subtext">H.264 or HEVC when supported by FFmpeg</span>
            </div>
          </div>
          <CustomSelect
            value={exportOptions.codec || "H.264"}
            onChange={(val) => onChangeExportOptions("codec", val)}
            options={codecOptions}
            ariaLabel="Default Codec"
          />
        </div>

        {/* Quality Preset */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-teal">
              <SlidersHorizontal size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Quality & Bitrate Target</span>
              <span className="setting-subtext">Balances export file size and visual fidelity</span>
            </div>
          </div>
          <CustomSelect
            value={exportOptions.quality || "High Quality"}
            onChange={(val) => onChangeExportOptions("quality", val)}
            options={qualityOptions}
            ariaLabel="Quality & Bitrate Target"
          />
        </div>

        {/* Audio Quality */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-amber">
              <SpeakerHigh size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Audio Sample Rate & Bitrate</span>
              <span className="setting-subtext">AAC audio encoding bitrate for exported clips</span>
            </div>
          </div>
          <CustomSelect
            value={exportOptions.audio_bitrate || "192k"}
            onChange={(val) => onChangeExportOptions("audio_bitrate", val)}
            options={audioOptions}
            ariaLabel="Audio Bitrate"
          />
        </div>

        {/* Preserve Frame Rate */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-rose">
              <ClockAfternoon size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Preserve Source Frame Rate</span>
              <span className="setting-subtext">Recommended for clean, artifact-free exports</span>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preserveFps}
            className={`custom-switch ${preserveFps ? "is-on" : ""}`}
            onClick={() => onChangeSetting("preserve_fps", !preserveFps)}
            title={`Toggle preserve frame rate (currently ${preserveFps ? "enabled" : "disabled"})`}
          >
            <span className="switch-knob" />
          </button>
        </div>
      </div>
    </div>
  );
}
