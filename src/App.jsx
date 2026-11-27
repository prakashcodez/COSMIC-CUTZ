import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise, ArrowCounterClockwise, ArrowLeft, ArrowRight, Bell, Check, CheckCircle,
  CaretDown, CircleNotch, Clock, Cpu, Crop, DownloadSimple, Export, FilmStrip, Folder,
  FolderOpen, Gear, HardDrives, House, Info, Link, List, MagnifyingGlass, Monitor, Pause, Play,
  Plus, Radio, Scissors, SlidersHorizontal, Sparkle, SpeakerHigh, SquaresFour, Trash,
  UploadSimple, VideoCamera, WarningCircle, Waveform, X,
} from "@phosphor-icons/react";
import { api } from "./api.js";
import creatorStudio from "./assets/brand/creator-studio.png";
import cosmicCutzLogo from "./assets/brand/cosmic-cutz-mascot-red.png";
import { TitleBar } from "./components/layout/TitleBar";
import { Sidebar } from "./components/layout/Sidebar";
import { CustomSelect } from "./components/ui/CustomSelect";
import { HomePage } from "./features/home/HomePage";
import { StudioPage } from "./features/studio/StudioPage";
import { SettingsPage } from "./features/settings/SettingsPage";

const VALID_SCREENS = ["home", "create", "analysis", "review", "editor", "live", "projects", "assets", "export", "settings"];
const SETTINGS_TABS = ["general", "processing", "youtube-live", "youtube", "export", "storage", "diagnostics"];

function normalizeExportResolution(value) {
  const raw = String(value || "1080p").trim();
  if (raw === "2160p · 4K") return "2160p";
  return raw || "1080p";
}

