import React from "react";
import { Pulse, Cpu, HardDrives, Sliders, Lightning, Brain } from "@phosphor-icons/react";

export function SystemStatus({
  metrics = null,
  speechReady = false,
}) {
  const cpuPercent = metrics?.cpu?.percent ?? 14;
  const gpuName = metrics?.gpu?.name || "NVIDIA RTX 4050";
  const gpuPercent = metrics?.gpu?.percent ?? 42;
  const ramUsed = metrics?.ram?.used_gb ?? 7.8;
  const ramTotal = metrics?.ram?.total_gb ?? 16;
  const ramPercent = metrics?.ram?.percent ?? 48;
  const vramUsed = metrics?.vram?.used_gb ?? 2.5;
  const vramTotal = metrics?.vram?.total_gb ?? 6;
  const vramPercent = metrics?.vram?.percent ?? 41;
  const storageFree = metrics?.storage?.free_gb ?? 88.5;

  return (
    <aside className="system-status-card" aria-label="System Hardware Telemetry">
      <div className="status-header">
        <div className="status-title-wrap">
          <Pulse size={18} weight="bold" className="pulse-icon" />
          <h3 className="status-title">System Status</h3>
        </div>

        <button className="customize-pill-btn" title="Live hardware telemetry">
          <Sliders size={13} />
          <span>Telemetry</span>
        </button>
      </div>

      <div className="telemetry-list">
        {/* CPU Metric */}
        <div className="telemetry-row">
          <div className="telemetry-label-row">
            <div className="telemetry-icon-name">
              <span className="metric-badge-tag tag-cyan">CPU</span>
              <span className="metric-name">Processor</span>
            </div>
            <strong className="metric-val">{cpuPercent}%</strong>
          </div>
          <div className="metric-bar-track">
            <div
              className="metric-bar-fill fill-cyan"
              style={{ width: `${Math.min(100, Math.max(6, cpuPercent))}%` }}
            />
          </div>
        </div>

        {/* GPU Metric */}
        <div className="telemetry-row">
          <div className="telemetry-label-row">
            <div className="telemetry-icon-name">
              <Cpu size={15} weight="fill" className="metric-chip-icon gpu-icon" />
              <span className="metric-name">GPU ({gpuName.includes("4050") ? "RTX 4050" : "Discrete"})</span>
            </div>
            <strong className="metric-val">{gpuPercent}%</strong>
          </div>
          <div className="metric-bar-track">
            <div
              className="metric-bar-fill fill-green"
              style={{ width: `${Math.min(100, Math.max(8, gpuPercent))}%` }}
            />
          </div>
        </div>

        {/* VRAM Metric */}
        <div className="telemetry-row">
          <div className="telemetry-label-row">
            <div className="telemetry-icon-name">
              <span className="metric-badge-tag tag-purple">VRAM</span>
              <span className="metric-name">VRAM ({vramTotal} GB)</span>
            </div>
            <strong className="metric-val">{vramUsed} / {vramTotal} GB</strong>
          </div>
          <div className="metric-bar-track">
            <div
              className="metric-bar-fill fill-purple"
              style={{ width: `${Math.min(100, Math.max(8, vramPercent))}%` }}
            />
          </div>
        </div>

        {/* RAM Metric */}
        <div className="telemetry-row">
          <div className="telemetry-label-row">
            <div className="telemetry-icon-name">
              <span className="metric-badge-tag tag-blue">RAM</span>
              <span className="metric-name">System RAM</span>
            </div>
            <strong className="metric-val">{ramUsed} / {ramTotal} GB</strong>
          </div>
          <div className="metric-bar-track">
            <div
              className="metric-bar-fill fill-blue"
              style={{ width: `${Math.min(100, Math.max(8, ramPercent))}%` }}
            />
          </div>
        </div>

        {/* Storage SSD Metric */}
        <div className="telemetry-row">
          <div className="telemetry-label-row">
            <div className="telemetry-icon-name">
              <HardDrives size={15} weight="fill" className="metric-chip-icon storage-icon" />
              <span className="metric-name">Storage (SSD)</span>
            </div>
            <strong className="metric-val">{storageFree} GB free</strong>
          </div>
          <div className="metric-bar-track">
            <div
              className="metric-bar-fill fill-amber"
              style={{ width: `${Math.min(100, Math.max(12, (storageFree / 500) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Prominent Local AI Engine Block */}
      <div className="local-ai-engine-block">
        <div className="ai-engine-info">
          <div className="ai-icon-bubble">
            <Brain size={18} weight="fill" />
          </div>
          <div className="ai-text">
            <strong>Local AI Engine</strong>
            <small>Parakeet TDT 0.6B (Int8 Offline)</small>
          </div>
        </div>
        <span className={`ai-engine-pill ${speechReady ? "pill-online" : "pill-warning"}`}>
          {speechReady ? "Ready & Local" : "Initializing"}
        </span>
      </div>
    </aside>
  );
}
