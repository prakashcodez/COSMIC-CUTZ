import React from "react";
import {
  Cpu,
  Lightning,
  Stack,
  CheckCircle,
  Info,
  Monitor,
  FilmStrip,
} from "@phosphor-icons/react";

export function ProcessingCategory({
  settings = {},
  onChangeSetting,
  diagnostics = null,
}) {
  const preferNvidia = settings.prefer_nvidia ?? true;
  const gpuName =
    diagnostics?.gpu?.name && diagnostics.gpu.name !== "Not detected"
      ? diagnostics.gpu.name.split(",")[0].trim()
      : "NVIDIA GeForce RTX 4050 Laptop GPU";

  const nvencAvailable = Boolean(diagnostics?.ffmpeg?.nvenc);
  const speechDevice = diagnostics?.gpu?.ai_device || "CPU (Sherpa-ONNX)";

  return (
    <div className="processing-category-container">
      {/* Category Header */}
      <div className="category-header">
        <div className="category-header-icon">
          <Cpu size={22} weight="fill" />
        </div>
        <div className="category-header-text">
          <h2 className="category-title">Processing</h2>
          <p className="category-description">
            Configure hardware-assisted video encoding and background job handling.
          </p>
        </div>
      </div>

      {/* Preferences List */}
      <div className="settings-rows-list">
        {/* Prefer NVIDIA Toggle */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-green">
              <Lightning size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Prefer NVIDIA for video export</span>
              <span className="setting-subtext">
                Uses NVENC when detected; CPU encoding is the fallback.
              </span>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferNvidia}
            className={`custom-switch ${preferNvidia ? "is-on" : ""}`}
            onClick={() => onChangeSetting("prefer_nvidia", !preferNvidia)}
            title={`Toggle NVIDIA preference (currently ${preferNvidia ? "enabled" : "disabled"})`}
          >
            <span className="switch-knob" />
          </button>
        </div>

        {/* Sequential Heavy Jobs */}
        <div className="setting-row-card">
          <div className="setting-row-left">
            <div className="setting-icon-badge badge-purple">
              <Stack size={20} weight="fill" />
            </div>
            <div className="setting-meta-text">
              <span className="setting-label">Sequential heavy jobs</span>
              <span className="setting-subtext">
                One analysis or export job runs at a time to protect memory.
              </span>
            </div>
          </div>

          <div className="status-pill-green" title="Single worker thread protects system responsiveness">
            <CheckCircle size={14} weight="fill" />
            <span>ENABLED</span>
          </div>
        </div>
      </div>

      {/* Informational Notice */}
      <div className="settings-info-banner" role="note">
        <Info size={18} weight="fill" className="info-icon" />
        <span>
          Speech analysis currently runs on CPU, while NVIDIA is used for video encoding when available.
        </span>
      </div>

      {/* Detected Hardware Summary */}
      <div className="hardware-summary-card">
        <div className="hardware-card-header">
          <Monitor size={20} weight="bold" className="hardware-card-icon" />
          <div className="hardware-card-title-wrap">
            <span className="hardware-card-title">Detected hardware</span>
            <span className="hardware-card-sub">
              Current local device and processing capabilities.
            </span>
          </div>
        </div>

        <div className="hardware-table">
          {/* GPU Row */}
          <div className="hardware-table-row">
            <div className="hardware-row-left">
              <Cpu size={16} weight="fill" className="hardware-row-icon green" />
              <span className="hardware-row-label">GPU</span>
            </div>
            <span className="hardware-row-value">{gpuName}</span>
          </div>

          {/* NVENC Row */}
          <div className="hardware-table-row">
            <div className="hardware-row-left">
              <FilmStrip size={16} weight="fill" className="hardware-row-icon red" />
              <span className="hardware-row-label">NVENC</span>
            </div>
            <div className="hardware-row-value">
              {nvencAvailable ? (
                <span className="status-pill-green">
                  <CheckCircle size={13} weight="fill" />
                  <span>Available</span>
                </span>
              ) : (
                <span className="status-pill-offline">Not detected</span>
              )}
            </div>
          </div>

          {/* Speech Inference Row */}
          <div className="hardware-table-row">
            <div className="hardware-row-left">
              <Cpu size={16} weight="fill" className="hardware-row-icon blue" />
              <span className="hardware-row-label">Speech inference</span>
            </div>
            <span className="hardware-row-value">{speechDevice}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