function resolveScreenFromLocation() {
  try {
    const searchScreen = new URLSearchParams(window.location.search).get("screen");
    const hash = window.location.hash.replace(/^#/, "").toLowerCase();
    if (searchScreen && VALID_SCREENS.includes(searchScreen)) return searchScreen;
    if (hash && SETTINGS_TABS.includes(hash)) return "settings";
    if (hash && VALID_SCREENS.includes(hash)) return hash;
  } catch {}
  return "home";
}

const navItems = [
  { id: "home", label: "Home", Icon: House },
  { id: "live", label: "Live Monitor", Icon: Radio },
  { id: "projects", label: "Projects", Icon: Folder },
  { id: "settings", label: "Settings", Icon: Gear },
];
const terminal = new Set(["completed", "failed", "cancelled"]);

function tc(seconds = 0) {
  const n = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
  return h ? [h, m, s].map((value) => String(value).padStart(2, "0")).join(":") :
    [m, s].map((value) => String(value).padStart(2, "0")).join(":");
}

function bytes(bytes = 0) {
  const n = Number(bytes) || 0;
  if (n < 1024 ** 2) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

function PlanetMark({ small = false }) {
  return <span className={`planet-mark ${small ? "small" : ""}`} aria-hidden="true"><svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="10.5" fill="url(#planetFill)" /><path d="M5 23.5C10.5 16.2 30.4 13.1 39 19.3C42.8 22 37.1 28.2 27.4 31" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M8 30.6C15.4 34 27.7 32 34 27.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".65" /><path d="M27.3 9.6 32.7 5.5l-1.8 7.1" fill="currentColor" /><defs><linearGradient id="planetFill" x1="12" y1="12" x2="33" y2="34"><stop stopColor="#FF755E" /><stop offset="1" stopColor="#B91C1C" /></linearGradient></defs></svg></span>;
}

function Heading({ eyebrow, title, description, actions }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="heading-actions">{actions}</div>}</div>;
}

function Picture({ src, alt = "Frame from source video", className = "" }) {
  return src ? <img className={className} src={src} alt={alt} loading="lazy" /> : <div className={`image-fallback ${className}`}><FilmStrip size={23} /></div>;
}

function ButtonIcon({ title, onClick, children }) {
  return <button className="icon-button" aria-label={title} title={title} onClick={onClick}>{children}</button>;
}

export function App() {
  const [screen, setScreen] = useState(() => resolveScreenFromLocation());
  const [theme, setTheme] = useState(() => {
    try {
      const urlParam = new URLSearchParams(window.location.search).get("theme");
      if (urlParam === "light" || urlParam === "dark") return urlParam;
      return localStorage.getItem("cosmic_theme") || "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    const handlePopState = () => {
      setScreen(resolveScreenFromLocation());
    };
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("hashchange", handlePopState);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("cosmic_theme", theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState("");
  const [diagnostics, setDiagnostics] = useState(null);
  const [settings, setSettings] = useState({
    output_dir: "",
    buffer_limit_gb: 2,
    max_upload_gb: 20,
    prefer_nvidia: true,
    auto_cleanup: false,
    preserve_fps: true,
    ytarchive_path: "",
    live_quality: "best",
    export_resolution: "1080p",
    export_codec: "H.264",
    export_quality: "High Quality",
    export_audio_bitrate: "192k",
  });
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [clips, setClips] = useState([]);
  const [waveform, setWaveform] = useState([]);
  const [busy, setBusy] = useState("");
  const [job, setJob] = useState(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [sourceMode, setSourceMode] = useState("file");
  const [sourceUrl, setSourceUrl] = useState("");
  const [urlAuthorized, setUrlAuthorized] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [clipLength, setClipLength] = useState("Auto");
  const [pauseMode, setPauseMode] = useState("Gentle");
  const [maxClips, setMaxClips] = useState("30");
  const [aspect, setAspect] = useState("9:16");
  const [showMore, setShowMore] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [reviewFilter, setReviewFilter] = useState("All moments");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [sortBy, setSortBy] = useState("Source time");
  const [search, setSearch] = useState("");
  const [listView, setListView] = useState(false);
  const [activeClipId, setActiveClipId] = useState("");
  const [editorDraft, setEditorDraft] = useState(null);
  const [editorSaveState, setEditorSaveState] = useState("saved");
  const [editorUndo, setEditorUndo] = useState([]);
  const [editorRedo, setEditorRedo] = useState([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [liveSession, setLiveSession] = useState(null);
  const [liveMode, setLiveMode] = useState("youtube_live_edge");
  const [liveUrl, setLiveUrl] = useState("");
  const [liveName, setLiveName] = useState("YouTube Stream");
  const [liveWindowSeconds, setLiveWindowSeconds] = useState(3600);
  const [liveDurationSeconds, setLiveDurationSeconds] = useState(0);
  const [liveAuthorized, setLiveAuthorized] = useState(true);
  const [liveDetection, setLiveDetection] = useState(true);
  const [exportRows, setExportRows] = useState([]);
  const [exportOptions, setExportOptions] = useState({ resolution: "1080p", codec: "H.264", quality: "High Quality", audio_bitrate: "192k", aspect: "Keep each clip", preserve_fps: true, output_dir: "" });
  const [confirm, setConfirm] = useState(null);
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const editorDraftRef = useRef(null);
  const handledJob = useRef("");
  const liveAnalysisJobHandled = useRef("");

  const notify = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3600);
  }, []);

  const refreshProjects = useCallback(async () => {
    const list = await api.projects();
    setProjects(list);
    return list;
  }, []);

  const loadProject = useCallback(async (id) => {
    const result = await api.project(id);
    setProject(result.project);
    setClips(result.clips);
    setWaveform(result.project.waveform || []);
    setSelectedIds(new Set(result.clips.filter((clip) => clip.decision === "accepted").map((clip) => clip.id)));
    setActiveClipId((current) => result.clips.some((clip) => clip.id === current) ? current : (result.clips[0]?.id || ""));
    return result;
  }, []);

  const refreshDiagnostics = useCallback(async () => {
    try {
      const [health, info] = await Promise.all([api.health(), api.diagnostics()]);
      setEngineReady(Boolean(health.ok));
      setEngineError("");
      setDiagnostics(info);
      return info;
    } catch (exception) {
      setEngineReady(false);
      setEngineError(exception.message);
      return null;
    }
  }, []);

  const syncExportOptionsFromSettings = useCallback((prefs = {}) => {
    setExportOptions((current) => ({
      ...current,
      resolution: normalizeExportResolution(prefs.export_resolution || current.resolution || "1080p"),
      codec: prefs.export_codec || current.codec || "H.264",
      quality: prefs.export_quality || current.quality || "High Quality",
      audio_bitrate: prefs.export_audio_bitrate || current.audio_bitrate || "192k",
      output_dir: prefs.output_dir || current.output_dir || "",
      preserve_fps: prefs.preserve_fps ?? current.preserve_fps ?? true,
    }));
  }, []);

  const navigateScreen = useCallback((id, { replace = false, projectId } = {}) => {
    const targetScreen = VALID_SCREENS.includes(id) ? id : "home";
    setScreen(targetScreen);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("screen", targetScreen);
      if (projectId) {
        url.searchParams.set("project", projectId);
      }
      if (targetScreen !== "settings") {
        url.hash = "";
      }
      if (url.toString() !== window.location.href) {
        window.history[replace ? "replaceState" : "pushState"]({ screen: targetScreen }, "", url.toString());
      }
    } catch {}
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([api.settings(), api.projects(), api.live()]).then(([settingResult, projectResult, liveResult]) => {
      if (!alive) return;
      if (settingResult.status === "fulfilled") {
        setSettings((current) => ({ ...current, ...settingResult.value }));
        syncExportOptionsFromSettings(settingResult.value);
      }
      if (projectResult.status === "fulfilled") {
        setProjects(projectResult.value);
        const urlParams = new URLSearchParams(window.location.search);
        const requestedProj = urlParams.get("project");
        const requestedScreen = urlParams.get("screen");
        const targetProjId = requestedProj || (
          ["editor", "review", "export"].includes(requestedScreen) && projectResult.value.length > 0
            ? projectResult.value[0].id
            : null
        );
        if (targetProjId) {
          loadProject(targetProjId).then(() => {
            if (alive && requestedScreen === "export") {
              api.exports(targetProjId).then(setExportRows).catch(() => {});
            }
          }).catch(() => {});
        }
      }
      if (liveResult.status === "fulfilled") setLiveSession(liveResult.value);
    });
    refreshDiagnostics();
    return () => { alive = false; };
  }, [refreshDiagnostics, loadProject, syncExportOptionsFromSettings]);

  useEffect(() => {
    if (!job || terminal.has(job.state)) return undefined;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const next = await api.job(job.id);
        if (cancelled) return;
        setJob(next);
        setError(next.error || "");
        if (next.kind === "export" && next.project_id) api.exports(next.project_id).then(setExportRows).catch(() => {});
        if (terminal.has(next.state) && handledJob.current !== next.id) {
          handledJob.current = next.id;
          if (next.state === "completed" && next.kind === "analysis" && next.project_id) {
            const result = await loadProject(next.project_id);
            navigateScreen("review", { projectId: next.project_id });
            notify(`Found ${result.clips.length} moments in your source.`);
          } else if (next.state === "completed" && next.kind === "download" && next.payload?.project_id) {
            await loadProject(next.payload.project_id);
            await refreshProjects();
            navigateScreen("create", { projectId: next.payload.project_id });
            notify("VOD is ready for local analysis.");
          } else if (next.state === "completed" && next.kind === "export") {
            if (next.project_id) await api.exports(next.project_id).then(setExportRows);
            await refreshProjects();
            notify(next.payload?.failed ? "Export finished with errors; failed clips can be retried." : "Your clean clips are ready.");
          }
        }
      } catch (exception) { if (!cancelled) setError(exception.message); }
    }, 900);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [job?.id, job?.state, loadProject, refreshProjects, notify, navigateScreen]);

  useEffect(() => {
    if (screen !== "live") return undefined;
    let alive = true;
    const refresh = async () => {
      try {
        const session = await api.live();
        if (!alive) return;
        setLiveSession(session);
        const analysisId = session?.analysis_job_id;
        if (analysisId && liveAnalysisJobHandled.current !== analysisId) {
          const linkedJob = await api.job(analysisId);
          if (!alive) return;
          liveAnalysisJobHandled.current = analysisId;
          if (linkedJob.state === "completed" && linkedJob.project_id) {
            const result = await loadProject(linkedJob.project_id);
            if (!alive) return;
            navigateScreen("review", { projectId: linkedJob.project_id });
            notify(`YouTube window analyzed · ${result.clips.length} moments ready to review.`);
          } else if (linkedJob.state === "failed") {
            setError(linkedJob.error || "Local analysis of the captured YouTube window failed.");
          } else {
            handledJob.current = "";
            setJob(linkedJob);
            navigateScreen("analysis", { projectId: linkedJob.project_id });
          }
        }
      } catch (e) { if (alive) setError(e.message); }
    };
    refresh();
    const timer = window.setInterval(refresh, 1600);
    return () => { alive = false; window.clearInterval(timer); };
  }, [screen, loadProject, notify, navigateScreen]);

  const activeClip = clips.find((clip) => clip.id === activeClipId) || clips[0] || null;
  useEffect(() => {
    if ((screen === "review" || screen === "editor") && project && !activeClipId && clips.length > 0) {
      setActiveClipId(clips[0].id);
    }
  }, [screen, project?.id, activeClipId, clips]);
  useEffect(() => {
    if (!project || !activeClipId) { setEditorDraft(null); return; }
    const clip = clips.find((item) => item.id === activeClipId);
    if (!clip) return;
    const initialDraft = { start: clip.edit?.start ?? clip.start, end: clip.edit?.end ?? clip.end,
      aspect: clip.edit?.aspect || aspect, custom_w: clip.edit?.custom_w || 1080, custom_h: clip.edit?.custom_h || 1920,
      fit: clip.edit?.fit || "Fill", zoom: clip.edit?.zoom || 100, x: clip.edit?.x ?? 50, y: clip.edit?.y ?? 50,
      audio: clip.edit?.audio !== false, cuts: Array.isArray(clip.edit?.cuts) ? clip.edit.cuts : [] };
    editorDraftRef.current = initialDraft;
    setEditorDraft(initialDraft);
    setEditorSaveState("saved");
    setEditorUndo([]); setEditorRedo([]);
  }, [project?.id, activeClipId]);

  useEffect(() => {
    if (!project || !activeClipId || !editorDraft || editorSaveState !== "unsaved") return undefined;
    const clipId = activeClipId, projectId = project.id;
    const snapshot = JSON.stringify(editorDraft);
    const timer = window.setTimeout(async () => {
      setEditorSaveState("saving");
      try {
        const updated = await api.updateClip(projectId, clipId, editorDraft);
        setClips((list) => list.map((clip) => clip.id === updated.id ? updated : clip));
        if (JSON.stringify(editorDraftRef.current) === snapshot) setEditorSaveState("saved");
      } catch (exception) {
        setError(exception.message);
        setEditorSaveState("error");
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [project?.id, activeClipId, editorDraft, editorSaveState]);

  const filteredClips = useMemo(() => {
    let list = clips.filter((clip) => {
      if (reviewFilter === "Suggestions" && clip.decision !== "suggested") return false;
      if (reviewFilter === "Accepted" && clip.decision !== "accepted") return false;
      if (reviewFilter === "Rejected" && clip.decision !== "rejected") return false;
      if (categoryFilter !== "All categories" && clip.category !== categoryFilter) return false;
      return `${clip.title} ${clip.transcript} ${clip.category}`.toLowerCase().includes(search.trim().toLowerCase());
    });
    if (sortBy === "Duration") list = [...list].sort((a, b) => b.duration - a.duration);
    else if (sortBy === "Signal score") list = [...list].sort((a, b) => b.score - a.score);
    else list = [...list].sort((a, b) => a.start - b.start);
    return list;
  }, [clips, reviewFilter, categoryFilter, search, sortBy]);

  const openScreen = async (id) => {
    setError("");
    navigateScreen(id);
    if (id === "projects" || id === "assets") await refreshProjects().catch((e) => setError(e.message));
    if (id === "export" && project) await api.exports(project.id).then(setExportRows).catch((e) => setError(e.message));
    if (id === "settings") {
      try {
        const [prefs] = await Promise.all([api.settings(), refreshDiagnostics()]);
        setSettings((current) => ({ ...current, ...prefs }));
        syncExportOptionsFromSettings(prefs);
      }
      catch (e) { setError(e.message); }
    }
  };

  const importFile = async (file) => {
    if (!file) return;
    setBusy("Importing and inspecting source"); setError(""); setProject(null); setClips([]);
    try {
      const result = await api.importFile(file, file.name.replace(/\.[^.]+$/, ""));
      await loadProject(result.project.id); await refreshProjects(); navigateScreen("create", { projectId: result.project.id });
      notify("Source copied into your local project. The original file was left untouched.");
    } catch (e) { setError(e.message); }
    finally { setBusy(""); if (fileRef.current) fileRef.current.value = ""; }
  };

  const importUrl = async () => {
    setError("");
    try { const result = await api.importUrl(sourceUrl, urlAuthorized); handledJob.current = ""; setJob(result.job); navigateScreen("analysis"); }
    catch (e) { setError(e.message); }
  };

  const analyse = async () => {
    if (!project) return;
    setError(""); setBusy("Starting local analysis");
    const [min_seconds, max_seconds] = clipLength === "15–30 sec" ? [15, 30] : clipLength === "30–60 sec" ? [30, 60] : clipLength === "60–90 sec" ? [60, 90] : [15, 60];
    try {
      const result = await api.analyse(project.id, { min_seconds, max_seconds, max_clips: Number(maxClips), pause_mode: pauseMode, aspect });
      handledJob.current = ""; setJob(result.job); navigateScreen("analysis", { projectId: project.id });
    } catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const cancelJob = async () => {
    if (!job) return;
    try { await api.cancelJob(job.id); setJob((current) => ({ ...current, state: "cancelling", stage: "Stopping at the next safe point" })); }
    catch (e) { setError(e.message); }
  };

  const toggleSelected = (id) => setSelectedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const selectVisible = () => setSelectedIds((current) => {
    const next = new Set(current), allSelected = filteredClips.length > 0 && filteredClips.every((clip) => next.has(clip.id));
    filteredClips.forEach((clip) => allSelected ? next.delete(clip.id) : next.add(clip.id)); return next;
  });

  const decideClip = async (clip, decision) => {
    try {
      await api.decideClip(project.id, clip.id, decision);
      setClips((current) => current.map((item) => item.id === clip.id ? { ...item, decision } : item));
      if (decision === "rejected") setSelectedIds((current) => { const next = new Set(current); next.delete(clip.id); return next; });
      else if (decision === "accepted") setSelectedIds((current) => new Set(current).add(clip.id));
      notify(decision === "accepted" ? "Moment accepted." : decision === "rejected" ? "Moment rejected; you can recover it from the library." : "Moment restored to suggestions.");
    } catch (e) { setError(e.message); }
  };

  const openEditor = (id) => { setActiveClipId(id); navigateScreen("editor", { projectId: project?.id }); };
  const editDraft = (patch) => {
    setEditorDraft((current) => { if (!current) return current; const next = { ...current, ...patch }; editorDraftRef.current = next; setEditorUndo((history) => [...history.slice(-39), current]); setEditorRedo([]); return next; });
    setEditorSaveState("unsaved");
  };
  const editTrim = (key, value) => {
    if (!editorDraft) return;
    const start = key === "start" ? value : editorDraft.start;
    const end = key === "end" ? value : editorDraft.end;
    const cuts = (editorDraft.cuts || []).filter((cut) => cut.start >= start && cut.end <= end);
    editDraft({ [key]: value, cuts });
  };
  const undoEdit = () => { if (!editorUndo.length || !editorDraft) return; const previous = editorUndo.at(-1); editorDraftRef.current = previous; setEditorRedo((stack) => [...stack, editorDraft]); setEditorDraft(previous); setEditorUndo((stack) => stack.slice(0, -1)); setEditorSaveState("unsaved"); };
  const redoEdit = () => { if (!editorRedo.length || !editorDraft) return; const next = editorRedo.at(-1); editorDraftRef.current = next; setEditorUndo((stack) => [...stack, editorDraft]); setEditorDraft(next); setEditorRedo((stack) => stack.slice(0, -1)); setEditorSaveState("unsaved"); };

  const saveEditor = async () => {
    if (!project || !activeClip || !editorDraft) return;
    setBusy("Saving clip edits");
    try { const updated = await api.updateClip(project.id, activeClip.id, editorDraft); setClips((list) => list.map((clip) => clip.id === updated.id ? updated : clip)); setEditorSaveState("saved"); notify("Per-clip edit settings saved."); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const launchExport = async (ids = [...selectedIds]) => {
    if (!project || !ids.length) return;
    setBusy("Preparing sequential export"); setError("");
    try {
      const result = await api.startExport({
        project_id: project.id,
        clip_ids: ids,
        ...exportOptions,
        resolution: normalizeExportResolution(exportOptions.resolution),
        audio_bitrate: exportOptions.audio_bitrate || settings.export_audio_bitrate || "192k",
        output_dir: exportOptions.output_dir || settings.output_dir,
      });
      handledJob.current = ""; setJob(result); navigateScreen("export", { projectId: project.id }); setExportRows(await api.exports(project.id));
    } catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const startLive = async () => {
    setError("");
    try {
      const windowHours = liveMode === "youtube"
        ? liveWindowSeconds / 3600
        : liveMode === "youtube_live_edge"
          ? (liveDurationSeconds > 0 ? liveDurationSeconds / 3600 : 0)
          : 0;
      const session = await api.startLive({
        url: liveUrl,
        name: liveName || "YouTube Stream",
        authorized: true,
        detect_moments: liveDetection,
        source_type: liveMode,
        window_hours: windowHours,
      });
      setLiveSession(session);
      notify(liveMode === "youtube"
        ? "YouTube DVR capture started. Cosmic Cutz will finalize the window and auto-clip moments."
        : liveMode === "youtube_live_edge"
          ? (liveDurationSeconds > 0 ? `Recording YouTube live stream for ${liveDurationSeconds >= 3600 ? `${liveDurationSeconds / 3600}h` : `${liveDurationSeconds / 60}m`}. Moments will be auto-clipped.` : "YouTube live capture started. Stop whenever you have enough footage to auto-clip.")
          : "Live capture connected; your local rolling buffer is active.");
    }
    catch (e) { setError(e.message); }
  };
  const stopLive = async () => {
    if (!liveSession) return;
    try { setLiveSession(await api.stopLive(liveSession.id)); notify("Live capture stopped. Saved events remain in Projects."); }
    catch (e) { setError(e.message); }
  };
  const saveLiveEvent = async (event) => {
    try { const result = await api.saveLiveEvent(liveSession.id, event.id); await loadProject(result.project.id); await refreshProjects(); setActiveClipId(result.clip_id); navigateScreen("review", { projectId: result.project.id }); notify("Live moment saved as an editable project."); }
    catch (e) { setError(e.message); }
  };

  const saveSettings = async () => {
    setBusy("Saving preferences");
    try {
      const payload = {
        ...settings,
        export_resolution: normalizeExportResolution(exportOptions.resolution),
        export_codec: exportOptions.codec || "H.264",
        export_quality: exportOptions.quality || "High Quality",
        export_audio_bitrate: exportOptions.audio_bitrate || "192k",
      };
      const result = await api.saveSettings(payload);
      setSettings((current) => ({ ...current, ...result }));
      syncExportOptionsFromSettings(result);
      await refreshDiagnostics();
      notify("Device settings saved.");
    }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const removeProject = (item) => setConfirm({
    title: "Remove this project?", body: "The local project copy and suggestions will be removed. The original video and completed exports are preserved.",
    action: async () => { try { await api.deleteProject(item.id); if (project?.id === item.id) { setProject(null); setClips([]); navigateScreen("create"); } await refreshProjects(); setConfirm(null); notify("Project removed. Original source and exports were preserved."); } catch (e) { setError(e.message); setConfirm(null); } },
  });
  const cleanProject = () => setConfirm({
    title: "Clean temporary analysis media?", body: "This removes temporary speech audio and working files. The imported source copy, clip edits, and final exports stay available.",
    action: async () => { try { await api.cleanup(project.id); notify("Temporary analysis media cleaned safely."); } catch (e) { setError(e.message); } setConfirm(null); },
  });

  const openProject = async (item) => {
    try { const result = await loadProject(item.id); navigateScreen(result.clips.length ? "review" : "create", { projectId: item.id }); }
    catch (e) { setError(e.message); }
  };

  const title = ({ home: "Home", create: "New Project", analysis: "Analysis", review: "Editing Studio", editor: "Editing Studio", live: "Live Monitor", projects: "Projects", assets: "Assets", export: "Export", settings: "Settings" })[screen] || "Home";
  const mediaToolsReady = Boolean(engineReady && diagnostics?.ffmpeg?.available && diagnostics?.ffprobe?.available);
  const render = () => ({ home: renderHome, create: renderCreate, analysis: renderAnalysis, review: renderStudio, editor: renderStudio, live: renderLive, projects: renderProjects, assets: renderAssets, export: renderExport, settings: renderSettings }[screen] || renderHome)();

  function renderHome() {
    return (
      <HomePage
        theme={theme}
        projects={projects}
        activeProject={project}
        engineReady={engineReady}
        diagnostics={diagnostics}
        onNavigate={openScreen}
        onOpenProject={openProject}
        onDeleteProject={removeProject}
      />
    );
  }

  function renderCreate() {
    return <div className="page create-page">
      <Heading eyebrow="YOUR LOCAL CREATOR STUDIO" title={project ? "Give your footage a second look." : "Find the moments worth sharing."} description="Bring in a video, refine its strongest moments, and shape clean clips for your next edit." actions={<span className={`engine-pill ${mediaToolsReady ? "online" : engineReady ? "warning" : "offline"}`}><i />{mediaToolsReady ? "Local tools ready" : engineReady ? "Checking media tools" : "Engine offline"}</span>} />
      {engineError && <div className="engine-notice"><WarningCircle size={17} /><span>{engineError}</span><button className="text-button" onClick={refreshDiagnostics}>Retry connection <ArrowClockwise size={14} /></button></div>}
      {mediaToolsReady && !diagnostics?.speech?.model_ready && <div className="model-setup-note"><Info size={15} /><span>The first analysis downloads the local English speech model once (about 480 MB).</span></div>}
      <div className="create-layout"><section className="create-main panel">
        <div className="section-topline"><div><span className="section-kicker">01 / ADD A SOURCE</span><h2>Start with your video</h2><p>Your file stays on this computer. Cosmic Cutz works from a separate project copy.</p></div><span className="source-size-pill"><HardDrives size={14} /> Up to {settings.max_upload_gb || 20} GB</span></div>
        <div className="source-tabs" role="tablist" aria-label="Source type">{[{ id: "file", label: "Local file", Icon: FolderOpen }, { id: "vod", label: "Video link", Icon: Link }, { id: "live", label: "Live input", Icon: Radio }].map(({ id, label, Icon }) => <button key={id} role="tab" aria-selected={sourceMode === id} className={sourceMode === id ? "selected" : ""} onClick={() => id === "live" ? openScreen("live") : setSourceMode(id)}><Icon size={17} />{label}</button>)}</div>
        {sourceMode === "file" && <div className={`dropzone ${dropActive ? "drop-active" : ""}`} onDragOver={(e) => { e.preventDefault(); setDropActive(true); }} onDragLeave={() => setDropActive(false)} onDrop={(e) => { e.preventDefault(); setDropActive(false); importFile(e.dataTransfer.files?.[0]); }}>
          <input ref={fileRef} type="file" hidden accept="video/mp4,video/quicktime,video/x-matroska,video/x-msvideo,video/webm,.m4v,.ts" onChange={(e) => importFile(e.target.files?.[0])} />
          {project ? <div className="source-loaded"><Picture src={project.thumbnail_url} alt="Imported video frame" className="source-loaded-image" /><div className="source-loaded-info"><span className="tag tag-red"><CheckCircle size={13} /> SOURCE READY</span><strong>{project.title}</strong><span>{project.source_name}</span><div className="source-metadata"><span>{tc(project.duration)}</span><span>{project.source_resolution}</span><span>{project.fps ? `${project.fps} fps` : "Frame rate unknown"}</span></div></div><ButtonIcon title="Remove current project from workspace" onClick={() => { setProject(null); setClips([]); }}><X size={16} /></ButtonIcon></div> : <><div className="upload-illustration"><div className="upload-orbit orbit-one" /><div className="upload-orbit orbit-two" /><div className="upload-symbol"><UploadSimple size={25} /></div><span className="spark spark-a" /><span className="spark spark-b" /></div><strong>Drop a video to start creating</strong><span className="drop-helper">MP4, MOV, MKV, AVI, WebM, M4V, or TS · up to 4K</span><div className="drop-actions"><button className="button button-primary" onClick={() => fileRef.current?.click()}><FolderOpen size={16} /> Browse video</button><span>or drop it here</span></div></>}
          {busy && <div className="drop-busy"><Loading label={busy} /></div>}
        </div>}
        {sourceMode === "vod" && <div className="url-panel"><div className="url-emblem"><Link size={21} /></div><div className="url-entry"><label htmlFor="source-url">A supported VOD link</label><div className="url-input-row"><input id="source-url" type="url" placeholder="https://youtube.com/watch?v=…" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} /><button className="button button-primary" disabled={!sourceUrl || !urlAuthorized} onClick={importUrl}>Inspect & add <ArrowRight size={15} /></button></div><p>Public VODs from YouTube, Twitch, and Kick when access is permitted. Playlists, private sources, live URLs, and DRM are not supported.</p><label className="check-row"><input type="checkbox" checked={urlAuthorized} onChange={(e) => setUrlAuthorized(e.target.checked)} /><span>I have permission to process this video and its platform permits access.</span></label></div></div>}
        {error && <div className="inline-alert error-alert"><WarningCircle size={16} /><span>{error}</span><ButtonIcon title="Dismiss error" onClick={() => setError("")}><X size={14} /></ButtonIcon></div>}
        {project && <>
          <div className="analysis-preferences"><div className="preferences-copy"><span className="section-kicker">02 / LOCAL ANALYSIS</span><h3>Set your starting point</h3><p>Review suggestions before anything is exported.</p></div><div className="preference-fields"><label>Clip length<select value={clipLength} onChange={(e) => setClipLength(e.target.value)}><option>Auto</option><option>15–30 sec</option><option>30–60 sec</option><option>60–90 sec</option></select></label><label>Starting frame<select value={aspect} onChange={(e) => setAspect(e.target.value)}><option value="9:16">9:16 Vertical</option><option value="16:9">16:9 Landscape</option><option value="1:1">1:1 Square</option><option value="Source">Keep source</option></select></label></div><button className="text-button disclosure" onClick={() => setShowMore((v) => !v)}>More controls <CaretDown size={15} className={showMore ? "rotate" : ""} /></button>
            {showMore && <div className="expanded-preferences"><label>Pause reduction<select value={pauseMode} onChange={(e) => setPauseMode(e.target.value)}><option>Off</option><option>Gentle</option><option>Balanced</option><option>Aggressive</option></select><small>Word-timing suggestions are visible and reversible in each clip editor.</small></label><label>Maximum suggestions<select value={maxClips} onChange={(e) => setMaxClips(e.target.value)}>{[10, 20, 30, 50].map((n) => <option key={n}>{n}</option>)}</select><small>Suggestions use speech, audio activity, and scene signals.</small></label></div>}
          </div>
          <div className="source-export-note"><Info size={16} /><span><strong>Source:</strong> {project.source_resolution} · <strong>Output:</strong> selected later. A larger export can upscale but cannot add source detail.</span></div>
          <div className="create-footer"><span><CheckCircle size={16} /> Original stays untouched · local analysis and export</span><button className="button button-primary button-large" onClick={analyse} disabled={!engineReady || Boolean(busy)}>{busy ? <Loading label={busy} /> : <>Find clip moments <Sparkle size={16} weight="fill" /></>}</button></div>
        </>}
      </section>
      <aside className="create-rail"><div className="rail-art panel"><img className="rail-creator-image" src={creatorStudio} alt="Creator recording a podcast in a red-lit studio" /><div className="rail-art-shade" /><span className="rail-art-label">COSMIC CUTZ / LOCAL STUDIO</span><strong>From long-form<br /><em>to shareable.</em></strong><p>Clear source timecodes. Continuous moments. Clean footage you can finish your way.</p></div>
        <div className="workflow-card panel"><div className="rail-heading"><span className="section-kicker">A SIMPLE FLOW</span><span className="soft-badge">3 STEPS</span></div>{[{ n: "01", title: "Add a source", text: "Choose your footage or VOD" }, { n: "02", title: "Refine moments", text: "Review and edit each clip" }, { n: "03", title: "Export clean", text: "Ready for After Effects" }].map((step) => <div className="workflow-step" key={step.n}><span className="step-number">{step.n}</span><div><strong>{step.title}</strong><small>{step.text}</small></div><span className="step-dot" /></div>)}</div>
        <div className="local-note"><span className="local-note-icon"><ShieldIcon /></span><div><strong>On your device</strong><p>Media stays in your local Cosmic Cutz workspace.</p></div></div>
      </aside></div>
      {projects.length > 0 && <section className="recent-work panel"><div className="recent-work-heading"><div><span className="section-kicker">YOUR WORKSPACE</span><h2>Pick up where you left off</h2></div><button className="text-button" onClick={() => openScreen("projects")}>All projects <ArrowRight size={14} /></button></div><div className="recent-project-grid">{projects.slice(0, 3).map((item) => <button className="recent-project" key={item.id} onClick={() => openProject(item)}><Picture src={item.thumbnail_url} alt={`Frame from ${item.title}`} className="recent-project-image" /><span className="recent-project-copy"><strong>{item.title}</strong><span>{item.source_resolution} <i /> {item.duration_label}</span></span><ArrowRight size={15} /></button>)}</div></section>}
    </div>;
  }

  function renderAnalysis() {
    const progress = Math.max(0, Math.min(100, Math.round((job?.progress || 0) * 100)));
    const download = job?.kind === "download";
    return <div className="page analysis-page"><Heading eyebrow={download ? "SUPPORTED VOD IMPORT" : "LOCAL MEDIA WORKER"} title={download ? "Bringing your source into the studio." : "Listening for a complete thought."} description="The worker reports its real stage and progress. No time estimate is shown when it cannot be measured." actions={<button className="button button-secondary" onClick={() => openScreen("create")}><ArrowLeft size={15} /> Back to New Project</button>} />
      <section className="analysis-workspace panel"><div className="analysis-source-row"><Picture src={project?.thumbnail_url} alt="Source video frame" className="analysis-source-image" /><div><span className="tag tag-red">{download ? "SUPPORTED VOD" : "LOCAL SOURCE"}</span><h2>{project?.title || job?.payload?.source_title || "Preparing source"}</h2><p>{project ? `${tc(project.duration)} · ${project.source_resolution}` : "Checking public source access"}</p></div><span className={`analysis-status status-${job?.state || "queued"}`}><i />{job?.state || "queued"}</span></div>
        <div className="analysis-progress-head"><div><span className="section-kicker">CURRENT STEP</span><strong>{job?.stage || "Waiting for the media worker"}</strong></div><span className="progress-value">{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
        <div className="analysis-detail-row"><span><CircleNotch size={15} className={job?.state === "running" ? "spin" : ""} />{job?.state === "failed" ? "Needs attention" : job?.state === "completed" ? "Finished" : "Working on this device"}</span><button className="button button-secondary" onClick={cancelJob} disabled={!job || terminal.has(job.state)}>Cancel task</button></div>
        {job?.error && <div className="inline-alert error-alert"><WarningCircle size={17} /><span>{job.error}</span></div>}{job?.state === "failed" && job.kind === "analysis" && <button className="button button-primary" onClick={analyse}><ArrowClockwise size={15} /> Try again</button>}
        <div className="analysis-steps">{[{ n: "01", title: "Inspect source", text: "Codec, duration, dimensions" }, { n: "02", title: "Understand speech", text: "Parakeet · local English model" }, { n: "03", title: "Check audio & scenes", text: "Activity signals, not loudness alone" }, { n: "04", title: "Prepare previews", text: "Continuous source moments" }].map((item, index) => <div className={progress >= [4, 18, 76, 98][index] ? "active" : ""} key={item.n}><span>{item.n}</span><div><strong>{item.title}</strong><small>{item.text}</small></div></div>)}</div>
        <div className="analysis-footnote"><Info size={15} /> The local speech model downloads once (about 480 MB). First-time setup needs internet; analysis then runs locally. Current speech recognition is English-only.</div>
      </section></div>;
  }

  function ClipCard({ clip }) {
    const selected = selectedIds.has(clip.id);
    return <article className={`clip-card panel ${selected ? "selected" : ""} ${listView ? "clip-list-row" : ""}`}><div className="clip-image-wrap"><button className="clip-image-button" onClick={() => openEditor(clip.id)} title="Open clip editor"><Picture src={clip.thumbnail_url} alt={`Frame from ${clip.title}`} className="clip-image" /><span className="clip-image-gradient" /><span className="clip-image-play"><Play size={14} weight="fill" /></span></button><button className={`clip-select ${selected ? "checked" : ""}`} onClick={() => toggleSelected(clip.id)} aria-label={selected ? "Deselect clip" : "Select clip"}>{selected && <Check size={14} />}</button><span className="clip-duration">{clip.duration_label}</span><span className="clip-source-range"><Clock size={12} /> {clip.start_label} — {clip.end_label}</span></div>
      <div className="clip-card-copy"><div className="clip-card-meta"><span className={`tag ${clip.category === "Question" ? "tag-amber" : "tag-red"}`}>{clip.category}</span><span className="signal-score"><Sparkle size={12} /> {clip.score} signal</span></div><h3>{clip.title}</h3><p>{clip.transcript || clip.reason}</p><div className="clip-card-actions"><button className="button button-secondary compact-button" onClick={() => openEditor(clip.id)}><Crop size={14} /> Edit clip</button>{clip.decision === "accepted" ? <button className="text-button accepted-button" onClick={() => decideClip(clip, "suggested")}><CheckCircle size={14} /> Accepted</button> : clip.decision === "rejected" ? <button className="text-button" onClick={() => decideClip(clip, "suggested")}>Restore</button> : <><button className="text-button accept-button" onClick={() => decideClip(clip, "accepted")}><Check size={14} /> Accept</button><button className="text-button reject-button" onClick={() => decideClip(clip, "rejected")}>Reject</button></>}</div></div>
    </article>;
  }

  function renderStudio() {
    if (!project) return <EmptyProject onCreate={() => openScreen("create")} />;
    return (
      <StudioPage
        project={project}
        clips={clips}
        activeClipId={activeClipId || clips[0]?.id}
        onSelectClip={(id) => setActiveClipId(id)}
        editorDraft={editorDraft}
        onEditDraft={editDraft}
        onEditTrim={editTrim}
        editorSaveState={editorSaveState}
        editorUndo={editorUndo}
        editorRedo={editorRedo}
        onUndo={undoEdit}
        onRedo={redoEdit}
        onDecideClip={decideClip}
        selectedIds={selectedIds}
        onToggleSelected={toggleSelected}
        onSelectVisible={selectVisible}
        onExportSelected={launchExport}
        onAddSource={() => openScreen("create")}
        onAnalyseAgain={analyse}
        waveform={waveform}
      />
    );
  }

  function renderLive() {
    const active = liveSession && ["running", "connecting", "downloading", "stopping", "finalizing", "buffer_full"].includes(liveSession.state);
    const running = Boolean(active);
    const sourceMode = running ? liveSession?.source_type : liveMode;
    const youtubeRecent = sourceMode === "youtube";
    const youtubeLiveEdge = sourceMode === "youtube_live_edge";
    const youtube = youtubeRecent || youtubeLiveEdge;
    const events = liveSession?.events || [];
    const stateLabel = running ? (["stopping","finalizing"].includes(liveSession.state) ? "FINALIZING" : liveSession.state === "downloading" ? youtubeLiveEdge ? "RECORDING LIVE" : youtubeRecent ? "CAPTURING WINDOW" : "LIVE" : liveSession.state === "buffer_full" ? "STORAGE LIMIT" : "LIVE") : liveSession?.state === "completed" ? "COMPLETE" : liveSession?.state === "failed" ? "NEEDS ATTENTION" : "IDLE";
    const windowLabel = liveWindowSeconds < 3600 ? `${liveWindowSeconds / 60}m` : `${liveWindowSeconds / 3600}h`;
    const durationLabel = liveDurationSeconds === 0 ? "Until stopped" : liveDurationSeconds < 3600 ? `${liveDurationSeconds / 60}m` : `${liveDurationSeconds / 3600}h`;
    const selectedWindow = liveSession?.window_seconds ? (liveSession.window_seconds < 3600 ? `${liveSession.window_seconds / 60}m` : `${liveSession.window_seconds / 3600}h`) : (youtubeRecent ? windowLabel : durationLabel);
    const youtubeReady = Boolean(diagnostics?.youtube_live?.available);
    const youtubeLiveEdgeReady = Boolean(diagnostics?.youtube_live_edge?.available);
    const stateHint = liveSession?.status_message || (youtubeRecent ? "The selected interval is fetched from YouTube DVR, finalized, then auto-clipped locally." : youtubeLiveEdge ? "Recording from the current live edge; stop when you have enough footage to auto-clip." : "The local capture process is receiving short segments.");
    const canStart = Boolean(liveUrl.trim());
    return <div className="page live-page"><Heading eyebrow="LIVE MONITOR · SOURCE CONTROL" title="Stay with the stream." description="Paste a YouTube livestream link to record from now or capture recent hours, then auto-clip." actions={<span className={`engine-pill ${running ? "online" : "offline"}`}><i />{stateLabel}</span>} />
      <div className="live-layout"><section className="live-main panel"><div className="live-connection"><div className="live-connection-top"><div className="live-indicator"><span className={running ? "pulse" : ""} /><Radio size={21} /></div><div><span className="section-kicker">{youtubeRecent ? "YOUTUBE DVR WINDOW" : youtubeLiveEdge ? "YOUTUBE LIVE EDGE" : "DIRECT LIVE INPUT"}</span><h2>{running ? liveSession.name : "Capture a live broadcast"}</h2><p>{running ? stateHint : youtubeRecent ? "Capture a selected recent interval from an active livestream." : youtubeLiveEdge ? "Record from the current live moment forward and auto-clip highlights." : "Paste an authorised RTMP or RTMPS ingest URL."}</p></div><span className={`capture-state ${running ? "active" : ""}`}>{stateLabel}</span></div>
        {!running && <div className="live-form">
          <div className="live-mode-switch" role="group" aria-label="Live source type">{[{id:"youtube_live_edge",label:"YouTube (From now)",icon:<Radio size={15} />},{id:"youtube",label:"YouTube (Last X hours)",icon:<Play size={15} />},{id:"rtmp",label:"RTMP / OBS Ingest",icon:<Radio size={15} /> }].map((item) => <button key={item.id} type="button" className={liveMode===item.id?"active":""} onClick={() => setLiveMode(item.id)}>{item.icon}{item.label}</button>)}</div>
          <label>Session name<input value={liveName} onChange={(e) => setLiveName(e.target.value)} /></label>
          <label>{liveMode === "rtmp" ? "RTMP / RTMPS ingest URL" : "YouTube livestream URL"}<input type={liveMode === "rtmp" ? "password" : "url"} autoComplete="off" placeholder={liveMode === "rtmp" ? "rtmps://your-approved-input/stream-key" : "https://www.youtube.com/watch?v=…"} value={liveUrl} onChange={(e) => setLiveUrl(e.target.value)} /></label>
          {liveMode === "youtube_live_edge" && <>
            <div className="window-picker"><div><strong>Recording duration</strong><small>Choose how long to record, or stop anytime to auto-clip.</small></div><div className="window-options">{[{seconds:0,label:"Until I stop"},{seconds:1800,label:"30m"},{seconds:3600,label:"1h"},{seconds:7200,label:"2h"},{seconds:18000,label:"5h"}].map((option) => <button type="button" key={option.seconds} className={liveDurationSeconds===option.seconds?"active":""} aria-pressed={liveDurationSeconds===option.seconds} onClick={() => setLiveDurationSeconds(option.seconds)}>{option.label}</button>)}</div></div>
            <div className="helper-status ready"><CheckCircle size={15} /><span>High-speed token-free live HLS capture ready. High-definition MP4 will be saved and auto-clipped.</span></div>
          </>}
          {liveMode === "youtube" && <>
            <div className="window-picker"><div><strong>Capture the last</strong><small>Only the chosen DVR interval is downloaded before auto-clipping.</small></div><div className="window-options">{[{seconds:900,label:"15m"},{seconds:1800,label:"30m"},{seconds:3600,label:"1h"},{seconds:7200,label:"2h"},{seconds:14400,label:"4h"},{seconds:21600,label:"6h"}].map((option) => <button type="button" key={option.seconds} className={liveWindowSeconds===option.seconds?"active":""} aria-pressed={liveWindowSeconds===option.seconds} onClick={() => setLiveWindowSeconds(option.seconds)}>{option.label}</button>)}</div></div>
            <div className={`helper-status ${youtubeReady?"ready":"missing"}`}><Info size={15} /><span>{youtubeReady ? "DVR lookback helper active. If DVR rewind is unavailable on this stream, it records from live edge." : "ytarchive helper missing; capture will use live edge."}</span></div>
          </>}
          {liveMode === "rtmp" && <label className="check-row detection-check"><input type="checkbox" checked={liveDetection} onChange={(e) => setLiveDetection(e.target.checked)} /><span>Enable local English speech moment detection</span></label>}
          <button className="button button-primary button-large" disabled={!canStart} onClick={startLive}><Radio size={16} /> {liveMode === "youtube" ? `Capture last ${windowLabel} & Auto-Clip` : liveMode === "youtube_live_edge" ? (liveDurationSeconds > 0 ? `Record ${durationLabel} & Auto-Clip` : "Start Recording & Auto-Clip") : "Start live capture"}</button>
        </div>}
        {running && <div className="live-running"><div className="live-preview-screen"><div className="signal-orbit"><span /><span /><span /></div><strong>{youtubeRecent ? `Fetching the last ${selectedWindow} from YouTube DVR` : youtubeLiveEdge ? `Recording YouTube live stream (${durationLabel})` : "Monitoring the incoming stream"}</strong><p>{youtubeRecent ? "When the selected range is finalized, Cosmic Cutz creates a project and automatically runs AI clipping." : youtubeLiveEdge ? "Recording live footage. Click Stop and finalize at any time to immediately auto-clip moments." : "The rolling buffer keeps only recent segments. Save moments as editable projects while they are available."}</p></div><div className="live-stats"><div><span>{youtubeRecent ? "Requested window" : youtubeLiveEdge ? "Target duration" : "Segments held"}</span><strong>{youtubeRecent ? selectedWindow : youtubeLiveEdge ? durationLabel : liveSession.segments}</strong></div><div><span>{youtube ? "Downloaded to date" : "Temporary buffer"}</span><strong>{bytes(liveSession.buffer_bytes)}</strong></div><div><span>{youtube ? "Capture storage" : "Oldest segment"}</span><strong>{youtube ? `${Math.round(liveSession.buffer_percent || 0)}% of cap` : liveSession.buffer_age_seconds ? `${Math.floor(liveSession.buffer_age_seconds/60)}m old` : "Waiting"}</strong></div></div>{liveSession.error && <div className="inline-alert error-alert"><WarningCircle size={16} /><span>{liveSession.error}</span></div>}<button className="button button-danger-outline" disabled={["stopping","finalizing"].includes(liveSession.state)} onClick={stopLive}><Pause size={15} /> {["stopping","finalizing"].includes(liveSession.state) ? "Finalizing capture & auto-clipping…" : youtube ? "Stop & Auto-Clip Now" : "Stop capture"}</button></div>}
        {!running && liveSession?.state === "completed" && liveSession.project_id && <div className="capture-complete"><div><CheckCircle size={18} /><span><strong>Capture finalized & clipped!</strong><small>{liveSession.status_message}</small></span></div><button className="button button-primary" onClick={async () => { try { await loadProject(liveSession.project_id); await refreshProjects(); navigateScreen("review", { projectId: liveSession.project_id }); } catch (e) { setError(e.message); } }}>Review Moments & Edit <ArrowRight size={14} /></button></div>}
        {!running && liveSession?.state === "failed" && liveSession.error && <div className="inline-alert error-alert"><WarningCircle size={16} /><span>{liveSession.error}</span></div>}
      </div>
      {error && <div className="inline-alert error-alert"><WarningCircle size={16} /><span>{error}</span></div>}
      {!youtube && <><div className="live-events-heading"><div><span className="section-kicker">MOMENTS TO REVIEW</span><h2>Live discoveries</h2></div><span className="soft-badge">{events.length} {events.length === 1 ? "moment" : "moments"}</span></div>
      {events.length ? <div className="live-event-list">{events.map((event) => <div className="live-event-card" key={event.id}><Picture src={event.thumbnail_url} alt="Frame from live moment" className="live-event-image" /><div className="live-event-content"><span className="tag tag-amber">{event.category} · {tc(event.start)}</span><h3>{event.title}</h3><p>“{event.text}”</p><small>{event.reason}</small></div><div className="live-event-actions"><button className="button button-primary" onClick={() => saveLiveEvent(event)} disabled={Boolean(event.saved_project_id)}>{event.saved_project_id ? <><Check size={14} /> Saved</> : <>Save to Projects <ArrowRight size={14} /></>}</button><button className="text-button" onClick={async () => { try { await api.dismissLiveEvent(liveSession.id,event.id); setLiveSession(await api.live()); } catch (e) { setError(e.message); } }}>Dismiss</button></div></div>)}</div> : <div className="live-empty"><div className="live-empty-icon"><Waveform size={24} /></div><div><strong>{running ? "The buffer is filling" : "No live moments yet"}</strong><p>{running ? liveSession.detector_state === "downloading" ? `Preparing local speech model · ${liveSession.detector_progress || 0}%` : liveSession.detector_state === "ready" ? "Moment checks begin after two complete segments are available." : "Local moment detection is unavailable. The capture remains usable." : "Start an authorised RTMP input to see real buffer status and discoveries here."}</p></div></div>}</>}
      </section><aside className="live-side"><section className="buffer-card panel"><div className="rail-heading"><div><span className="section-kicker">{youtubeRecent ? "CAPTURE WINDOW" : youtubeLiveEdge ? "LIVE EDGE CAPTURE" : "ROLLING BUFFER"}</span><h2>{youtubeRecent ? "Bounded by your choice" : youtubeLiveEdge ? "From now onward" : "Temporary by design"}</h2></div><HardDrives size={18} /></div><div className="buffer-meter"><span style={{width:`${liveSession?.buffer_percent || 0}%`}} /></div><div className="buffer-meter-label"><span>{bytes(liveSession?.buffer_bytes)}</span><strong>{settings.buffer_limit_gb || 2} GB cap</strong></div><p>{youtubeRecent ? `Selected range: ${selectedWindow}. The capture is finalized into a project before local analysis.` : youtubeLiveEdge ? "This capture begins at the current live point. Stop it to finalize a project for local analysis." : "Only recent segments remain. Saving an event creates a project copy first."}</p><div className="buffer-safety"><CheckCircle size={15} /> Original sources and final exports stay preserved.</div></section>
        <section className="live-signal-card panel"><span className="signal-icon"><Sparkle size={18} /></span><span className="section-kicker">LOCAL ANALYSIS</span><h3>Speech first.<br />Activity as context.</h3><p>Suggestions use transcript structure and audio energy. They are not virality predictions.</p><span className="signal-status"><i />{liveSession?.detector_state === "ready" ? "English model ready" : liveSession?.detector_state === "downloading" ? "Downloading speech model" : "Speech model loads on first use"}</span></section></aside></div>
    </div>;
  }

  function renderProjects() {
    return <div className="page projects-page"><Heading eyebrow="YOUR LOCAL LIBRARY" title="Projects" description="Projects come from sources you added. Removing one never removes your original video or completed exports." actions={<button className="button button-primary" onClick={() => openScreen("create")}><Plus size={15} /> New project</button>} />
      {projects.length ? <div className="project-grid">{projects.map((item) => <article className="project-card panel" key={item.id}><button className="project-image-button" onClick={() => openProject(item)}><Picture src={item.thumbnail_url} alt={`Frame from ${item.title}`} className="project-image" /><span className="project-duration">{tc(item.duration)}</span><span className="image-open"><Play size={15} weight="fill" /></span></button><div className="project-card-body"><div className="project-card-heading"><div><span className="tag tag-red">{item.source_kind === "live" ? "LIVE MOMENT" : item.source_kind === "youtube-live" ? "YOUTUBE LIVE" : item.source_kind === "url" ? "VOD SOURCE" : "LOCAL FILE"}</span><h3>{item.title}</h3></div><ButtonIcon title="Remove project" onClick={() => removeProject(item)}><Trash size={15} /></ButtonIcon></div><div className="project-meta"><span>{item.source_resolution}</span><span>{item.clip_count} moments</span><span>{item.export_count} exports</span></div><div className="project-card-footer"><span className="project-state state-ready"><i />{item.clip_count ? "Ready to review" : "Ready to analyse"}</span><button className="text-button" onClick={() => openProject(item)}>{item.clip_count ? "Open library" : "Continue"} <ArrowRight size={13} /></button></div></div></article>)}</div> : <div className="projects-empty panel"><div className="empty-orbit"><PlanetMark /></div><span className="section-kicker">YOUR FOOTAGE, YOUR PROJECTS</span><h2>Your library begins with a source.</h2><p>Imported videos and saved live moments appear here with their real frame previews.</p><button className="button button-primary" onClick={() => openScreen("create")}><UploadSimple size={15} /> Add your first video</button></div>}
    </div>;
  }

  function renderAssets() {
    const totalClips = projects.reduce((sum, item) => sum + (item.clip_count || 0), 0);
    const totalExports = projects.reduce((sum, item) => sum + (item.export_count || 0), 0);
    return (
      <div className="page assets-page">
        <Heading
          eyebrow="MEDIA & PROJECT ASSETS"
          title="Assets & Storage"
          description="Inspect imported source media, extracted moments, and your active export destination."
          actions={
            <>
              <button
                className="button button-secondary"
                onClick={() => api.openOutput(settings.output_dir).catch((e) => setError(e.message))}
              >
                <FolderOpen size={15} /> Open Export Folder
              </button>
              <button className="button button-primary" onClick={() => openScreen("create")}>
                <Plus size={15} /> Import Media
              </button>
            </>
          }
        />

        <div className="home-stats" style={{ marginBottom: "16px" }}>
          <div className="home-stat panel">
            <span className="home-stat-icon"><FilmStrip size={16} weight="duotone" /></span>
            <span>
              <strong>{projects.length}</strong>
              <small>Imported source files</small>
            </span>
          </div>
          <div className="home-stat panel">
            <span className="home-stat-icon"><Scissors size={16} weight="duotone" /></span>
            <span>
              <strong>{totalClips}</strong>
              <small>Detected clip moments</small>
            </span>
          </div>
          <div className="home-stat panel">
            <span className="home-stat-icon"><Export size={16} weight="duotone" /></span>
            <span>
              <strong>{totalExports}</strong>
              <small>Completed exports</small>
            </span>
          </div>
        </div>

        <div className="finalise-row panel" style={{ marginBottom: "16px", marginTop: 0 }}>
          <div className="finalise-symbol"><HardDrives size={17} /></div>
          <div>
            <strong>Export Destination</strong>
            <span>{settings.output_dir || "Default local exports folder"}</span>
          </div>
          <button
            className="button button-secondary"
            onClick={() => {
              window.location.hash = "general";
              openScreen("settings");
            }}
          >
            Change Folder
          </button>
        </div>

        {projects.length ? (
          <div className="project-grid">
            {projects.map((item) => (
              <article className="project-card panel" key={item.id}>
                <button className="project-image-button" onClick={() => openProject(item)}>
                  <Picture src={item.thumbnail_url} alt={`Frame from ${item.title}`} className="project-image" />
                  <span className="project-duration">{tc(item.duration)}</span>
                  <span className="image-open"><Play size={15} weight="fill" /></span>
                </button>
                <div className="project-card-body">
                  <div className="project-card-heading">
                    <div>
                      <span className="tag tag-red">{item.source_kind === "live" ? "LIVE CAPTURE" : item.source_kind === "youtube-live" ? "YOUTUBE LIVE" : item.source_kind === "url" ? "VOD ASSET" : "SOURCE VIDEO"}</span>
                      <h3>{item.title}</h3>
                    </div>
                  </div>
                  <div className="project-meta">
                    <span>{item.source_resolution || "Unknown res"}</span>
                    <span>{item.clip_count} clips</span>
                    <span>{item.export_count} exports</span>
                  </div>
                  <div className="project-card-footer">
                    <span className="project-state state-ready"><i />{item.source_name || "Local source copy"}</span>
                    <button className="text-button" onClick={() => openProject(item)}>
                      Open Studio <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="projects-empty panel">
            <div className="empty-orbit"><PlanetMark /></div>
            <span className="section-kicker">NO ASSETS YET</span>
            <h2>Import your first video source.</h2>
            <p>Source copies, extracted moments, and export outputs appear here once a project is created.</p>
            <button className="button button-primary" onClick={() => openScreen("create")}>
              <UploadSimple size={15} /> Add your first video
            </button>
          </div>
        )}
      </div>
    );
  }

  function renderExport() {
    if (!project) return <EmptyProject onCreate={() => openScreen("create")} />;
    const runningExport = job?.kind === "export" && !terminal.has(job.state);
    const failed = exportRows.some((row) => row.status === "failed");
    const exportResolutionOptions = [
      { value: "720p", label: "720p · HD", icon: Monitor },
      { value: "1080p", label: "1080p · Full HD", icon: Monitor },
      { value: "1440p", label: "1440p · 2K QHD", icon: Monitor },
      { value: "2160p", label: "2160p · 4K UHD", icon: Monitor },
    ];
    const exportAspectOptions = [
      { value: "Keep each clip", label: "Keep each clip", icon: Crop },
      { value: "9:16", label: "9:16 Vertical", icon: Crop },
      { value: "16:9", label: "16:9 Landscape", icon: Crop },
      { value: "1:1", label: "1:1 Square", icon: Crop },
    ];
    const exportCodecOptions = [
      { value: "H.264", label: "H.264 (MP4)", icon: FilmStrip },
      { value: "HEVC", label: "HEVC / H.265", icon: FilmStrip, disabled: !diagnostics?.ffmpeg?.hevc },
    ];
    const exportQualityOptions = [
      { value: "High Quality", label: "High Quality", icon: Sparkle },
      { value: "Balanced", label: "Balanced", icon: Sparkle },
      { value: "Smaller File", label: "Smaller File", icon: Sparkle },
    ];
    const exportAudioOptions = [
      { value: "192k", label: "192 kbps AAC", icon: SpeakerHigh },
      { value: "320k", label: "320 kbps AAC", icon: SpeakerHigh },
    ];
    const normalizedResolution = normalizeExportResolution(exportOptions.resolution);
    return <div className="page export-page"><Heading eyebrow="BATCH EXPORT · SEQUENTIAL" title="Your clips, ready for the next edit." description={`${project.title} · ${selectedIds.size} selected · original source remains unchanged`} actions={<button className="button button-secondary" onClick={() => openScreen("review")}><ArrowLeft size={15} /> Back to library</button>} />
      <div className="export-layout"><section className="export-queue panel"><div className="queue-heading"><div><span className="section-kicker">EXPORT QUEUE</span><h2>{exportRows.length ? `${exportRows.length} clips in this queue` : "Select clips to begin"}</h2></div><button className="button button-secondary" onClick={() => api.openOutput(exportOptions.output_dir || settings.output_dir).catch((e) => setError(e.message))}><FolderOpen size={14} /> Open output</button></div>
        {exportRows.length ? <div className="queue-list">{exportRows.map((row) => { const clip = clips.find((item) => item.id === row.clip_id); return <div className="queue-row" key={row.id}><Picture src={clip?.thumbnail_url} className="queue-image" alt="Export clip frame" /><div className="queue-info"><strong>{clip?.title || "Exported clip"}</strong><span>{clip ? `${tc(clip.edit?.start ?? clip.start)} — ${tc(clip.edit?.end ?? clip.end)}` : "Clip source interval"}</span>{row.status === "processing" && <div className="queue-progress"><span style={{width:`${row.progress*100}%`}} /></div>}{row.error && <small className="queue-error">{row.error}</small>}</div><span className={`queue-status status-${row.status}`}><i />{row.status}</span>{row.path && <span className="queue-file-name">{row.path.split(/[\\/]/).pop()}</span>}</div>; })}</div> : <div className="queue-empty"><div className="empty-icon"><Export size={21} /></div><h3>No exports yet</h3><p>Select clips in the review library to build a sequential export queue.</p><button className="button button-secondary" onClick={() => openScreen("review")}>Choose moments <ArrowRight size={14} /></button></div>}
        {job?.kind === "export" && <div className="queue-run-status"><div><span className="section-kicker">QUEUE STATUS</span><strong>{job.stage}</strong></div><span className="queue-total-progress">{Math.round((job.progress || 0)*100)}%</span><div className="progress-track"><span style={{width:`${Math.round((job.progress || 0)*100)}%`}} /></div><div className="queue-controls"><button className="button button-secondary" disabled={!runningExport} onClick={() => api.pauseExport(job.id).catch((e) => setError(e.message))}><Pause size={13} /> Pause after current clip</button><button className="button button-secondary" disabled={job.state!=="paused"} onClick={() => api.resumeExport(job.id).catch((e) => setError(e.message))}><Play size={13} /> Resume</button><button className="text-button" disabled={!runningExport} onClick={() => api.cancelExport(job.id).catch((e) => setError(e.message))}>Cancel queue</button>{failed && <button className="text-button retry-link" onClick={async () => { const retry = await api.retryExport(job.id); setJob(retry); setExportRows(await api.exports(project.id)); }}>Retry failed</button>}</div></div>}
        <div className="queue-clean-note"><CheckCircle size={15} /><span>Clean export by default: no burned-in captions, watermark, B-roll, music, or effects.</span></div>
      </section>
      <aside className="export-options panel"><div className="inspector-heading"><div><span className="section-kicker">GLOBAL SETTINGS</span><h2>Render choices</h2></div><SlidersHorizontal size={16} /></div>
        <label className="field-label">Export resolution</label>
        <CustomSelect
          value={normalizedResolution}
          onChange={(val) => setExportOptions((v) => ({ ...v, resolution: val }))}
          options={exportResolutionOptions}
          ariaLabel="Export resolution"
        />
        <div className="quality-compare"><div><span>Source</span><strong>{project.source_resolution}</strong></div><ArrowRight size={14} /><div><span>Output</span><strong>{normalizedResolution}</strong></div></div><p className="helper-text">Higher output sizes upscale without adding source detail.</p>
        <label className="field-label">Frame shape</label>
        <CustomSelect
          value={exportOptions.aspect || "Keep each clip"}
          onChange={(val) => setExportOptions((v) => ({ ...v, aspect: val }))}
          options={exportAspectOptions}
          ariaLabel="Frame shape"
        />
        <label className="field-label">Format</label>
        <CustomSelect
          value={exportOptions.codec || "H.264"}
          onChange={(val) => setExportOptions((v) => ({ ...v, codec: val }))}
          options={exportCodecOptions}
          ariaLabel="Format"
        />
        <label className="field-label">Quality preset</label>
        <CustomSelect
          value={exportOptions.quality || "High Quality"}
          onChange={(val) => setExportOptions((v) => ({ ...v, quality: val }))}
          options={exportQualityOptions}
          ariaLabel="Quality preset"
        />
        <label className="field-label">Audio quality</label>
        <CustomSelect
          value={exportOptions.audio_bitrate || "192k"}
          onChange={(val) => setExportOptions((v) => ({ ...v, audio_bitrate: val }))}
          options={exportAudioOptions}
          ariaLabel="Audio quality"
        />
        <label className="field-label">Output folder</label><div className="folder-path-field"><Folder size={14} /><input value={exportOptions.output_dir || settings.output_dir || ""} placeholder="Local export folder" onChange={(e) => setExportOptions((v) => ({...v,output_dir:e.target.value}))} /></div>
        <label className="toggle-line export-fps-toggle"><span><strong>Preserve source frame rate</strong><small>Recommended for clean footage</small></span><button className={`toggle ${(exportOptions.preserve_fps ?? settings.preserve_fps)?"on":""}`} onClick={() => setExportOptions((v) => ({...v,preserve_fps:!(v.preserve_fps ?? settings.preserve_fps)}))}><span /></button></label><button className="button button-primary button-large start-export-button" disabled={!selectedIds.size || runningExport} onClick={() => launchExport()}><DownloadSimple size={16} /> Start selected batch <ArrowRight size={15} /></button>
      </aside></div>
      <div className="finalise-row panel"><div className="finalise-symbol"><HardDrives size={17} /></div><div><strong>Clean temporary analysis media</strong><span>Keep the project source copy and completed exports available.</span></div><button className="button button-secondary" onClick={cleanProject}>Finalise & clean</button></div>{error && <div className="inline-alert error-alert"><WarningCircle size={15} />{error}</div>}
    </div>;
  }

  function renderSettings() {
    return (
      <div className="page settings-page-wrapper">
        <SettingsPage
          settings={settings}
          onUpdateSettings={setSettings}
          exportOptions={exportOptions}
          onUpdateExportOptions={setExportOptions}
          onSaveSettings={saveSettings}
          diagnostics={diagnostics}
          engineReady={engineReady}
          engineError={engineError}
          onRefreshDiagnostics={refreshDiagnostics}
          isBusy={Boolean(busy)}
        />
        {error && <div className="inline-alert error-alert"><WarningCircle size={15} />{error}</div>}
      </div>
    );
  }

  function Diagnostic({ name, value, good }) {
    return <div className="diagnostic-row"><div><strong>{name}</strong><span>{value}</span></div><span className={`diagnostic-badge ${good?"good":"neutral"}`}><i />{good?"READY":"CHECK"}</span></div>;
  }

  function EmptyProject({ onCreate }) {
    return <div className="page"><div className="projects-empty panel"><div className="empty-orbit"><PlanetMark /></div><span className="section-kicker">NO ACTIVE PROJECT</span><h2>Add a source to begin.</h2><p>Start with a local video or choose a saved project from your library.</p><button className="button button-primary" onClick={onCreate}>New Project <ArrowRight size={14} /></button></div></div>;
  }

  return (
    <div className="desktop-app" data-theme={theme}>
      <TitleBar
        engineReady={engineReady}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => openScreen("settings")}
        activeScreen={screen}
      />
      <div className="app-frame">
        <Sidebar
          screen={screen}
          onNavigate={openScreen}
          liveActive={Boolean(
            liveSession &&
              ["running", "connecting", "downloading", "stopping", "finalizing", "buffer_full"].includes(
                liveSession.state
              )
          )}
          engineReady={engineReady}
          storageFreeGb={
            diagnostics?.storage?.free_bytes != null
              ? Math.round((diagnostics.storage.free_bytes / 1024 ** 3) * 10) / 10
              : null
          }
        />
        <div className="workspace">
          {screen !== "home" && (
            <header className="topbar">
              <div className="topbar-breadcrumb">
                <span>COSMIC CUTZ</span>
                <span className="breadcrumb-slash">/</span>
                <strong>{title}</strong>
              </div>
              <div className="topbar-tools">
                <span className={`engine-pill compact ${engineReady ? "online" : "offline"}`}>
                  <i />
                  {engineReady ? "Local engine" : "Disconnected"}
                </span>
                <span className="topbar-divider" />
                <span className="topbar-device">
                  <HardDrives size={14} />
                  {diagnostics ? `${bytes(diagnostics.storage.free_bytes)} free` : "Storage checking"}
                </span>
                <button
                  className="top-icon"
                  title="Refresh local engine status"
                  onClick={refreshDiagnostics}
                >
                  <ArrowClockwise size={15} />
                </button>
                <span className="user-avatar">CC</span>
              </div>
            </header>
          )}
          <main className="workspace-scroll" key={screen}>
            {render()}
          </main>
        </div>
      </div>
      {toast && (
        <div className="toast">
          <CheckCircle size={16} />
          {toast}
          <button onClick={() => setToast("")} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      )}
      {confirm && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirm(null);
          }}
        >
          <div
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <span className="modal-icon">
              <WarningCircle size={21} />
            </span>
            <h2 id="confirm-title">{confirm.title}</h2>
            <p>{confirm.body}</p>
            <div className="modal-actions">
              <button
                className="button button-secondary"
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
              <button className="button button-primary" onClick={confirm.action}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Loading({ label = "Working" }) { return <span className="loading-inline"><CircleNotch size={14} className="spin"/>{label}</span>; }
function ShieldIcon() { return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M12 3.2 19 6v5.7c0 4.2-2.8 7.6-7 9.1-4.2-1.5-7-4.9-7-9.1V6l7-2.8Z" stroke="currentColor" strokeWidth="1.7"/><path d="m8.5 12.2 2.2 2.1 4.7-4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
