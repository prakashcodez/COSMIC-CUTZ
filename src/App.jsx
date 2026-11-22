import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise, ArrowCounterClockwise, ArrowLeft, ArrowRight, Bell, Check, CheckCircle,
  CaretDown, CircleNotch, Clock, Cpu, Crop, DownloadSimple, Export, FilmStrip, Folder,
  FolderOpen, Gear, HardDrives, House, Info, Link, List, MagnifyingGlass, Pause, Play,
  Plus, Radio, Scissors, SlidersHorizontal, Sparkle, SpeakerHigh, SquaresFour, Trash,
  UploadSimple, VideoCamera, WarningCircle, Waveform, X,
} from "@phosphor-icons/react";
import { api } from "./api.js";
import creatorStudio from "./assets/creator-studio.png";
import cosmicCutzLogo from "./assets/cosmic-cutz-mascot-red.png";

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
  const [screen, setScreen] = useState("home");
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState("");
  const [diagnostics, setDiagnostics] = useState(null);
  const [settings, setSettings] = useState({ output_dir: "", buffer_limit_gb: 2, max_upload_gb: 20, prefer_nvidia: true, auto_cleanup: false, preserve_fps: true, ytarchive_path: "" });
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
  const [exportOptions, setExportOptions] = useState({ resolution: "1080p", codec: "H.264", quality: "High Quality", aspect: "Keep each clip", preserve_fps: true, output_dir: "" });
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

  useEffect(() => {
    let alive = true;
    Promise.allSettled([api.settings(), api.projects(), api.live()]).then(([settingResult, projectResult, liveResult]) => {
      if (!alive) return;
      if (settingResult.status === "fulfilled") {
        setSettings((current) => ({ ...current, ...settingResult.value }));
        setExportOptions((current) => ({ ...current, output_dir: settingResult.value.output_dir || "", preserve_fps: settingResult.value.preserve_fps ?? true }));
      }
      if (projectResult.status === "fulfilled") setProjects(projectResult.value);
      if (liveResult.status === "fulfilled") setLiveSession(liveResult.value);
    });
    refreshDiagnostics();
    return () => { alive = false; };
  }, [refreshDiagnostics]);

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
            setScreen("review");
            notify(`Found ${result.clips.length} moments in your source.`);
          } else if (next.state === "completed" && next.kind === "download" && next.payload?.project_id) {
            await loadProject(next.payload.project_id);
            await refreshProjects();
            setScreen("create");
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
  }, [job?.id, job?.state, loadProject, refreshProjects, notify]);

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
            setScreen("review");
            notify(`YouTube window analyzed · ${result.clips.length} moments ready to review.`);
          } else if (linkedJob.state === "failed") {
            setError(linkedJob.error || "Local analysis of the captured YouTube window failed.");
          } else {
            handledJob.current = "";
            setJob(linkedJob);
            setScreen("analysis");
          }
        }
      } catch (e) { if (alive) setError(e.message); }
    };
    refresh();
    const timer = window.setInterval(refresh, 1600);
    return () => { alive = false; window.clearInterval(timer); };
  }, [screen, loadProject, notify]);

  const activeClip = clips.find((clip) => clip.id === activeClipId) || null;
  useEffect(() => {
    if (!project || !activeClipId) { setEditorDraft(null); return; }
    const clip = clips.find((item) => item.id === activeClipId);
    if (!clip) return;
    const initialDraft = { start: clip.edit?.start ?? clip.start, end: clip.edit?.end ?? clip.end,
      aspect: clip.edit?.aspect || aspect, custom_w: clip.edit?.custom_w || 1080, custom_h: clip.edit?.custom_h || 1920,
      fit: clip.edit?.fit || "Fill", zoom: clip.edit?.zoom || 100, x: clip.edit?.x ?? 50, y: clip.edit?.y ?? 50,
      audio: clip.edit?.audio !== false, cuts: clip.edit?.cuts || [] };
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
    setError(""); setScreen(id);
    if (id === "projects") await refreshProjects().catch((e) => setError(e.message));
    if (id === "export" && project) await api.exports(project.id).then(setExportRows).catch((e) => setError(e.message));
    if (id === "settings") {
      try {
        const [prefs] = await Promise.all([api.settings(), refreshDiagnostics()]);
        setSettings((current) => ({ ...current, ...prefs }));
        setExportOptions((current) => ({
          ...current,
          output_dir: prefs.output_dir || current.output_dir,
          preserve_fps: prefs.preserve_fps ?? true,
        }));
      }
      catch (e) { setError(e.message); }
    }
  };

  const importFile = async (file) => {
    if (!file) return;
    setBusy("Importing and inspecting source"); setError(""); setProject(null); setClips([]);
    try {
      const result = await api.importFile(file, file.name.replace(/\.[^.]+$/, ""));
      await loadProject(result.project.id); await refreshProjects(); setScreen("create");
      notify("Source copied into your local project. The original file was left untouched.");
    } catch (e) { setError(e.message); }
    finally { setBusy(""); if (fileRef.current) fileRef.current.value = ""; }
  };

  const importUrl = async () => {
    setError("");
    try { const result = await api.importUrl(sourceUrl, urlAuthorized); handledJob.current = ""; setJob(result.job); setScreen("analysis"); }
    catch (e) { setError(e.message); }
  };

  const analyse = async () => {
    if (!project) return;
    setError(""); setBusy("Starting local analysis");
    const [min_seconds, max_seconds] = clipLength === "15–30 sec" ? [15, 30] : clipLength === "30–60 sec" ? [30, 60] : clipLength === "60–90 sec" ? [60, 90] : [15, 60];
    try {
      const result = await api.analyse(project.id, { min_seconds, max_seconds, max_clips: Number(maxClips), pause_mode: pauseMode, aspect });
      handledJob.current = ""; setJob(result.job); setScreen("analysis");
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

  const openEditor = (id) => { setActiveClipId(id); setScreen("editor"); };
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
      const result = await api.startExport({ project_id: project.id, clip_ids: ids, ...exportOptions, output_dir: exportOptions.output_dir || settings.output_dir });
      handledJob.current = ""; setJob(result); setScreen("export"); setExportRows(await api.exports(project.id));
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
    try { const result = await api.saveLiveEvent(liveSession.id, event.id); await loadProject(result.project.id); await refreshProjects(); setActiveClipId(result.clip_id); setScreen("review"); notify("Live moment saved as an editable project."); }
    catch (e) { setError(e.message); }
  };

  const saveSettings = async () => {
    setBusy("Saving preferences");
    try { const result = await api.saveSettings(settings); setSettings((current) => ({ ...current, ...result })); setExportOptions((current) => ({ ...current, output_dir: result.output_dir || current.output_dir, preserve_fps: result.preserve_fps ?? true })); await refreshDiagnostics(); notify("Device settings saved."); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const removeProject = (item) => setConfirm({
    title: "Remove this project?", body: "The local project copy and suggestions will be removed. The original video and completed exports are preserved.",
    action: async () => { try { await api.deleteProject(item.id); if (project?.id === item.id) { setProject(null); setClips([]); setScreen("create"); } await refreshProjects(); setConfirm(null); notify("Project removed. Original source and exports were preserved."); } catch (e) { setError(e.message); setConfirm(null); } },
  });
  const cleanProject = () => setConfirm({
    title: "Clean temporary analysis media?", body: "This removes temporary speech audio and working files. The imported source copy, clip edits, and final exports stay available.",
    action: async () => { try { await api.cleanup(project.id); notify("Temporary analysis media cleaned safely."); } catch (e) { setError(e.message); } setConfirm(null); },
  });

  const openProject = async (item) => {
    try { const result = await loadProject(item.id); setScreen(result.clips.length ? "review" : "create"); }
    catch (e) { setError(e.message); }
  };

  const title = ({ home: "Home", create: "New Project", analysis: "Analysis", review: "Clip library", editor: "Clip editor", live: "Live Monitor", projects: "Projects", export: "Export", settings: "Settings" })[screen] || "Home";
  const mediaToolsReady = Boolean(engineReady && diagnostics?.ffmpeg?.available && diagnostics?.ffprobe?.available);
  const render = () => ({ home: renderHome, create: renderCreate, analysis: renderAnalysis, review: renderReview, editor: renderEditor, live: renderLive, projects: renderProjects, export: renderExport, settings: renderSettings }[screen] || renderHome)();

  function renderHome() {
    const moments = projects.reduce((count, item) => count + (item.clip_count || 0), 0);
    const exports = projects.reduce((count, item) => count + (item.export_count || 0), 0);
    return <div className="page home-page">
      <section className="home-hero panel">
        <div className="home-hero-copy">
          <span className="section-kicker">COSMIC CUTZ · LOCAL STUDIO</span>
          <h1>Find the moments<br /><em>worth sharing.</em></h1>
          <p>Bring in a video, shape the best moments, and export clips ready for your next edit.</p>
          <div className="home-health-row">
            <span className={engineReady ? "ready" : "warning"}><i />{engineReady ? "Local engine ready" : "Local engine offline"}</span>
            <span><i className={diagnostics?.speech?.model_ready ? "ready-dot" : ""} />{diagnostics?.speech?.model_ready ? "Speech model ready" : "Speech model downloads on first analysis"}</span>
            {diagnostics?.storage?.free_bytes != null && <span><i />{bytes(diagnostics.storage.free_bytes)} free</span>}
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true"><div className="home-planet-ring" /><img src={cosmicCutzLogo} alt="" /></div>
      </section>

      <section className="home-action-grid" aria-label="Start a workflow">
        <button className="home-action-card home-action-primary" onClick={() => openScreen("create")}>
          <span className="home-action-icon"><Plus size={22} /></span><span className="home-action-copy"><strong>New Project</strong><small>Import a video or supported public VOD</small></span><ArrowRight size={18} />
        </button>
        <button className="home-action-card" onClick={() => openScreen("live")}>
          <span className="home-action-icon"><Radio size={21} /></span><span className="home-action-copy"><strong>Live Capture</strong><small>Monitor an authorized RTMP or RTMPS stream</small></span><ArrowRight size={18} />
        </button>
      </section>

      <section className="home-recent panel">
        <div className="home-section-heading"><div><span className="section-kicker">YOUR WORKSPACE</span><h2>Recent projects</h2><p>Continue with footage already in your local library.</p></div><button className="text-button" onClick={() => openScreen("projects")}>View all projects <ArrowRight size={14} /></button></div>
        {projects.length ? <div className="home-project-grid">{projects.slice(0, 4).map((item) => <button className="home-project-card" key={item.id} onClick={() => openProject(item)}>
          <span className="home-project-image"><Picture src={item.thumbnail_url} alt={`Frame from ${item.title}`} /><span>{tc(item.duration)}</span></span>
          <span className="home-project-copy"><strong>{item.title}</strong><small>{item.source_resolution} · {item.clip_count} {item.clip_count === 1 ? "moment" : "moments"}</small></span>
        </button>)}</div> : <div className="home-empty panel"><span className="home-empty-icon"><FolderOpen size={22} /></span><div><strong>Your library is ready for its first source.</strong><small>Projects and real video frames will appear here after import.</small></div><button className="button button-secondary" onClick={() => openScreen("create")}>Add a video <ArrowRight size={14} /></button></div>}
      </section>

      <section className="home-stats" aria-label="Workspace summary">
        <div className="home-stat panel"><span className="home-stat-icon"><Folder size={16} /></span><span><strong>{projects.length}</strong><small>Projects</small></span></div>
        <div className="home-stat panel"><span className="home-stat-icon"><FilmStrip size={16} /></span><span><strong>{moments}</strong><small>Clip moments</small></span></div>
        <div className="home-stat panel"><span className="home-stat-icon"><Export size={16} /></span><span><strong>{exports}</strong><small>Completed exports</small></span></div>
      </section>
    </div>;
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

  function renderReview() {
    if (!project) return <EmptyProject onCreate={() => openScreen("create")} />;
    const countFor = (filter) => filter === "All moments" ? clips.length : clips.filter((clip) => filter === "Accepted" ? clip.decision === "accepted" : filter === "Rejected" ? clip.decision === "rejected" : clip.decision === "suggested").length;
    return <div className="page review-page"><Heading eyebrow="03 / REVIEW MOMENTS" title="The interesting parts, in order." description={`${project.title} · ${project.source_resolution} source · ${tc(project.duration)} long`} actions={<><button className="button button-secondary" onClick={() => openScreen("create")}><Plus size={15} /> Add source</button><button className="button button-primary" onClick={analyse}><ArrowClockwise size={15} /> Analyse again</button></>} />
      <div className="review-summary-row"><div className="review-summary"><span className="summary-glyph red"><FilmStrip size={18} /></span><div><strong>{clips.length}</strong><span>continuous moments</span></div></div><div className="review-summary"><span className="summary-glyph amber"><CheckCircle size={18} /></span><div><strong>{selectedIds.size}</strong><span>selected to export</span></div></div><div className="review-method"><Info size={15} /><span>Transcript, audio energy, and sampled scene changes. Signal scores guide review; they do not predict virality.</span></div></div>
      <div className="review-toolbar panel"><div className="review-tabs">{["All moments", "Suggestions", "Accepted", "Rejected"].map((filter) => <button key={filter} className={reviewFilter === filter ? "active" : ""} onClick={() => setReviewFilter(filter)}>{filter}<span>{countFor(filter)}</span></button>)}</div><div className="review-tools"><div className="search-field"><MagnifyingGlass size={15} /><input placeholder="Search title or transcript" value={search} onChange={(e) => setSearch(e.target.value)} /></div><select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option>All categories</option>{[...new Set(clips.map((clip) => clip.category))].sort().map((item) => <option key={item}>{item}</option>)}</select><select value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option>Source time</option><option>Signal score</option><option>Duration</option></select><div className="view-switch"><button className={!listView ? "active" : ""} onClick={() => setListView(false)} title="Grid view"><SquaresFour size={16} /></button><button className={listView ? "active" : ""} onClick={() => setListView(true)} title="List view"><List size={16} /></button></div></div></div>
      {filteredClips.length ? <div className={`clip-grid ${listView ? "list-view" : ""}`}>{filteredClips.map((clip) => <ClipCard key={clip.id} clip={clip} />)}</div> : <div className="empty-state panel"><FilmStrip size={25} /><h3>{clips.length ? "No moments match those filters" : "No speech moments were found"}</h3><p>{clips.length ? "Try a different search or category." : "Try another source or analysis length. Cosmic Cutz did not invent sample clips."}</p>{clips.length ? <button className="text-button" onClick={() => { setSearch(""); setCategoryFilter("All categories"); setReviewFilter("All moments"); }}>Clear filters</button> : <button className="button button-primary" onClick={() => openScreen("create")}>Back to Create</button>}</div>}
      <div className="selection-bar panel"><button className="text-button" onClick={selectVisible}><Check size={15} />{filteredClips.length && filteredClips.every((clip) => selectedIds.has(clip.id)) ? "Clear visible selection" : "Select visible"}</button><span>{selectedIds.size} selected · {clips.filter((clip) => clip.decision === "accepted").length} accepted</span><div><button className="button button-secondary" onClick={() => openScreen("projects")}><Folder size={14} /> Projects</button><button className="button button-primary" disabled={!selectedIds.size} onClick={() => launchExport()}><DownloadSimple size={14} /> Export selected <ArrowRight size={14} /></button></div></div>
    </div>;
  }

  function renderEditor() {
    if (!project || !activeClip || !editorDraft) return <EmptyProject onCreate={() => openScreen("create")} />;
    const ratio = editorDraft.aspect === "16:9" ? "16 / 9" : editorDraft.aspect === "1:1" ? "1 / 1" : editorDraft.aspect === "Custom" ? `${editorDraft.custom_w} / ${editorDraft.custom_h}` : editorDraft.aspect === "Source" ? `${project.width} / ${project.height}` : "9 / 16";
    const parts = ratio.split("/").map(Number), canvasWidth = Math.min(860, Math.min(window.innerHeight * .56, 620) * parts[0] / Math.max(.1, parts[1]));
    const cuts = editorDraft.cuts || [];
    const removed = cuts.reduce((sum, cut) => sum + cut.end - cut.start, 0);
    const duration = Math.max(.1, editorDraft.end - editorDraft.start - removed);
    return <div className="page editor-page"><Heading eyebrow="CLIP EDITOR · NON-DESTRUCTIVE" title={activeClip.title} description={`${project.title} · Original source ${tc(editorDraft.start)} — ${tc(editorDraft.end)}`} actions={<><button className="button button-secondary" onClick={() => setScreen("review")}><ArrowLeft size={15} /> Clip library</button><button className="button button-primary" onClick={saveEditor} disabled={Boolean(busy)}>{busy ? <Loading label="Saving" /> : <><Check size={15} /> Save clip edits</>}</button></>} />
      <div className="editor-layout"><section className="editor-stage panel"><div className="editor-stage-top"><span className="tag tag-red">{activeClip.category}</span><span className="clip-time-pill"><Clock size={14} /> {tc(duration)} final clip</span><span className="source-time-label">SOURCE {tc(editorDraft.start)} — {tc(editorDraft.end)}</span></div>
        <div className="video-stage" style={{ aspectRatio: ratio, width: `min(100%, ${Math.max(210, canvasWidth)}px)` }}><video ref={videoRef} src={project.source_url} poster={activeClip.thumbnail_url} controls playsInline onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => { e.currentTarget.currentTime = editorDraft.start; setCurrentTime(editorDraft.start); }} style={{ objectFit: editorDraft.fit === "Fit" ? "contain" : "cover", objectPosition: `${editorDraft.x}% ${editorDraft.y}%`, transform: `scale(${editorDraft.zoom / 100})`, transformOrigin: `${editorDraft.x}% ${editorDraft.y}%` }} /><div className="canvas-chip">{editorDraft.aspect} · {editorDraft.fit}</div></div>
        <div className="editor-toolbar"><button className="button button-quiet" onClick={undoEdit} disabled={!editorUndo.length}><ArrowCounterClockwise size={15} /> Undo</button><button className="button button-quiet" onClick={redoEdit} disabled={!editorRedo.length}><ArrowClockwise size={15} /> Redo</button><span className={`editor-autosave ${editorSaveState}`}><i />{editorSaveState === "saved" ? "Autosaved" : editorSaveState === "saving" ? "Saving edits" : editorSaveState === "error" ? "Save failed" : "Unsaved changes"}</span><span className="toolbar-spacer" /><span><SpeakerHigh size={14} /> Original audio {editorDraft.audio ? "on" : "off"}</span></div>
        <div className="timeline-panel"><div className="timeline-scale"><span>{tc(0)}</span><span>{tc(project.duration * .25)}</span><span>{tc(project.duration * .5)}</span><span>{tc(project.duration * .75)}</span><span>{tc(project.duration)}</span></div><div className="waveform-track"><div className="waveform-bars">{(waveform.length ? waveform : Array.from({ length: 64 }, () => -48)).slice(0,160).map((value,index) => <span key={index} style={{ height: `${Math.max(8, Math.min(100, (value + 60) * 2.1))}%` }} />)}</div><div className="clip-range" style={{ left: `${editorDraft.start / project.duration * 100}%`, width: `${(editorDraft.end - editorDraft.start) / project.duration * 100}%` }} />{cuts.map((cut,index) => <button key={`${cut.start}-${cut.end}`} type="button" className="pause-cut-mark" style={{ left: `${cut.start / project.duration * 100}%`, width: `${(cut.end - cut.start) / project.duration * 100}%` }} title={`Restore pause ${index + 1} (${tc(cut.start)} to ${tc(cut.end)})`} onClick={() => editDraft({ cuts: cuts.filter((_,itemIndex) => itemIndex !== index) })} />)}<div className="timeline-playhead" style={{ left: `${Math.min(100, Math.max(0, currentTime / project.duration * 100))}%` }} /></div>
          <div className="trim-controls"><label>Start <strong>{tc(editorDraft.start)}</strong><input type="range" min="0" max={Math.max(1,project.duration-1)} step="0.1" value={editorDraft.start} onChange={(e) => editTrim("start", Math.min(Number(e.target.value), editorDraft.end-1))} /></label><label>End <strong>{tc(editorDraft.end)}</strong><input type="range" min="1" max={project.duration} step="0.1" value={editorDraft.end} onChange={(e) => editTrim("end", Math.max(Number(e.target.value), editorDraft.start+1))} /></label></div><p className="timeline-help"><Info size={14} /> {cuts.length ? `${cuts.length} suggested pause cut${cuts.length === 1 ? "" : "s"} shown in red. Select a mark to restore it.` : "One continuous source interval. Original timecodes stay with this clip."}</p></div>
      </section><aside className="clip-inspector panel"><div className="inspector-heading"><div><span className="section-kicker">CLIP INSPECTOR</span><h2>Shape this moment</h2></div><SlidersHorizontal size={17} /></div>
        <label className="field-label">Frame shape</label><div className="aspect-options">{[{v:"9:16",t:"Vertical"},{v:"16:9",t:"Landscape"},{v:"1:1",t:"Square"},{v:"Source",t:"Original"},{v:"Custom",t:"Set size"}].map((item) => <button key={item.v} className={editorDraft.aspect===item.v?"active":""} onClick={() => editDraft({aspect:item.v})}><span className={`aspect-icon aspect-${item.v.replace(":","-").toLowerCase()}`} /><strong>{item.v}</strong><small>{item.t}</small></button>)}</div>
        {editorDraft.aspect === "Custom" && <div className="custom-size-row"><label>Width<input type="number" min="100" max="3840" value={editorDraft.custom_w} onChange={(e) => editDraft({custom_w:Number(e.target.value)})} /></label><label>Height<input type="number" min="100" max="3840" value={editorDraft.custom_h} onChange={(e) => editDraft({custom_h:Number(e.target.value)})} /></label></div>}
        <div className="inspector-divider" /><section className="framing-controls" aria-label="Video framing controls">
          <div className="framing-heading"><div><label className="field-label">Framing</label><small>Adjust the crop before export</small></div><button type="button" className="framing-reset" onClick={() => editDraft({zoom:100,x:50,y:50,fit:"Fill"})}>Reset</button></div>
          <div className="zoom-value-row"><span>Zoom</span><div className="zoom-stepper"><button type="button" aria-label="Zoom out" disabled={editorDraft.zoom<=70} onClick={() => editDraft({zoom:Math.max(70,Math.round(editorDraft.zoom/5)*5-5)})}>−</button><output aria-live="polite">{Math.round(editorDraft.zoom)}%</output><button type="button" aria-label="Zoom in" disabled={editorDraft.zoom>=180} onClick={() => editDraft({zoom:Math.min(180,Math.round(editorDraft.zoom/5)*5+5)})}>+</button></div></div>
          <input className="range-control framing-range" aria-label="Zoom" type="range" min="70" max="180" step="1" value={editorDraft.zoom} onChange={(e) => editDraft({zoom:Number(e.target.value)})} />
          <div className="slider-scale"><span>70%</span><span>100% · source scale</span><span>180%</span></div>
          <div className="position-fields framing-position-fields">
            <label><span>Horizontal focus <b>{Math.round(editorDraft.x)}%</b></span><input aria-label="Horizontal crop focus" type="range" min="0" max="100" step="1" value={editorDraft.x} onChange={(e) => editDraft({x:Number(e.target.value)})} /></label>
            <label><span>Vertical focus <b>{Math.round(editorDraft.y)}%</b></span><input aria-label="Vertical crop focus" type="range" min="0" max="100" step="1" value={editorDraft.y} onChange={(e) => editDraft({y:Number(e.target.value)})} /></label>
          </div>
          <div className="framing-presets" aria-label="Crop focus presets"><button type="button" className={editorDraft.x===50&&editorDraft.y===50?"active":""} onClick={() => editDraft({x:50,y:50})}>Center</button><button type="button" className={editorDraft.x===50&&editorDraft.y===24?"active":""} onClick={() => editDraft({x:50,y:24})}>Speaker · upper</button><button type="button" className={editorDraft.x===50&&editorDraft.y===76?"active":""} onClick={() => editDraft({x:50,y:76})}>Screen · lower</button></div>
          <p className="framing-help">Focus presets shift one crop area. They do not combine a camera and gameplay into a split layout.</p>
          <div className="fit-options"><button className={editorDraft.fit==="Fit"?"active":""} onClick={() => editDraft({fit:"Fit"})}>Fit <small>Show full source</small></button><button className={editorDraft.fit==="Fill"?"active":""} onClick={() => editDraft({fit:"Fill"})}>Fill <small>Crop to canvas</small></button></div>
        </section>
        <div className="pause-inspector"><div className="inspector-label-row"><label className="field-label">Pause trims</label><span className="value-pill">{cuts.length} marked</span></div>{cuts.length ? <><div className="pause-edit-list">{cuts.map((cut,index) => { const lower = index ? cuts[index-1].end + .05 : editorDraft.start; const upper = index + 1 < cuts.length ? cuts[index+1].start - .05 : editorDraft.end; return <div className="pause-edit-row" key={`${cut.start}-${cut.end}`}><div className="pause-edit-heading"><strong>PAUSE {String(index + 1).padStart(2,"0")}</strong><button className="text-button" onClick={() => editDraft({cuts:cuts.filter((_,itemIndex) => itemIndex !== index)})}>Restore</button></div><div className="pause-edit-times"><label>From<input type="number" min={lower} max={Math.min(cut.end-.2,upper)} step="0.1" value={cut.start} onChange={(e) => editDraft({cuts:cuts.map((item,itemIndex) => itemIndex === index ? {...item,start:Number(e.target.value)} : item)})} /></label><span>to</span><label>To<input type="number" min={Math.max(cut.start+.2,lower)} max={upper} step="0.1" value={cut.end} onChange={(e) => editDraft({cuts:cuts.map((item,itemIndex) => itemIndex === index ? {...item,end:Number(e.target.value)} : item)})} /></label></div></div>; })}</div><button className="text-button restore-all" onClick={() => editDraft({cuts:[]})}>Restore all pauses</button></> : <p className="pause-empty-note">No pause cuts are marked. The full selected interval will be kept.</p>}<p className="pause-source-note">Suggestions use word timing. Listen before export.</p></div>
        <label className="toggle-line"><span><strong>Original audio</strong><small>Keep the source track</small></span><button className={`toggle ${editorDraft.audio?"on":""}`} onClick={() => editDraft({audio:!editorDraft.audio})}><span /></button></label><div className="inspector-note"><Info size={14} /> Per-clip edits. Exports contain no forced captions, watermarks, music, or effects.</div>
      </aside></div></div>;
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
        {!running && liveSession?.state === "completed" && liveSession.project_id && <div className="capture-complete"><div><CheckCircle size={18} /><span><strong>Capture finalized & clipped!</strong><small>{liveSession.status_message}</small></span></div><button className="button button-primary" onClick={async () => { try { await loadProject(liveSession.project_id); await refreshProjects(); setScreen("review"); } catch (e) { setError(e.message); } }}>Review Moments & Edit <ArrowRight size={14} /></button></div>}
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

  function renderExport() {
    if (!project) return <EmptyProject onCreate={() => openScreen("create")} />;
    const runningExport = job?.kind === "export" && !terminal.has(job.state);
    const failed = exportRows.some((row) => row.status === "failed");
    return <div className="page export-page"><Heading eyebrow="BATCH EXPORT · SEQUENTIAL" title="Your clips, ready for the next edit." description={`${project.title} · ${selectedIds.size} selected · original source remains unchanged`} actions={<button className="button button-secondary" onClick={() => openScreen("review")}><ArrowLeft size={15} /> Back to library</button>} />
      <div className="export-layout"><section className="export-queue panel"><div className="queue-heading"><div><span className="section-kicker">EXPORT QUEUE</span><h2>{exportRows.length ? `${exportRows.length} clips in this queue` : "Select clips to begin"}</h2></div><button className="button button-secondary" onClick={() => api.openOutput(exportOptions.output_dir || settings.output_dir).catch((e) => setError(e.message))}><FolderOpen size={14} /> Open output</button></div>
        {exportRows.length ? <div className="queue-list">{exportRows.map((row) => { const clip = clips.find((item) => item.id === row.clip_id); return <div className="queue-row" key={row.id}><Picture src={clip?.thumbnail_url} className="queue-image" alt="Export clip frame" /><div className="queue-info"><strong>{clip?.title || "Exported clip"}</strong><span>{clip ? `${tc(clip.edit?.start ?? clip.start)} — ${tc(clip.edit?.end ?? clip.end)}` : "Clip source interval"}</span>{row.status === "processing" && <div className="queue-progress"><span style={{width:`${row.progress*100}%`}} /></div>}{row.error && <small className="queue-error">{row.error}</small>}</div><span className={`queue-status status-${row.status}`}><i />{row.status}</span>{row.path && <span className="queue-file-name">{row.path.split(/[\\/]/).pop()}</span>}</div>; })}</div> : <div className="queue-empty"><div className="empty-icon"><Export size={21} /></div><h3>No exports yet</h3><p>Select clips in the review library to build a sequential export queue.</p><button className="button button-secondary" onClick={() => openScreen("review")}>Choose moments <ArrowRight size={14} /></button></div>}
        {job?.kind === "export" && <div className="queue-run-status"><div><span className="section-kicker">QUEUE STATUS</span><strong>{job.stage}</strong></div><span className="queue-total-progress">{Math.round((job.progress || 0)*100)}%</span><div className="progress-track"><span style={{width:`${Math.round((job.progress || 0)*100)}%`}} /></div><div className="queue-controls"><button className="button button-secondary" disabled={!runningExport} onClick={() => api.pauseExport(job.id).catch((e) => setError(e.message))}><Pause size={13} /> Pause after current clip</button><button className="button button-secondary" disabled={job.state!=="paused"} onClick={() => api.resumeExport(job.id).catch((e) => setError(e.message))}><Play size={13} /> Resume</button><button className="text-button" disabled={!runningExport} onClick={() => api.cancelExport(job.id).catch((e) => setError(e.message))}>Cancel queue</button>{failed && <button className="text-button retry-link" onClick={async () => { const retry = await api.retryExport(job.id); setJob(retry); setExportRows(await api.exports(project.id)); }}>Retry failed</button>}</div></div>}
        <div className="queue-clean-note"><CheckCircle size={15} /><span>Clean export by default: no burned-in captions, watermark, B-roll, music, or effects.</span></div>
      </section>
      <aside className="export-options panel"><div className="inspector-heading"><div><span className="section-kicker">GLOBAL SETTINGS</span><h2>Render choices</h2></div><SlidersHorizontal size={16} /></div>
        <label className="field-label">Export resolution</label><select value={exportOptions.resolution} onChange={(e) => setExportOptions((v) => ({...v,resolution:e.target.value}))}><option>720p</option><option>1080p</option><option>1440p</option><option>2160p · 4K</option></select><div className="quality-compare"><div><span>Source</span><strong>{project.source_resolution}</strong></div><ArrowRight size={14} /><div><span>Output</span><strong>{exportOptions.resolution}</strong></div></div><p className="helper-text">Higher output sizes upscale without adding source detail.</p>
        <label className="field-label">Frame shape</label><select value={exportOptions.aspect} onChange={(e) => setExportOptions((v) => ({...v,aspect:e.target.value}))}><option>Keep each clip</option><option>9:16</option><option>16:9</option><option>1:1</option></select>
        <label className="field-label">Format</label><select value={exportOptions.codec} onChange={(e) => setExportOptions((v) => ({...v,codec:e.target.value}))}><option>H.264</option><option disabled={!diagnostics?.ffmpeg?.hevc}>HEVC</option></select>
        <label className="field-label">Quality preset</label><select value={exportOptions.quality} onChange={(e) => setExportOptions((v) => ({...v,quality:e.target.value}))}><option>High Quality</option><option>Balanced</option><option>Smaller File</option></select>
        <label className="field-label">Output folder</label><div className="folder-path-field"><Folder size={14} /><input value={exportOptions.output_dir || settings.output_dir || ""} placeholder="Local export folder" onChange={(e) => setExportOptions((v) => ({...v,output_dir:e.target.value}))} /></div>
        <label className="toggle-line export-fps-toggle"><span><strong>Preserve source frame rate</strong><small>Recommended for clean footage</small></span><button className={`toggle ${(exportOptions.preserve_fps ?? settings.preserve_fps)?"on":""}`} onClick={() => setExportOptions((v) => ({...v,preserve_fps:!(v.preserve_fps ?? settings.preserve_fps)}))}><span /></button></label><button className="button button-primary button-large start-export-button" disabled={!selectedIds.size || runningExport} onClick={() => launchExport()}><DownloadSimple size={16} /> Start selected batch <ArrowRight size={15} /></button>
      </aside></div>
      <div className="finalise-row panel"><div className="finalise-symbol"><HardDrives size={17} /></div><div><strong>Clean temporary analysis media</strong><span>Keep the project source copy and completed exports available.</span></div><button className="button button-secondary" onClick={cleanProject}>Finalise & clean</button></div>{error && <div className="inline-alert error-alert"><WarningCircle size={15} />{error}</div>}
    </div>;
  }

  function renderSettings() {
    return <div className="page settings-page"><Heading eyebrow="LOCAL DEVICE · PREFERENCES" title="Settings" description="Keep models, working files, and clean exports under your control." actions={<button className="button button-primary" onClick={saveSettings} disabled={Boolean(busy)}>{busy ? <Loading label="Saving" /> : <><Check size={14} /> Save settings</>}</button>} />
      <div className="settings-layout"><nav className="settings-nav"><a href="#general"><House size={14} /> General</a><a href="#processing"><Cpu size={14} /> Processing</a><a href="#youtube-live"><Radio size={14} /> YouTube live</a><a href="#export-defaults"><Export size={14} /> Export</a><a href="#storage"><HardDrives size={14} /> Storage</a><a href="#diagnostics"><Info size={14} /> Diagnostics</a></nav><div className="settings-content">
        <section className="settings-group panel" id="general"><div className="settings-group-heading"><div><h2>General</h2><p>Choose where Cosmic Cutz saves completed work.</p></div><House size={17} /></div><label className="settings-row"><span><strong>Default output folder</strong><small>Use an absolute path on this device</small></span><input className="settings-path-input" value={settings.output_dir || ""} placeholder="C:\\Users\\you\\Videos\\Cosmic Cutz" onChange={(e) => setSettings((v) => ({...v,output_dir:e.target.value}))} /></label><div className="settings-row"><span><strong>Device storage</strong><small>Current working folder</small></span><span className="settings-value-text">{diagnostics?.storage?.path || "Checking…"}</span></div></section>
        <section className="settings-group panel" id="processing"><div className="settings-group-heading"><div><h2>Processing</h2><p>Inference, decoding, and video encoding are reported separately.</p></div><Cpu size={17} /></div><div className="settings-row"><span><strong>Prefer NVIDIA for video export</strong><small>Uses NVENC when detected; CPU encoding is the fallback.</small></span><button className={`toggle ${settings.prefer_nvidia?"on":""}`} onClick={() => setSettings((v) => ({...v,prefer_nvidia:!v.prefer_nvidia}))}><span /></button></div><div className="settings-row"><span><strong>Sequential heavy jobs</strong><small>One analysis or export at a time to protect memory.</small></span><span className="tag tag-green"><CheckCircle size={12} /> ENABLED</span></div><div className="settings-note"><Info size={14} /> Speech analysis currently runs on CPU. NVIDIA is used for video encoding when available.</div></section>
        <section className="settings-group panel" id="youtube-live"><div className="settings-group-heading"><div><h2>YouTube live capture</h2><p>Optional helper for selecting a recent DVR window from an active YouTube livestream.</p></div><Radio size={17} /></div><label className="settings-row"><span><strong>ytarchive executable</strong><small>Set the full path to ytarchive.exe. Leave blank to use PATH.</small></span><input className="settings-path-input" value={settings.ytarchive_path || ""} placeholder="C:\\Tools\\ytarchive.exe" onChange={(e) => setSettings((v) => ({...v,ytarchive_path:e.target.value}))} /></label><div className="settings-note"><Info size={14} /> ytarchive captures a requested recent DVR interval from active livestreams. YouTube may limit how far back DVR rewind extends for long streams.</div><div className="youtube-helper-links"><a href="https://github.com/Kethsar/ytarchive/releases" target="_blank" rel="noreferrer">Official ytarchive releases <ArrowRight size={12} /></a></div><Diagnostic name="ytarchive availability" value={diagnostics?.youtube_live?.available ? diagnostics.youtube_live.path : "Not detected; configure the executable or add it to PATH"} good={Boolean(diagnostics?.youtube_live?.available)} /></section>
        <section className="settings-group panel" id="export-defaults"><div className="settings-group-heading"><div><h2>Export defaults</h2><p>Source and output sizes are always shown separately.</p></div><Export size={17} /></div><label className="settings-row"><span><strong>Default resolution</strong><small>Changed per batch when needed</small></span><select value={exportOptions.resolution} onChange={(e) => setExportOptions((v) => ({...v,resolution:e.target.value}))}><option>720p</option><option>1080p</option><option>1440p</option><option>2160p · 4K</option></select></label><label className="settings-row"><span><strong>Default codec</strong><small>HEVC is enabled only if installed FFmpeg supports it</small></span><select value={exportOptions.codec} onChange={(e) => setExportOptions((v) => ({...v,codec:e.target.value}))}><option>H.264</option><option disabled={!diagnostics?.ffmpeg?.hevc}>HEVC</option></select></label><div className="settings-row"><span><strong>Preserve source frame rate</strong><small>Recommended for clean exports</small></span><button className={`toggle ${settings.preserve_fps?"on":""}`} onClick={() => setSettings((v) => ({...v,preserve_fps:!v.preserve_fps}))}><span /></button></div></section>
        <section className="settings-group panel" id="storage"><div className="settings-group-heading"><div><h2>Storage & limits</h2><p>Protect available disk space during capture and analysis.</p></div><HardDrives size={17} /></div><label className="settings-row"><span><strong>Rolling live buffer</strong><small>Older unpinned segments expire automatically</small></span><select value={settings.buffer_limit_gb} onChange={(e) => setSettings((v) => ({...v,buffer_limit_gb:Number(e.target.value)}))}><option value="0.5">0.5 GB</option><option value="1">1 GB</option><option value="2">2 GB</option><option value="5">5 GB</option><option value="10">10 GB</option></select></label><label className="settings-row"><span><strong>Maximum source size</strong><small>Local file and VOD import limit</small></span><select value={settings.max_upload_gb} onChange={(e) => setSettings((v) => ({...v,max_upload_gb:Number(e.target.value)}))}><option value="5">5 GB</option><option value="10">10 GB</option><option value="20">20 GB</option><option value="50">50 GB</option><option value="100">100 GB</option></select></label><div className="settings-row"><span><strong>Working media usage</strong><small>Project copies, speech audio, previews</small></span><span className="settings-value-text">{diagnostics ? bytes(diagnostics.storage.used_bytes) : "Not available"}</span></div><div className="settings-row"><span><strong>Automatic temporary cleanup</strong><small>Clean analysis files after successful export</small></span><button className={`toggle ${settings.auto_cleanup?"on":""}`} onClick={() => setSettings((v) => ({...v,auto_cleanup:!v.auto_cleanup}))}><span /></button></div></section>
        <section className="settings-group panel" id="diagnostics"><div className="settings-group-heading"><div><h2>Diagnostics</h2><p>Availability checks from this device.</p></div><ButtonIcon title="Refresh diagnostics" onClick={refreshDiagnostics}><ArrowClockwise size={15} /></ButtonIcon></div><Diagnostic name="Local media engine" value={engineReady?"Connected on loopback":engineError||"Not available"} good={engineReady} /><Diagnostic name="FFmpeg / FFprobe" value={diagnostics?.ffmpeg?.version||"Not detected"} good={Boolean(diagnostics?.ffmpeg?.available&&diagnostics?.ffprobe?.available)} /><Diagnostic name="Speech model" value={diagnostics?.speech?.model_ready?"Parakeet downloaded · English":"Parakeet · downloads on first analysis"} good={Boolean(diagnostics?.speech?.model_ready)} /><Diagnostic name="AI inference device" value={diagnostics?.gpu?.ai_device||"Not available"} good={Boolean(diagnostics?.speech?.available)} /><Diagnostic name="Video encoding" value={`${diagnostics?.gpu?.video_encoder||"Checking"}${diagnostics?.ffmpeg?.nvenc?" · NVENC available":""}`} good={Boolean(diagnostics?.ffmpeg?.h264)} />{diagnostics?.speech?.language_note&&<div className="diagnostics-note"><Info size={14} />{diagnostics.speech.language_note}</div>}</section>
        {error&&<div className="inline-alert error-alert"><WarningCircle size={15} />{error}</div>}
      </div></div>
    </div>;
  }

  function Diagnostic({ name, value, good }) {
    return <div className="diagnostic-row"><div><strong>{name}</strong><span>{value}</span></div><span className={`diagnostic-badge ${good?"good":"neutral"}`}><i />{good?"READY":"CHECK"}</span></div>;
  }

  function EmptyProject({ onCreate }) {
    return <div className="page"><div className="projects-empty panel"><div className="empty-orbit"><PlanetMark /></div><span className="section-kicker">NO ACTIVE PROJECT</span><h2>Add a source to begin.</h2><p>Start with a local video or choose a saved project from your library.</p><button className="button button-primary" onClick={onCreate}>New Project <ArrowRight size={14} /></button></div></div>;
  }

  return <div className="desktop-app">
    <div className="window-bar"><div className="window-brand"><img className="window-brand-logo" src={cosmicCutzLogo} alt="" /><span>Cosmic <b>Cutz</b></span></div><span className="window-caption">Local creator studio</span><div className="window-context"><span className={`context-dot ${engineReady?"online":""}`} />{engineReady?"On this device":"Engine disconnected"}</div></div>
    <div className="app-frame"><aside className="sidebar"><button className="brand-lockup" onClick={() => openScreen("home")}><img className="brand-logo-image" src={cosmicCutzLogo} alt="" /><span className="brand-name"><span className="brand-name-title">Cosmic <b>Cutz</b></span><small>AI VIDEO CLIPPING STUDIO</small></span></button><div className="nav-section-label">WORKSPACE</div>
      <nav className="main-nav">{navItems.map(({id,label,Icon})=><button key={id} className={`nav-item ${screen===id?"active":""}`} onClick={()=>openScreen(id)}><Icon size={18} weight={screen===id?"fill":"regular"}/><span>{label}</span>{id==="live"&&liveSession&&["running","connecting","downloading","stopping","finalizing","buffer_full"].includes(liveSession.state)&&<i className="live-nav-indicator"/>}</button>)}</nav>
      {project&&<div className="active-project-mini"><span className="mini-project-image"><Picture src={project.thumbnail_url} alt="Current source frame"/></span><div><span>CURRENT PROJECT</span><strong>{project.title}</strong></div><button onClick={()=>setScreen("review")} title="Open clip library"><ArrowRight size={13}/></button></div>}
      <div className="sidebar-bottom"><div className="sidebar-divider"/><button className="device-status-card" onClick={()=>openScreen("settings")}><span className={`device-status-orb ${engineReady?"":"off"}`}/><span><strong>{engineReady?"Local engine online":"Engine offline"}<small>{engineReady?"Media stays on this device":"Check local diagnostics"}</small></strong><CaretDown size={13}/></span></button><div className="sidebar-version">COSMIC CUTZ <span>·</span> LOCAL BUILD</div></div>
    </aside><div className="workspace"><header className="topbar"><div className="topbar-breadcrumb"><span>COSMIC CUTZ</span><span className="breadcrumb-slash">/</span><strong>{title}</strong></div><div className="topbar-tools"><span className={`engine-pill compact ${engineReady?"online":"offline"}`}><i/>{engineReady?"Local engine":"Disconnected"}</span><span className="topbar-divider"/><span className="topbar-device"><HardDrives size={14}/>{diagnostics?`${bytes(diagnostics.storage.free_bytes)} free`:"Storage checking"}</span><button className="top-icon" title="Refresh local engine status" onClick={refreshDiagnostics}><ArrowClockwise size={15}/></button><span className="user-avatar">CC</span></div></header><main className="workspace-scroll" key={screen}>{render()}</main></div></div>
    {toast&&<div className="toast"><CheckCircle size={16}/>{toast}<button onClick={()=>setToast("")} aria-label="Dismiss"><X size={13}/></button></div>}
    {confirm&&<div className="modal-backdrop" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setConfirm(null);}}><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><span className="modal-icon"><WarningCircle size={21}/></span><h2 id="confirm-title">{confirm.title}</h2><p>{confirm.body}</p><div className="modal-actions"><button className="button button-secondary" onClick={()=>setConfirm(null)}>Cancel</button><button className="button button-primary" onClick={confirm.action}>Confirm</button></div></div></div>}
  </div>;
}

function Loading({ label = "Working" }) { return <span className="loading-inline"><CircleNotch size={14} className="spin"/>{label}</span>; }
function ShieldIcon() { return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M12 3.2 19 6v5.7c0 4.2-2.8 7.6-7 9.1-4.2-1.5-7-4.9-7-9.1V6l7-2.8Z" stroke="currentColor" strokeWidth="1.7"/><path d="m8.5 12.2 2.2 2.1 4.7-4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
