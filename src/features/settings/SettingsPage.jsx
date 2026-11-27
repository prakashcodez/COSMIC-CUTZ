import React, { useEffect, useState } from "react";
import { Gear, Check, ArrowCounterClockwise, WarningCircle, ShieldCheck } from "@phosphor-icons/react";
import { SettingsCategoryNav } from "./components/SettingsCategoryNav";
import { ProcessingCategory } from "./components/ProcessingCategory";
import { GeneralCategory } from "./components/GeneralCategory";
import { YouTubeLiveCategory } from "./components/YouTubeLiveCategory";
import { ExportCategory } from "./components/ExportCategory";
import { StorageCategory } from "./components/StorageCategory";
import { DiagnosticsCategory } from "./components/DiagnosticsCategory";
import { ConfirmModal } from "../../components/ui/ConfirmModal";

const VALID_SETTINGS_TABS = ["general", "processing", "youtube-live", "export", "storage", "diagnostics"];

function resolveSettingsCategory(hashValue) {
  const clean = String(hashValue || "").replace(/^#/, "").trim().toLowerCase();
  if (clean === "youtube") return "youtube-live";
  if (VALID_SETTINGS_TABS.includes(clean)) return clean;
  return null;
}

export function SettingsPage({
  settings = {},
  onUpdateSettings,
  exportOptions = {},
  onUpdateExportOptions,
  onSaveSettings,
  diagnostics = null,
  engineReady = false,
  engineError = "",
  onRefreshDiagnostics,
  isBusy = false,
}) {
  const [activeCategory, setActiveCategory] = useState(() => {
    try {
      return resolveSettingsCategory(window.location.hash) || "general";
    } catch {}
    return "general";
  });

  useEffect(() => {
    const syncFromHash = () => {
      try {
        const resolved = resolveSettingsCategory(window.location.hash);
        if (resolved) {
          setActiveCategory(resolved);
        } else if (!window.location.hash) {
          setActiveCategory("general");
        }
      } catch {}
    };
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("popstate", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("popstate", syncFromHash);
    };
  }, []);
  const [showRestoreModal, setShowRestoreModal] = useState(() => {
    try {
      return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("modal") === "restore";
    } catch {
      return false;
    }
  });
  const [showSaveModal, setShowSaveModal] = useState(() => {
    try {
      return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("modal") === "save";
    } catch {
      return false;
    }
  });

  const handleChangeSetting = (key, value) => {
    onUpdateSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleChangeExportOption = (key, value) => {
    onUpdateExportOptions((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const executeResetDefaults = () => {
    onUpdateSettings((prev) => ({
      ...prev,
      prefer_nvidia: true,
      auto_cleanup: false,
      preserve_fps: true,
      buffer_limit_gb: 2,
      max_upload_gb: 20,
      live_quality: "best",
      export_resolution: "1080p",
      export_codec: "H.264",
      export_quality: "High Quality",
      export_audio_bitrate: "192k",
    }));
    onUpdateExportOptions((prev) => ({
      ...prev,
      resolution: "1080p",
      codec: "H.264",
      aspect: "Keep each clip",
      quality: "High Quality",
      audio_bitrate: "192k",
      preserve_fps: true,
    }));
    setShowRestoreModal(false);
  };

  const executeSaveSettings = () => {
    setShowSaveModal(false);
    onSaveSettings();
  };

  return (
    <div className="settings-workspace" aria-label="Settings Workspace">
      {/* Top Header */}
      <div className="settings-header">
        <div className="settings-header-left">
          <div className="settings-header-icon">
            <Gear size={24} weight="fill" />
          </div>
          <div className="settings-header-text">
            <h1 className="settings-title">Settings</h1>
            <p className="settings-description">
              Customize your workspace, performance, and local AI tools.
            </p>
          </div>
        </div>

        {/* Top-Right Action: Reset Defaults */}
        <div className="settings-header-actions">
          <button
            type="button"
            className="settings-top-reset-btn"
            onClick={() => setShowRestoreModal(true)}
            title="Restore application default settings"
          >
            <ArrowCounterClockwise size={15} weight="bold" />
            <span>Reset to Defaults</span>
          </button>
        </div>
      </div>

      {/* Two-Column Category Split View */}
      <div className="settings-split-container">
        {/* Left Category Rail */}
        <SettingsCategoryNav
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            try {
              const url = new URL(window.location.href);
              url.searchParams.set("screen", "settings");
              url.hash = cat;
              if (url.toString() !== window.location.href) {
                window.history.pushState({ screen: "settings", tab: cat }, "", url.toString());
              }
            } catch {}
          }}
          onResetDefaults={() => setShowRestoreModal(true)}
        />

        {/* Right Main Content Card */}
        <div className="settings-main-card">
          {activeCategory === "general" && (
            <GeneralCategory
              settings={settings}
              onChangeSetting={handleChangeSetting}
              diagnostics={diagnostics}
            />
          )}

          {activeCategory === "processing" && (
            <ProcessingCategory
              settings={settings}
              onChangeSetting={handleChangeSetting}
              diagnostics={diagnostics}
            />
          )}

          {activeCategory === "youtube-live" && (
            <YouTubeLiveCategory
              settings={settings}
              onChangeSetting={handleChangeSetting}
              diagnostics={diagnostics}
            />
          )}

          {activeCategory === "export" && (
            <ExportCategory
              settings={settings}
              onChangeSetting={handleChangeSetting}
              exportOptions={exportOptions}
              onChangeExportOptions={handleChangeExportOption}
              diagnostics={diagnostics}
            />
          )}

          {activeCategory === "storage" && (
            <StorageCategory
              settings={settings}
              onChangeSetting={handleChangeSetting}
              diagnostics={diagnostics}
              onRefreshDiagnostics={onRefreshDiagnostics}
            />
          )}

          {activeCategory === "diagnostics" && (
            <DiagnosticsCategory
              engineReady={engineReady}
              engineError={engineError}
              diagnostics={diagnostics}
              onRefreshDiagnostics={onRefreshDiagnostics}
            />
          )}

          {/* Bottom Save Changes Bar */}
          <div className="settings-footer-actions">
            <button
              type="button"
              className="save-settings-btn"
              onClick={() => setShowSaveModal(true)}
              disabled={Boolean(isBusy)}
              title="Save all changes to disk"
            >
              <Check size={16} weight="bold" />
              <span>{isBusy ? "Saving…" : "Save Changes"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Restore Defaults Confirmation Modal */}
      <ConfirmModal
        isOpen={showRestoreModal}
        title="Restore Default Settings?"
        message="This will reset your performance preferences, export defaults, and buffer limits back to application defaults. Existing project footage and exports will remain completely intact."
        confirmLabel="Restore Defaults"
        cancelLabel="Cancel"
        confirmVariant="danger"
        icon={WarningCircle}
        onConfirm={executeResetDefaults}
        onCancel={() => setShowRestoreModal(false)}
      />

      {/* Save Changes Confirmation Modal */}
      <ConfirmModal
        isOpen={showSaveModal}
        title="Save Settings Changes?"
        message="Are you sure you want to apply and save these configuration changes to your local device?"
        confirmLabel="Confirm & Save"
        cancelLabel="Cancel"
        confirmVariant="primary"
        icon={ShieldCheck}
        onConfirm={executeSaveSettings}
        onCancel={() => setShowSaveModal(false)}
      />
    </div>
  );
}
