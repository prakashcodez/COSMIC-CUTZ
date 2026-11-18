import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowsOut,
  Bell,
  Check,
  CheckCircle,
  CaretDown,
  CaretLeft,
  CaretRight,
  CircleNotch,
  Clock,
  CloudArrowUp,
  Cpu,
  Crop,
  DownloadSimple,
  Export,
  FilmStrip,
  Folder,
  FolderOpen,
  Funnel,
  Gear,
  HardDrives,
  House,
  Info,
  Link,
  List,
  MagnifyingGlass,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  Scissors,
  SlidersHorizontal,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  SquaresFour,
  Timer,
  Trash,
  UploadSimple,
  VideoCamera,
  WarningCircle,
  Waveform,
  X,
  XCircle,
} from "@phosphor-icons/react";

const previewImage = "/assets/creator-preview.png";

const seedCandidates = [
  ["The one change that made it click", "Complete explanation", "Insight", "The one change that made it click for me was simplifying the setup. Once I did that, everything started to make sense.", 1122, 49],
  ["A simpler way to set it up", "Clear setup step", "How-to", "Start with the smallest version you can test. You can add the extra pieces after the core idea works.", 725, 37],
  ["What to do when it doesn't work", "Useful troubleshooting", "Advice", "When it breaks, go back to the last step you know is reliable. That usually tells you where the real problem started.", 1335, 41],
  ["The first question I ask every time", "Strong opening question", "Hook", "Before you choose a tool, ask what you are trying to make easier for the person using it.", 2472, 44],
  ["Why the first version felt wrong", "Personal story with a payoff", "Story", "I spent weeks polishing the wrong thing. The useful version came after I asked people to try the rough draft.", 3154, 52],
  ["The shortcut I wish I knew earlier", "Practical tip", "Tip", "Write down the repeated steps once. That small habit gives you a much clearer place to improve the process.", 3988, 35],
  ["A surprising lesson from launch day", "Unexpected outcome", "Story", "We thought people would ask for more settings. Almost everyone asked us to make the first screen simpler.", 4551, 48],
  ["How to make feedback useful", "Complete explanation", "Insight", "Ask what they expected to happen, then watch where the experience surprised them. That is much more useful than asking if they liked it.", 5090, 55],
  ["The moment the team changed direction", "Clear narrative arc", "Reaction", "Then we saw what people were actually doing, and the whole plan changed in one afternoon.", 5817, 39],
  ["A small detail with a big effect", "Actionable takeaway", "Tip", "A clear label can save someone from a whole chain of guesswork. It is a tiny thing with a surprisingly big impact.", 6430, 43],
  ["What beginners should ignore first", "Direct answer", "Advice", "You can ignore the advanced settings at the start. Get the main task working and come back to them when you have a reason.", 7071, 51],
  ["The best part of working in public", "Positive personal insight", "Story", "Sharing an unfinished version gives people something concrete to react to. That is when the best ideas show up.", 7645, 46],
  ["Why we stopped adding features", "Strong conclusion", "Insight", "Every new option adds a decision. We started removing choices until the important path felt obvious.", 8210, 42],
  ["The question that saved the project", "Memorable question", "Hook", "We asked, what would this look like if it had to work for someone who had never seen it before?", 8761, 40],
  ["A better way to plan a week", "Practical routine", "How-to", "Pick one outcome for the week, then make the first step small enough to finish before lunch.", 9323, 34],
  ["The mistake behind most delays", "Common problem explained", "Advice", "We kept waiting for the perfect plan. The work got faster when we agreed on a useful next step instead.", 10015, 45],
  ["How I know an idea is ready", "Simple decision rule", "Tip", "If you can explain who it helps and what changes for them, you have enough to test the idea.", 10631, 38],
  ["The detail customers notice first", "Specific observation", "Insight", "People notice how quickly they can find the next step. The clever parts can come later.", 11240, 41],
  ["What I learned from a failed launch", "Honest reflection", "Story", "We built for the way we assumed people worked. We should have watched them do the task first.", 11877, 50],
  ["A quick test before you commit", "Low-effort experiment", "How-to", "Put the rough idea in front of one person and ask them to talk through what they would do.", 12431, 36],
  ["Why clear boundaries help teams", "Useful principle", "Insight", "When everyone knows what is in scope, it gets much easier to make a good decision quickly.", 13011, 42],
  ["The moment we found the real problem", "Strong realization", "Reaction", "We thought the issue was speed. It turned out people could not tell whether their changes had saved.", 13580, 49],
  ["A simple way to make a better intro", "Practical writing tip", "Tip", "Say what the viewer will get from the next minute. Then start with the part that makes them curious.", 14110, 37],
  ["What makes a tutorial feel complete", "Complete explanation", "How-to", "Show the result, explain the one important choice, and end with what to try if it does not work.", 14652, 47],
  ["The advice I give every new creator", "Direct advice", "Advice", "Make one useful thing for one real person. That is a better start than planning a whole channel.", 15290, 40],
  ["Why the small version matters", "Clear takeaway", "Insight", "A small version lets you learn before you spend time polishing a direction that might not work.", 15842, 43],
  ["The unexpected upside of slowing down", "Reflective moment", "Story", "Taking one extra minute to explain the context saved us hours of back and forth later.", 16401, 45],
  ["A useful rule for choosing tools", "Actionable rule", "Tip", "Choose the tool that makes the next step easier, not the one with the longest feature list.", 16976, 35],
  ["The best question to ask after a demo", "Strong question", "Hook", "Where did you expect to go next? That question usually shows me the thing I forgot to make clear.", 17511, 39],
  ["One thing I would keep from day one", "Strong closing thought", "Conclusion", "Keep talking to the people who use it. The clearest next step is usually already in those conversations.", 18033, 48],
];

const candidates = seedCandidates.map(([title, reason, category, transcript, start, duration], index) => ({
  id: `clip-${index + 1}`,
  title,
  reason,
  category,
  transcript,
  start,
  duration,
  end: start + duration,
}));

const navItems = [
  { id: "create", label: "Create", Icon: House },
  { id: "live", label: "Live Monitor", Icon: Radio },
  { id: "projects", label: "Projects", Icon: Folder },
  { id: "settings", label: "Settings", Icon: Gear },
];

const stages = [
  "Inspect source",
  "Prepare media chunks",
  "Analyse speech and audio",
  "Review scenes and activity",
  "Find candidate moments",
  "Check boundaries and continuity",
  "Prepare previews",
];

const priorityOrder = { Hook: 0, Reaction: 1, Conclusion: 2, Story: 3, Insight: 4, Advice: 5, "How-to": 6, Tip: 7 };

const exampleProjects = [
  { title: "Creator Conversations — Episode 04", source: "Local file · 4K source", date: "Opened recently", candidates: 30, exports: 6, state: "Ready for review", image: previewImage },
  { title: "Product Stories — Chapter 02", source: "Local file · source quality pending", date: "Edited this week", candidates: 18, exports: 4, state: "Export complete", image: previewImage },
  { title: "Ideas Worth Sharing", source: "Local file · 1080p source", date: "Saved project", candidates: 12, exports: 0, state: "In progress", image: previewImage },
];

function timecode(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":");
}

function durationLabel(seconds) {
  return `00:${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function App() {
  const [screen, setScreen] = useState("create");
  const [sourceMode, setSourceMode] = useState("file");
  const [sourceFile, setSourceFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [source, setSource] = useState(null);
  const [demoProject, setDemoProject] = useState(false);
  const [projectTitle, setProjectTitle] = useState("Creator Conversations — Episode 04");
  const [sourceIssue, setSourceIssue] = useState("");
  const [sourceQuality, setSourceQuality] = useState("Auto · Highest available");
  const [aspect, setAspect] = useState("9:16 Portrait");
  const [clipLength, setClipLength] = useState("Auto");
  const [pauseMode, setPauseMode] = useState("Gentle");
  const [maxClips, setMaxClips] = useState("30");
  const [showMore, setShowMore] = useState(false);
  const [analysisRunning, setAnalysisRunning] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [selectedClips, setSelectedClips] = useState(new Set(["clip-1", "clip-2", "clip-4"]));
  const [reviewScope, setReviewScope] = useState("Suggestions");
  const [activeClipId, setActiveClipId] = useState("clip-1");
  const [clipDecisions, setClipDecisions] = useState({});
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [sortBy, setSortBy] = useState("Source time");
  const [listView, setListView] = useState(false);
  const [edits, setEdits] = useState({});
  const [undoHistory, setUndoHistory] = useState({});
  const [redoHistory, setRedoHistory] = useState({});
  const [playing, setPlaying] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveEvents, setLiveEvents] = useState([
    { title: "Strong opening question", excerpt: "The thing I would ask first is...", time: "00:03:18", duration: "00:42" },
    { title: "A quick practical example", excerpt: "Here is what that looked like for us...", time: "00:08:51", duration: "00:36" },
  ]);
  const [bufferLimit, setBufferLimit] = useState("2 GB");
  const [exportQuality, setExportQuality] = useState("High Quality");
  const [exportResolution, setExportResolution] = useState("1080p");
  const [exportCodec, setExportCodec] = useState("MP4 · H.264");
  const [outputFolder, setOutputFolder] = useState("D:\\Cosmic Cutz\\Exports");
  const [preserveFps, setPreserveFps] = useState(true);
  const [exportIds, setExportIds] = useState([]);
  const [exportRun, setExportRun] = useState({ running: false, paused: false, index: -1, progress: 0, statuses: {} });
  const [tempCleaned, setTempCleaned] = useState(false);
  const [includeFailedDemo, setIncludeFailedDemo] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [settingsToggles, setSettingsToggles] = useState({ nvidia: true, cpuFallback: true, sequential: true, cleanup: true, sourceFps: true, autosave: true });
  const [projectEntries, setProjectEntries] = useState(exampleProjects);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!sourceFile) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(sourceFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sourceFile]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!analysisRunning) return undefined;
    const timer = window.setInterval(() => {
      setAnalysisProgress((progress) => {
        if (progress >= 92) {
          window.clearInterval(timer);
          window.setTimeout(() => {
            setAnalysisRunning(false);
            setAnalysisProgress(100);
            setScreen("review");
          }, 340);
          return 100;
        }
        return progress + 8;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [analysisRunning]);

  useEffect(() => {
    if (!exportRun.running || exportRun.paused) return undefined;
    const timer = window.setInterval(() => {
      setExportRun((current) => {
        if (!current.running || current.paused) return current;
        const nextProgress = current.progress + 10;
        if (nextProgress < 100) return { ...current, progress: nextProgress };
        const statuses = { ...current.statuses, [exportIds[current.index]]: "completed" };
        const nextIndex = current.index + 1;
        if (nextIndex >= exportIds.length) {
          setToast("All selected clips are ready. Clean exports are saved in the queue.");
          return { ...current, running: false, progress: 100, statuses };
        }
        statuses[exportIds[nextIndex]] = "processing";
        return { ...current, index: nextIndex, progress: 0, statuses };
      });
    }, 220);
    return () => window.clearInterval(timer);
  }, [exportRun.running, exportRun.paused, exportIds]);

  const activeClip = candidates.find((clip) => clip.id === activeClipId) || candidates[0];
  const activeEdit = edits[activeClip.id] || {
    start: activeClip.start,
    end: activeClip.end,
    aspect: "9:16",
    zoom: 100,
    x: 50,
    y: 50,
    fit: "Fill",
    blur: false,
    audio: true,
    pauseRemoved: true,
    customW: 1080,
    customH: 1920,
  };
  const selectedCandidates = candidates.filter((clip) => selectedClips.has(clip.id) && clipDecisions[clip.id] !== "rejected");
  const visibleCandidates = useMemo(() => {
    let result = candidates.filter((clip) => {
      const decision = clipDecisions[clip.id];
      if (reviewScope === "Rejected" && decision !== "rejected") return false;
      if (reviewScope === "Accepted" && decision !== "accepted") return false;
      if (reviewScope === "Suggestions" && decision === "rejected") return false;
      const matchesQuery = `${clip.title} ${clip.transcript} ${clip.category}`.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = categoryFilter === "All categories" || clip.category === categoryFilter;
      return matchesQuery && matchesCategory;
    });
    if (sortBy === "Longest") result = [...result].sort((a, b) => b.duration - a.duration);
    else if (sortBy === "Shortest") result = [...result].sort((a, b) => a.duration - b.duration);
    else if (sortBy === "Priority") result = [...result].sort((a, b) => priorityOrder[a.category] - priorityOrder[b.category] || a.start - b.start);
    else result = [...result].sort((a, b) => a.start - b.start);
    return result.slice(0, Math.max(1, Number(maxClips) || 30));
  }, [query, categoryFilter, sortBy, clipDecisions, reviewScope, maxClips]);

  function notify(message) {
    setToast(message);
  }

  function loadSampleProject() {
    setDemoProject(true);
    setSourceFile(null);
    setSource({
      title: "Creator Conversations — Episode 04",
      duration: "05:43:21",
      resolution: "3840 × 2160 · 4K",
      type: "Local video · example project",
    });
    setProjectTitle("Creator Conversations — Episode 04");
    setSourceIssue("");
    setSelectedClips(new Set(["clip-1", "clip-2", "clip-4", "clip-6", "clip-8", "clip-10"]));
    setScreen("review");
  }

  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setSourceIssue("Choose a video file to continue.");
      return;
    }
    setDemoProject(false);
    setSourceFile(file);
    setSource({ title: file.name, duration: "Checking duration…", resolution: "Detecting source resolution…", type: "Local video file" });
    setProjectTitle(file.name.replace(/\.[^.]+$/, ""));
    setSourceIssue("");
    setSelectedClips(new Set());
    notify("File selected locally. This prototype does not upload or analyse your video.");
  }

  function onAnalyze() {
    if (sourceMode === "vod") {
      setSourceIssue("URL connectors are not configured in this prototype. No video has been downloaded. Use a local file or an authorised input.");
      return;
    }
    if (sourceMode === "live") {
      setSourceIssue("Live capture is simulated in this prototype. Connect an authorised OBS / RTMP input from Live Monitor.");
      return;
    }
    if (!source && !sourceFile) {
      setSourceIssue("Add a local video or open the example project to explore the review workflow.");
      return;
    }
    setSourceIssue("");
    const initialAspect = aspect.startsWith("16:9") ? "16:9" : aspect.startsWith("1:1") ? "1:1" : aspect === "Custom" ? "Custom" : "9:16";
    setEdits((previous) => {
      const next = { ...previous };
      candidates.forEach((clip) => {
        if (!next[clip.id]) next[clip.id] = { start: clip.start, end: clip.end, aspect: initialAspect, zoom: 100, x: 50, y: 50, fit: "Fill", blur: false, audio: true, pauseRemoved: true, customW: 1080, customH: 1920 };
      });
      return next;
    });
    setAnalysisProgress(4);
    setAnalysisRunning(true);
    setScreen("analysis");
  }

  function cancelAnalysis() {
    setAnalysisRunning(false);
    setAnalysisProgress(0);
    setScreen("create");
    notify("Analysis simulation cancelled.");
  }

  function toggleSelected(id) {
    setSelectedClips((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelectedClips((previous) => {
      if (visibleCandidates.every((clip) => previous.has(clip.id))) {
        const next = new Set(previous);
        visibleCandidates.forEach((clip) => next.delete(clip.id));
        return next;
      }
      const next = new Set(previous);
      visibleCandidates.forEach((clip) => next.add(clip.id));
      return next;
    });
  }

  function setClipEdit(key, value) {
    const current = edits[activeClip.id] || activeEdit;
    setUndoHistory((previous) => ({ ...previous, [activeClip.id]: [...(previous[activeClip.id] || []), current].slice(-30) }));
    setRedoHistory((previous) => ({ ...previous, [activeClip.id]: [] }));
    setEdits((previous) => ({
      ...previous,
      [activeClip.id]: { ...activeEdit, [key]: value },
    }));
  }

  function undoEditor() {
    const history = undoHistory[activeClip.id] || [];
    if (!history.length) return notify("There are no clip changes to undo.");
    const restored = history[history.length - 1];
    setUndoHistory((previous) => ({ ...previous, [activeClip.id]: history.slice(0, -1) }));
    setRedoHistory((previous) => ({ ...previous, [activeClip.id]: [...(previous[activeClip.id] || []), activeEdit] }));
    setEdits((previous) => ({ ...previous, [activeClip.id]: restored }));
  }

  function redoEditor() {
    const history = redoHistory[activeClip.id] || [];
    if (!history.length) return notify("There are no clip changes to redo.");
    const restored = history[history.length - 1];
    setRedoHistory((previous) => ({ ...previous, [activeClip.id]: history.slice(0, -1) }));
    setUndoHistory((previous) => ({ ...previous, [activeClip.id]: [...(previous[activeClip.id] || []), activeEdit] }));
    setEdits((previous) => ({ ...previous, [activeClip.id]: restored }));
  }

  function openEditor(clipId) {
    setActiveClipId(clipId || activeClipId);
    setScreen("editor");
  }

  function saveEditor() {
    notify(`${activeClip.title} saved. Its trim and framing stay independent.`);
    setScreen("review");
  }

  function openExport(ids = [...selectedClips]) {
    const validIds = ids.filter((id) => !clipDecisions[id] || clipDecisions[id] !== "rejected");
    if (validIds.length === 0) {
      notify("Select at least one clip to export.");
      return;
    }
    if (sourceQuality.startsWith("Auto")) {
      const resolution = source?.resolution || "";
      const highest = resolution.includes("3840") || resolution.includes("4K") ? "2160p · 4K" : resolution.includes("2560") || resolution.includes("1440") ? "1440p" : "1080p";
      setExportResolution(highest);
    } else {
      setExportResolution(sourceQuality);
    }
    setExportIds(validIds);
    setExportRun({ running: false, paused: false, index: -1, progress: 0, statuses: Object.fromEntries(validIds.map((id) => [id, "pending"])) });
    setScreen("export");
  }

  function startExport() {
    if (exportIds.length === 0) return;
    const statuses = Object.fromEntries(exportIds.map((id) => [id, "queued"]));
    statuses[exportIds[0]] = "processing";
    setExportRun({ running: true, paused: false, index: 0, progress: 0, statuses });
    notify("Export queue started. Clips will render one at a time in this demo.");
  }

  function toggleExportPause() {
    setExportRun((current) => ({ ...current, paused: !current.paused }));
  }

  function cancelCurrentExport() {
    setExportRun((current) => ({
      ...current,
      running: false,
      statuses: { ...current.statuses, [exportIds[current.index]]: "cancelled" },
    }));
    notify("Current export cancelled. Other queue items are still available to start.");
  }

  function retryFailed() {
    setIncludeFailedDemo(false);
    setExportRun((current) => ({
      ...current,
      running: true,
      paused: false,
      index: 0,
      progress: 0,
      statuses: Object.fromEntries(exportIds.map((id) => [id, "queued"])),
    }));
    notify("Retrying the queue in this demo.");
  }

  function connectDemoInput() {
    setLiveConnected(true);
    notify("Demo input connected. No live stream is being captured.");
  }

  function saveLastSeconds() {
    if (!liveConnected) return;
    setLiveEvents((events) => [{
      title: "Saved moment · demo",
      excerpt: "A short interval from the simulated input.",
      time: "00:12:46",
      duration: "00:30",
    }, ...events]);
    notify("Last 30 seconds added as a demo candidate.");
  }

  function toggleSetting(key) {
    setSettingsToggles((previous) => ({ ...previous, [key]: !previous[key] }));
  }

  function confirmCleanup() {
    setModal({
      title: "Finalise and clean temporary media?",
      body: "This prototype does not create temporary media, so no files will be deleted here. In the real app, finalisation clears disposable chunks, proxies, previews, and incomplete renders. Exported clips, project details, and original local files stay safe.",
      confirmLabel: "Finalise and clean",
      onConfirm: () => {
        setTempCleaned(true);
        setModal(null);
        notify("Temporary media marked as cleaned. Your exports and project details are preserved.");
      },
    });
  }

  function changeScreen(next) {
    setScreen(next);
    setNotificationsOpen(false);
  }

  function renderCreate() {
    return (
      <div className="page create-page">
        <div className="page-heading create-heading">
          <div>
            <div className="eyebrow">CREATE · NEW PROJECT</div>
            <h1>Find the moments worth keeping.</h1>
            <p>Bring in a long video. Cosmic Cutz will help you find clean, continuous clips to refine.</p>
          </div>
          <div className="demo-label"><span className="demo-dot" /> Interactive prototype · backend simulated</div>
        </div>

        <div className="create-layout">
          <section className="panel source-panel">
            <div className="panel-heading">
              <div>
                <h2>Add a source</h2>
                <p>Start with a local file, supported VOD connector, or authorised live input.</p>
              </div>
              <span className="step-count">01 <span>/ 03</span></span>
            </div>
            <div className="source-tabs" role="tablist" aria-label="Source type">
              {[
                { id: "file", label: "Local file", Icon: FolderOpen },
                { id: "vod", label: "Video / VOD URL", Icon: Link },
                { id: "live", label: "Live input", Icon: Radio },
              ].map(({ id, label, Icon }) => (
                <button key={id} className={`source-tab ${sourceMode === id ? "active" : ""}`} onClick={() => { setSourceMode(id); setSourceIssue(""); }} role="tab" aria-selected={sourceMode === id}>
                  <Icon size={18} weight="regular" /> {label}
                </button>
              ))}
            </div>

            {sourceMode === "file" && (
              <div className={`dropzone ${source ? "has-source" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleFile(event.dataTransfer.files?.[0]); }}>
                <input ref={fileInputRef} type="file" accept="video/*" className="visually-hidden" onChange={(event) => handleFile(event.target.files?.[0])} />
                {source ? (
                  <>
                    <div className="file-mark"><FilmStrip size={24} weight="duotone" /></div>
                    <div className="drop-copy">
                      <strong>{source.title}</strong>
                      <span>{source.type} <i /> {source.duration} <i /> {source.resolution}</span>
                    </div>
                    <button className="icon-button" aria-label="Remove source" onClick={() => { setSource(null); setSourceFile(null); setDemoProject(false); }}><X size={17} /></button>
                  </>
                ) : (
                  <>
                    <div className="upload-mark"><UploadSimple size={24} weight="regular" /></div>
                    <strong>Drop a video file here</strong>
                    <span className="drop-helper">MP4, MOV, MKV, AVI or WebM · source quality up to 4K</span>
                    <div className="drop-actions">
                      <button className="button button-secondary" onClick={() => fileInputRef.current?.click()}><FolderOpen size={17} /> Browse files</button>
                      <span className="or-label">or</span>
                      <button className="text-button" onClick={loadSampleProject}>Open example project</button>
                    </div>
                  </>
                )}
              </div>
            )}

            {sourceMode === "vod" && (
              <div className="url-entry">
                <label htmlFor="source-url">Paste a supported video URL</label>
                <div className="url-field"><Link size={18} /><input id="source-url" type="url" placeholder="https://…" onChange={() => setSourceIssue("")} /><button className="button button-secondary" onClick={() => setSourceIssue("No URL connector is configured in this prototype. It has not accessed or downloaded this source. Choose a supported local file instead.")}>Inspect source</button></div>
                <div className="notice-line"><Info size={16} /> Access depends on the source connector and its permissions. Unsupported URLs are never downloaded by this prototype.</div>
              </div>
            )}

            {sourceMode === "live" && (
              <div className="live-source-callout">
                <div className="live-source-icon"><Radio size={21} /></div>
                <div><strong>Authorised direct input</strong><p>Connect an OBS / RTMP source from Live Monitor. A short rolling buffer is used while monitoring.</p></div>
                <button className="button button-secondary" onClick={() => changeScreen("live")}>Open Live Monitor <ArrowRight size={16} /></button>
              </div>
            )}

            {sourceIssue && <div className="inline-alert"><WarningCircle size={18} /> <span>{sourceIssue}</span></div>}

            <div className="settings-divider" />
            <div className="config-grid">
              <div className="config-block">
                <div className="config-title"><span className="config-icon"><SlidersHorizontal size={17} /></span><div><strong>Analysis preferences</strong><small>Simple controls. Tune per project.</small></div></div>
                <label className="field-label" htmlFor="clip-length">Clip length</label>
                <select id="clip-length" value={clipLength} onChange={(event) => setClipLength(event.target.value)}><option>Auto</option><option>15–30 sec</option><option>30–60 sec</option><option>60–90 sec</option></select>
                <button className="disclosure-row" onClick={() => setShowMore(!showMore)}><span>More settings</span><CaretDown className={showMore ? "rotated" : ""} size={16} /></button>
                {showMore && <div className="more-settings"><label><span>Pause reduction</span><select value={pauseMode} onChange={(event) => setPauseMode(event.target.value)}><option>Off</option><option>Gentle</option><option>Balanced</option><option>Aggressive</option></select></label><label><span>Maximum candidates</span><select value={maxClips} onChange={(event) => setMaxClips(event.target.value)}><option>10</option><option>20</option><option>30</option><option>50</option></select></label><small>Gentle removes only clearly unnecessary long pauses. All proposed cuts stay editable.</small></div>}
              </div>
              <div className="config-block">
                <div className="config-title"><span className="config-icon"><Crop size={17} /></span><div><strong>Output starting point</strong><small>Every clip can be adjusted on its own.</small></div></div>
                <label className="field-label" htmlFor="quality">Export resolution</label>
                <select id="quality" value={sourceQuality} onChange={(event) => setSourceQuality(event.target.value)}><option>Auto · Highest available</option><option>720p</option><option>1080p</option><option>1440p</option><option>2160p · 4K</option></select>
                <label className="field-label second-label" htmlFor="aspect">Aspect ratio</label>
                <select id="aspect" value={aspect} onChange={(event) => setAspect(event.target.value)}><option>9:16 Portrait</option><option>16:9 Landscape</option><option>1:1 Square</option><option>Custom</option></select>
              </div>
            </div>

            <div className="source-quality-note"><Info size={16} /><span><strong>Source quality</strong> is detected from the video you add. <strong>Export resolution</strong> is your output size; a higher setting may upscale and cannot add real detail.</span></div>
            <div className="create-actions"><div className="privacy-note"><CheckCircle size={16} /> Your original local file is never modified.</div><button className="button button-primary button-large" onClick={onAnalyze}>Analyse video <Sparkle size={17} weight="fill" /></button></div>
          </section>

          <aside className="create-side">
            <div className="workflow-card">
              <div className="workflow-title"><span>YOUR WORKFLOW</span><span className="workflow-step">3 steps</span></div>
              <div className="workflow-step-row active"><span className="step-number">01</span><div><strong>Add a source</strong><small>Local file, supported URL, or authorised live input</small></div><CheckCircle size={17} /></div>
              <div className="workflow-step-row"><span className="step-number">02</span><div><strong>Review moments</strong><small>Every suggestion is a continuous source interval</small></div></div>
              <div className="workflow-step-row"><span className="step-number">03</span><div><strong>Export clean clips</strong><small>Ready for After Effects, no forced effects</small></div></div>
            </div>
            <div className="storage-card">
              <div className="card-title-row"><div className="config-title"><span className="config-icon"><HardDrives size={17} /></span><div><strong>Temporary storage</strong><small>Local-first workflow</small></div></div><span className="soft-badge">Prototype</span></div>
              <div className="storage-copy">Live monitoring uses a short rolling buffer. Full-stream archiving is off by default.</div>
              <button className="subtle-link" onClick={() => changeScreen("settings")}>Review storage settings <ArrowRight size={14} /></button>
            </div>
            <div className="clean-note"><Scissors size={18} /><div><strong>Clean footage by default</strong><span>No subtitles, watermark, forced B-roll, or visual effects in V1 exports.</span></div></div>
          </aside>
        </div>
        {sourceFile && <video className="metadata-probe" src={previewUrl} onLoadedMetadata={(event) => { const video = event.currentTarget; const duration = Math.round(video.duration); const width = video.videoWidth; const height = video.videoHeight; setSource((current) => current ? { ...current, duration: timecode(duration), resolution: width && height ? `${width} × ${height}` : "Resolution unavailable" } : current); }} />}
      </div>
    );
  }

  function renderAnalysis() {
    const stage = Math.min(stages.length - 1, Math.floor(analysisProgress / (100 / stages.length)));
    return (
      <div className="page analysis-page">
        <div className="page-heading"><div><div className="eyebrow">PROJECT · ANALYSIS</div><h1>Finding the moments that matter.</h1><p>This is a simulated analysis in the interactive prototype. No media is uploaded or processed.</p></div><span className="demo-label"><span className="demo-dot" /> Demo workflow</span></div>
        <div className="analysis-card panel">
          <div className="analysis-source"><div className="analysis-thumb"><img src={previewUrl || previewImage} alt="Source video preview" /></div><div className="analysis-source-copy"><span className="soft-badge">LOCAL SOURCE</span><h2>{source?.title || projectTitle}</h2><p>{source?.duration || "05:43:21"} <i /> {source?.resolution || "Source details pending"}</p></div><button className="button button-quiet" onClick={cancelAnalysis}>Cancel</button></div>
          <div className="analysis-progress-row"><div><span className="eyebrow">CURRENT STAGE</span><h3>{stages[stage]}</h3></div><strong>{analysisProgress}%</strong></div>
          <div className="progress-track"><span style={{ width: `${analysisProgress}%` }} /></div>
          <div className="stage-list">{stages.map((label, index) => <div key={label} className={`stage-item ${index < stage ? "done" : index === stage ? "current" : ""}`}><span className="stage-icon">{index < stage ? <Check size={13} /> : index === stage ? <CircleNotch className="spin" size={14} /> : index + 1}</span><span>{label}</span></div>)}</div>
          <div className="analysis-foot"><div className="notice-line"><Info size={16} /> Timing estimates are omitted because a real media-analysis backend is not connected.</div><button className="text-button" onClick={() => { setAnalysisRunning(false); setScreen("review"); }}>View example candidates <ArrowRight size={15} /></button></div>
        </div>
      </div>
    );
  }

  function renderReview() {
    const sourceInfo = source || { title: projectTitle, duration: "05:43:21", resolution: "3840 × 2160 · 4K", type: "Local video · example project" };
    return (
      <div className="page review-page">
        <div className="breadcrumbs"><button onClick={() => changeScreen("projects")}>Projects</button><CaretRight size={14} /><span>{sourceInfo.title}</span></div>
        <div className="page-heading review-heading"><div><div className="eyebrow">CLIP LIBRARY · {sourceInfo.type.toUpperCase()}</div><h1>Review candidate clips</h1><p>Every suggestion stays tied to one continuous interval in the original source.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={() => { setScreen("create"); setSourceMode("file"); }}><ArrowLeft size={16} /> New source</button><button className="button button-primary" onClick={() => openExport()}><Export size={16} /> Export selected <span className="button-count">{selectedCandidates.length}</span></button></div></div>
        <div className="project-meta-strip"><span className="meta-project-icon"><FilmStrip size={18} /></span><div className="meta-name"><strong>{sourceInfo.title}</strong><span>Analysis complete · example results</span></div><span className="meta-divider" /><span className="meta-fact"><Clock size={15} /> {sourceInfo.duration}</span><span className="meta-fact"><FilmStrip size={15} /> Source {sourceInfo.resolution}</span><span className="meta-fact"><Scissors size={15} /> Continuous clips</span><span className="demo-chip">SIMULATED ANALYSIS</span></div>
        <div className="review-scopes" role="tablist" aria-label="Candidate status">{["Suggestions", "Accepted", "Rejected"].map((scope) => { const count = scope === "Rejected" ? candidates.filter((clip) => clipDecisions[clip.id] === "rejected").length : scope === "Accepted" ? candidates.filter((clip) => clipDecisions[clip.id] === "accepted").length : candidates.filter((clip) => clipDecisions[clip.id] !== "rejected").length; return <button key={scope} role="tab" aria-selected={reviewScope === scope} className={reviewScope === scope ? "active" : ""} onClick={() => setReviewScope(scope)}>{scope}<span>{count}</span></button>; })}</div>
        <div className="review-tools">
          <div className="review-count"><strong>{visibleCandidates.length}</strong><span>candidates</span></div>
          <div className="search-field"><MagnifyingGlass size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or transcript" /></div>
          <label className="select-wrap"><Funnel size={15} /><select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option>All categories</option>{[...new Set(candidates.map((clip) => clip.category))].map((category) => <option key={category}>{category}</option>)}</select><CaretDown size={14} /></label>
          <label className="select-wrap sort-wrap"><span>Sort</span><select aria-label="Sort candidates" value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option>Source time</option><option>Longest</option><option>Shortest</option><option>Priority</option></select><CaretDown size={14} /></label>
          <button className={`view-toggle ${!listView ? "active" : ""}`} aria-label="Grid view" onClick={() => setListView(false)}><SquaresFour size={17} /></button><button className={`view-toggle ${listView ? "active" : ""}`} aria-label="List view" onClick={() => setListView(true)}><List size={17} /></button>
          <button className="select-all-button" onClick={selectAll}>{visibleCandidates.every((clip) => selectedClips.has(clip.id)) ? "Clear selection" : "Select all"}</button>
        </div>
        <div className={`candidate-grid ${listView ? "list-mode" : ""}`}>
          {visibleCandidates.map((clip, index) => {
            const checked = selectedClips.has(clip.id);
            const decision = clipDecisions[clip.id] || "suggested";
            return (
              <article className={`candidate-card ${checked ? "selected" : ""} ${decision === "accepted" ? "accepted" : ""}`} key={clip.id}>
                <div className="candidate-thumb" role="button" tabIndex={0} onClick={() => openEditor(clip.id)} onKeyDown={(event) => { if (event.key === "Enter") openEditor(clip.id); }}>
                  <img src={previewImage} alt="Example frame from demonstration footage" style={{ objectPosition: `${34 + (index % 4) * 10}% center` }} />
                  <span className="duration-pill">{durationLabel(clip.duration)}</span>
                  <button className={`selection-toggle ${checked ? "checked" : ""}`} onClick={(event) => { event.stopPropagation(); toggleSelected(clip.id); }} aria-label={checked ? "Deselect clip" : "Select clip"}>{checked && <Check size={14} weight="bold" />}</button>
                  <button className="thumb-play" onClick={(event) => { event.stopPropagation(); setActiveClipId(clip.id); setPlaying(!playing); }} aria-label="Preview clip"><Play size={15} weight="fill" /></button>
                </div>
                <div className="candidate-copy">
                  <div className="candidate-title-row"><span className="category-dot" /><span className="category-label">{clip.category}</span><span className="candidate-number">{String(index + 1).padStart(2, "0")}</span></div>
                  <h3>{clip.title}</h3>
                  <div className="candidate-time"><span>{timecode(clip.start)}</span><ArrowRight size={13} /><span>{timecode(clip.end)}</span><i />{durationLabel(clip.duration)}</div>
                  <p className="candidate-transcript">“{clip.transcript}”</p>
                  <div className="candidate-reason"><Sparkle size={13} /> {clip.reason}</div>
                  <div className="candidate-actions"><button className="text-button" onClick={() => openEditor(clip.id)}>Edit clip <ArrowRight size={14} /></button><div className="decision-actions"><button className={decision === "accepted" ? "decision accepted" : "decision"} title="Accept suggestion" onClick={() => setClipDecisions((current) => ({ ...current, [clip.id]: decision === "accepted" ? "suggested" : "accepted" }))}><Check size={15} /></button><button className="decision" title="Reject suggestion" onClick={() => { setClipDecisions((current) => ({ ...current, [clip.id]: "rejected" })); setSelectedClips((previous) => { const next = new Set(previous); next.delete(clip.id); return next; }); }}><X size={15} /></button></div></div>
                </div>
              </article>
            );
          })}
          {visibleCandidates.length === 0 && <div className="empty-state panel"><MagnifyingGlass size={24} /><h3>No clips match this search</h3><p>Try another title, transcript phrase, or category.</p><button className="text-button" onClick={() => { setQuery(""); setCategoryFilter("All categories"); }}>Clear filters</button></div>}
        </div>
        <div className="library-footer"><span><Info size={15} /> Priority labels are recommendations, not predictions of performance.</span><button className="text-button" onClick={() => notify("Analysis rerun is simulated in this prototype.")}>Re-run analysis <ArrowClockwise size={15} /></button></div>
      </div>
    );
  }

  function renderEditor() {
    const previewStyle = { objectFit: activeEdit.fit === "Fit" ? "contain" : "cover", transform: `scale(${activeEdit.zoom / 100})`, objectPosition: `${activeEdit.x}% ${activeEdit.y}%` };
    const waveform = Array.from({ length: 72 }, (_, index) => 12 + ((index * 37 + 11) % 49));
    return (
      <div className="page editor-page">
        <div className="editor-header"><button className="icon-button back-button" onClick={() => setScreen("review")} aria-label="Back to clips"><ArrowLeft size={18} /></button><div className="editor-heading-copy"><div className="eyebrow">CLIP EDITOR · {timecode(activeClip.start)}–{timecode(activeClip.end)}</div><h1>{activeClip.title}</h1></div><span className="unsaved-indicator"><span /> Autosaved locally</span><button className="button button-secondary" onClick={undoEditor}><ArrowCounterClockwise size={16} /> Undo</button><button className="button button-secondary" onClick={redoEditor}><ArrowClockwise size={16} /> Redo</button><button className="button button-primary" onClick={saveEditor}>Save changes <Check size={16} /></button></div>
        <div className="editor-layout">
          <section className="editor-main">
            <div className={`preview-stage aspect-${activeEdit.aspect.replace(":", "-")}`}>
              {activeEdit.blur && <img className="preview-blur-fill" src={previewImage} alt="" />}
              <img src={previewImage} alt="Example frame from demonstration footage" style={previewStyle} />
              <span className="clean-preview-badge">EXAMPLE FRAME · DEMO</span>
              {activeEdit.aspect === "9:16" && <span className="frame-guide" />}
              <button className="full-screen-button" onClick={() => notify("Full-screen preview is not connected in this prototype.")} aria-label="Full screen"><ArrowsOut size={17} /></button>
              <div className="preview-controls"><button onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}</button><span>{durationLabel(Math.min(activeClip.duration, Math.round(activeClip.duration * 0.43)))}</span><span className="control-divider">/</span><span>{durationLabel(activeClip.duration)}</span><div className="player-spacer" /><button onClick={() => setClipEdit("audio", !activeEdit.audio)} aria-label="Toggle audio">{activeEdit.audio ? <SpeakerHigh size={17} /> : <SpeakerSlash size={17} />}</button><div className="player-volume" /><button onClick={() => notify("Preview fills the available canvas in this prototype.")} aria-label="Expand preview"><ArrowsOut size={16} /></button></div>
            </div>
            <div className="timeline-panel panel">
              <div className="timeline-topline"><div><strong>Source timeline</strong><span className="timeline-mode">Single continuous interval</span></div><div className="timeline-range">Original source&nbsp; <b>{timecode(activeEdit.start)} — {timecode(activeEdit.end)}</b></div></div>
              <div className="timeline-ruler"><span>{timecode(activeEdit.start)}</span><span>{timecode(activeEdit.start + Math.round(activeClip.duration * 0.25))}</span><span>{timecode(activeEdit.start + Math.round(activeClip.duration * 0.5))}</span><span>{timecode(activeEdit.start + Math.round(activeClip.duration * 0.75))}</span><span>{timecode(activeEdit.end)}</span></div>
              <div className="timeline-filmstrip"><img src={previewImage} alt="Timeline filmstrip from source video" /><img src={previewImage} alt="Timeline filmstrip from source video" /><img src={previewImage} alt="Timeline filmstrip from source video" /><img src={previewImage} alt="Timeline filmstrip from source video" /><div className="trim-region"><span className="trim-handle left" /><span className="trim-handle right" /><span className="playhead" /></div>{activeEdit.pauseRemoved && <span className="cut-marker" title="Removed pause · restorable" />}</div>
              <div className="waveform-row"><span className="waveform-label"><Waveform size={14} /> Audio activity</span><div className="waveform">{waveform.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><span className="cut-legend"><i /> Removed pause</span></div>
              <div className="timeline-bottom"><span>Source timecode · HH:MM:SS</span><div className="timeline-actions"><button onClick={() => notify("Timeline zoomed in.")}><Plus size={14} /></button><button onClick={() => notify("Timeline zoomed out.")}><Minus size={14} /></button><button onClick={() => setClipEdit("pauseRemoved", !activeEdit.pauseRemoved)}>{activeEdit.pauseRemoved ? "Restore removed pause" : "Mark pause removed"} <ArrowClockwise size={14} /></button></div></div>
            </div>
          </section>
          <aside className="inspector panel">
            <div className="inspector-head"><div><span className="eyebrow">CLIP INSPECTOR</span><strong>{activeClip.category} · {durationLabel(activeClip.duration)}</strong></div><button className="icon-button" onClick={() => notify("Clip options opened.")} aria-label="Clip menu"><SlidersHorizontal size={17} /></button></div>
            <div className="inspector-section"><div className="inspector-section-title"><strong>Trim & continuity</strong><span className="soft-badge">1 interval</span></div><div className="time-field-grid"><label><span>Start · source</span><input value={timecode(activeEdit.start)} onChange={(event) => { const parts = event.target.value.split(":").map(Number); if (parts.length === 3 && parts.every(Number.isFinite)) setClipEdit("start", parts[0] * 3600 + parts[1] * 60 + parts[2]); }} /></label><label><span>End · source</span><input value={timecode(activeEdit.end)} onChange={(event) => { const parts = event.target.value.split(":").map(Number); if (parts.length === 3 && parts.every(Number.isFinite)) setClipEdit("end", parts[0] * 3600 + parts[1] * 60 + parts[2]); }} /></label></div><div className="trim-summary"><Scissors size={15} /><span>{durationLabel(Math.max(0, activeEdit.end - activeEdit.start))} final clip · source continuity preserved</span></div><label className="field-label" htmlFor="pause-mode-editor">Pause reduction</label><select id="pause-mode-editor" value={pauseMode} onChange={(event) => setPauseMode(event.target.value)}><option>Off</option><option>Gentle</option><option>Balanced</option><option>Aggressive</option></select>{activeEdit.pauseRemoved && <button className="removed-interval" onClick={() => setClipEdit("pauseRemoved", false)}><span><i /> Removed pause · 00:19:03–00:19:05</span><span>Restore <ArrowClockwise size={13} /></span></button>}</div>
            <div className="inspector-section"><div className="inspector-section-title"><strong>Framing</strong><Crop size={16} /></div><div className="ratio-options">{["9:16", "16:9", "1:1", "Custom"].map((ratio) => <button key={ratio} className={activeEdit.aspect === ratio ? "active" : ""} onClick={() => setClipEdit("aspect", ratio)}>{ratio}</button>)}</div>{activeEdit.aspect === "Custom" && <div className="custom-size-fields"><label>Width<input type="number" min="1" value={activeEdit.customW} onChange={(event) => setClipEdit("customW", Number(event.target.value))} /></label><span>×</span><label>Height<input type="number" min="1" value={activeEdit.customH} onChange={(event) => setClipEdit("customH", Number(event.target.value))} /></label></div>}<label className="range-label"><span>Zoom <b>{activeEdit.zoom}%</b></span><input type="range" min="70" max="180" value={activeEdit.zoom} onChange={(event) => setClipEdit("zoom", Number(event.target.value))} /></label><label className="range-label"><span>Horizontal position <b>{activeEdit.x}%</b></span><input type="range" min="0" max="100" value={activeEdit.x} onChange={(event) => setClipEdit("x", Number(event.target.value))} /></label><label className="range-label"><span>Vertical position <b>{activeEdit.y}%</b></span><input type="range" min="0" max="100" value={activeEdit.y} onChange={(event) => setClipEdit("y", Number(event.target.value))} /></label><div className="fit-options"><button className={activeEdit.fit === "Fit" ? "active" : ""} onClick={() => setClipEdit("fit", "Fit")}>Fit</button><button className={activeEdit.fit === "Fill" ? "active" : ""} onClick={() => setClipEdit("fit", "Fill")}>Fill</button><button className={activeEdit.blur ? "active" : ""} onClick={() => setClipEdit("blur", !activeEdit.blur)}>Blur background</button></div></div>
            <div className="inspector-section audio-section"><div><strong>Original audio</strong><small>Keep source sound in this clip</small></div><button className={`toggle ${activeEdit.audio ? "on" : ""}`} onClick={() => setClipEdit("audio", !activeEdit.audio)} aria-label="Toggle original audio"><span /></button></div>
            <div className="inspector-hint"><Info size={15} /> Edits here apply only to this clip.</div>
          </aside>
        </div>
      </div>
    );
  }

  function renderLive() {
    return (
      <div className="page live-page">
        <div className="page-heading live-heading"><div><div className="eyebrow">LIVE INPUT · AUTHORISED SOURCES</div><h1>Live Monitor</h1><p>Capture and analysis are tracked separately. A short buffer is used for recent moments.</p></div><div className={`connection-state ${liveConnected ? "connected" : ""}`}><span />{liveConnected ? "Demo input connected" : "Not connected"}</div></div>
        <div className="live-layout">
          <section className="live-main">
            <div className={`live-preview panel ${liveConnected ? "connected" : ""}`}>{liveConnected ? <><img src={previewImage} alt="Simulated live source preview" /><div className="demo-overlay"><span className="demo-dot" /> SIMULATED INPUT · NO CAPTURE</div><div className="live-preview-caption"><strong>Creator Studio · Demo input</strong><span>Preview sample only</span></div></> : <div className="live-empty"><span className="live-icon"><Radio size={30} /></span><h2>Connect an authorised input to preview</h2><p>Use a direct OBS / RTMP input when available. Platform access and permissions still apply.</p></div>}</div>
            <div className="live-connect-row"><div className="input-source-select"><VideoCamera size={17} /><select aria-label="Input source"><option>OBS / RTMP direct input</option><option>Authorised encoder input</option></select><CaretDown size={15} /></div><button className={`button ${liveConnected ? "button-secondary" : "button-primary"}`} onClick={() => liveConnected ? setLiveConnected(false) : connectDemoInput()}>{liveConnected ? <X size={16} /> : <Radio size={16} />}{liveConnected ? "Disconnect demo" : "Connect input"}</button><button className="button button-secondary" disabled={!liveConnected} onClick={saveLastSeconds}><Scissors size={16} /> Save last 30 seconds</button></div>
            <div className="source-policy"><Info size={17} /><span><strong>Supported direct input:</strong> OBS / RTMP from an authorised encoder. This demo does not ingest streams. <strong>Unsupported sources:</strong> unauthorised third-party live feeds, DRM, or access-controlled video.</span></div>
            <section className="event-list-section"><div className="section-heading-row"><div><h2>Recent candidate events</h2><p>Potential moments from the rolling input</p></div><span className="soft-badge">{liveEvents.length} example events</span></div><div className="live-events">{liveEvents.map((event, index) => <article className="live-event" key={`${event.time}-${index}`}><div className="event-thumb"><img src={previewImage} alt="Example event thumbnail" style={{ objectPosition: `${28 + index * 17}% center` }} /><Play size={14} weight="fill" /></div><span className="event-time">{event.time}</span><div className="event-copy"><strong>{event.title}</strong><span>“{event.excerpt}”</span></div><span className="event-duration">{event.duration}</span><button className="text-button" onClick={() => { setActiveClipId("clip-1"); setScreen("editor"); }}>Review <ArrowRight size={14} /></button></article>)}</div></section>
          </section>
          <aside className="live-inspector">
            <div className="panel live-status-panel"><div className="panel-heading compact"><div><div className="eyebrow">INPUT STATUS</div><h2>Capture & analysis</h2></div><span className={`status-pill ${liveConnected ? "warm" : ""}`}><i />{liveConnected ? "DEMO" : "IDLE"}</span></div><div className="status-row"><span className="status-icon"><VideoCamera size={18} /></span><div><strong>Capture</strong><span>{liveConnected ? "Simulated connection" : "Not connected"}</span></div><span className={`status-indicator ${liveConnected ? "on" : ""}`} /></div><div className="status-row"><span className="status-icon"><Sparkle size={18} /></span><div><strong>AI analysis</strong><span>{liveConnected ? "Demo analysis active" : "Waiting for input"}</span></div><span className={`status-indicator ${liveConnected ? "on" : ""}`} /></div><div className="status-explainer">If analysis falls behind, capture remains independent and keeps the authorised input state visible.</div></div>
            <div className="panel buffer-panel"><div className="panel-heading compact"><div><div className="eyebrow">TEMPORARY MEDIA</div><h2>Rolling buffer</h2></div><HardDrives size={18} /></div><p>Short video chunks support review and quick saves. No permanent full-stream archive by default.</p><label className="field-label" htmlFor="buffer-limit">Buffer cap</label><select id="buffer-limit" value={bufferLimit} onChange={(event) => setBufferLimit(event.target.value)}><option>1 GB</option><option>2 GB</option><option>5 GB</option><option>10 GB</option></select><div className="buffer-meter"><div className="meter-label"><span>Prototype buffer use</span><span>{liveConnected ? "Demo" : "Idle"}</span></div><div className="meter-track"><span style={{ width: liveConnected ? "35%" : "0%" }} /></div><small>Actual storage is unavailable in this prototype.</small></div></div>
            <div className="panel processing-panel"><div className="panel-heading compact"><div><div className="eyebrow">QUEUE</div><h2>Processing</h2></div><span className="queue-count">{liveConnected ? "1" : "0"}</span></div>{liveConnected ? <div className="processing-item"><CircleNotch className="spin" size={16} /><div><strong>Checking new moments</strong><span>Demo state · temporary analysis</span></div></div> : <div className="queue-empty"><FilmStrip size={21} /><strong>No active queue</strong><span>Connect an input to begin monitoring.</span></div>}</div>
          </aside>
        </div>
      </div>
    );
  }

  function renderProjects() {
    const projects = projectEntries;
    return (
      <div className="page projects-page">
        <div className="page-heading"><div><div className="eyebrow">WORKSPACE · LIBRARY</div><h1>Your projects</h1><p>Pick up where you left off. Project details stay separate from final exports.</p></div><button className="button button-primary" onClick={() => changeScreen("create")}><Plus size={17} /> New project</button></div>
        <div className="projects-summary"><div><span>PROJECTS</span><strong>03</strong></div><div><span>CLIPS REVIEWED</span><strong>60</strong></div><div><span>EXPORTED CLIPS</span><strong>10</strong></div><div className="summary-note"><Info size={16} /><span>Example project data · your local files are not scanned.</span></div></div>
        <div className="projects-toolbar"><strong>Recent projects</strong><button className="button button-quiet" onClick={() => notify("Projects are sorted by recent activity.")}><SlidersHorizontal size={15} /> Recent <CaretDown size={14} /></button></div>
        <div className="project-list">{projects.map((project, index) => <article className="project-row" key={project.title}><div className="project-preview"><img src={project.image} alt="Example project preview" style={{ objectPosition: `${35 + index * 14}% center` }} /><span><FilmStrip size={15} /> {project.candidates} clips</span></div><div className="project-info"><span className="project-state"><i className={index === 1 ? "success" : ""} />{project.state}</span><h2>{project.title}</h2><p>{project.source}</p><div className="project-details"><span>{project.date}</span><i /> <span>{project.exports} exported</span></div></div><div className="project-actions"><button className="button button-secondary" onClick={() => { setProjectTitle(project.title); setDemoProject(true); setSource({ title: project.title, duration: "05:43:21", resolution: index === 2 ? "1920 × 1080" : "3840 × 2160 · 4K", type: "Local video · example project" }); setScreen("review"); }}>Open project <ArrowRight size={15} /></button><button className="icon-button" aria-label="Open output folder" onClick={() => notify("The output-folder link is a prototype interaction.")}><FolderOpen size={17} /></button><button className="icon-button danger-hover" aria-label="Delete project" onClick={() => setModal({ title: "Delete project details?", body: "This removes the project entry from the prototype. Final exported clips are kept, and original media is never removed.", confirmLabel: "Delete project", onConfirm: () => { setProjectEntries((entries) => entries.filter((entry) => entry.title !== project.title)); setModal(null); notify("Project details removed in this demo. Exports are unchanged."); } })}><Trash size={17} /></button></div></article>)}</div>
        <div className="project-footnote"><Info size={15} /> Deleting project details never silently deletes final exports or the original source file.</div>
      </div>
    );
  }

  function renderExport() {
    const doneCount = Object.values(exportRun.statuses).filter((status) => status === "completed").length;
    const failedCount = Object.values(exportRun.statuses).filter((status) => status === "failed").length + (includeFailedDemo ? 1 : 0);
    return (
      <div className="page export-page">
        <div className="breadcrumbs"><button onClick={() => setScreen("review")}>Clip library</button><CaretRight size={14} /><span>Batch export</span></div>
        <div className="page-heading"><div><div className="eyebrow">CLEAN EXPORT · SEQUENTIAL QUEUE</div><h1>Ready when you are.</h1><p>Export clean footage for After Effects. Clips will process one at a time.</p></div><span className="export-clean-badge"><CheckCircle size={16} /> Clean export</span></div>
        <div className="export-layout">
          <section className="queue-panel panel"><div className="queue-header"><div><h2>Export queue <span>{exportIds.length}</span></h2><p>Selected clips · individual trims and framing are preserved</p></div><div className="queue-controls">{exportRun.running && <><button className="button button-secondary" onClick={toggleExportPause}>{exportRun.paused ? <Play size={15} /> : <Pause size={15} />}{exportRun.paused ? "Resume queue" : "Pause queue"}</button><button className="button button-quiet" onClick={cancelCurrentExport}>Cancel current</button></>}</div></div><div className="queue-rows">{exportIds.map((id, index) => { const clip = candidates.find((candidate) => candidate.id === id); const status = exportRun.statuses[id] || "pending"; const current = exportRun.index === index; return <div className={`queue-row ${status}`} key={id}><div className="queue-thumb"><img src={previewImage} alt="Clip preview" style={{ objectPosition: `${34 + (index % 4) * 10}% center` }} /></div><div className="queue-clip-info"><strong>{clip?.title || "Candidate clip"}</strong><span>{timecode(clip?.start || 0)}–{timecode(clip?.end || 0)} · {durationLabel(clip?.duration || 0)}</span></div><div className="queue-format"><span>{exportResolution} · {exportCodec.split(" · ")[0]}</span><small>{exportQuality}</small></div><div className={`queue-status ${status}`}><i />{status === "processing" ? "Processing" : status === "completed" ? "Completed" : status === "cancelled" ? "Cancelled" : status === "failed" ? "Failed" : "Queued"}</div>{status === "processing" ? <div className="queue-progress"><div><span style={{ width: `${current ? exportRun.progress : 0}%` }} /></div><small>{current ? exportRun.progress : 0}%</small></div> : status === "completed" ? <CheckCircle className="queue-done-icon" size={18} /> : <span className="queue-wait-icon">{String(index + 1).padStart(2, "0")}</span>}</div>; })}
          {includeFailedDemo && <div className="queue-row failed"><div className="queue-thumb"><img src={previewImage} alt="Clip preview" /></div><div className="queue-clip-info"><strong>Demo failed export</strong><span>Destination unavailable · example state</span></div><div className="queue-format"><span>{exportResolution} · MP4</span><small>{exportQuality}</small></div><div className="queue-status failed"><i />Failed</div><button className="button button-secondary retry-button" onClick={retryFailed}><ArrowClockwise size={14} /> Retry</button></div>}
          {exportIds.length === 0 && <div className="empty-state"><FilmStrip size={25} /><h3>No clips in the queue</h3><p>Return to the library and select clips to export.</p></div>}</div><div className="queue-bottom"><span><Info size={15} /> No subtitles, watermark, forced B-roll, or visual effects are included.</span><span>{doneCount} of {exportIds.length} complete</span></div></section>
          <aside className="export-options panel"><div className="panel-heading compact"><div><div className="eyebrow">EXPORT SETTINGS</div><h2>One preset for this batch</h2></div><SlidersHorizontal size={17} /></div><label className="field-label" htmlFor="export-resolution">Resolution</label><select id="export-resolution" value={exportResolution} onChange={(event) => setExportResolution(event.target.value)}><option>720p</option><option>1080p</option><option>1440p</option><option>2160p · 4K</option></select><div className="source-export-callout"><span><strong>Source</strong><small>{source?.resolution || "3840 × 2160 · example project"}</small></span><ArrowRight size={14} /><span><strong>Export</strong><small>{exportResolution}</small></span></div><label className="field-label" htmlFor="codec">Format</label><select id="codec" value={exportCodec} onChange={(event) => setExportCodec(event.target.value)}><option>MP4 · H.264</option><option>MP4 · HEVC / H.265</option></select><label className="field-label" htmlFor="quality-preset">Quality preset</label><select id="quality-preset" value={exportQuality} onChange={(event) => setExportQuality(event.target.value)}><option>High Quality</option><option>Balanced</option><option>Smaller File</option></select><label className="field-label" htmlFor="output-folder">Output folder</label><div className="folder-input"><Folder size={16} /><input id="output-folder" value={outputFolder} onChange={(event) => setOutputFolder(event.target.value)} /><button aria-label="Choose folder" onClick={() => notify("Folder picker is simulated in this prototype.")}><FolderOpen size={16} /></button></div><button className={`toggle-row ${preserveFps ? "selected" : ""}`} onClick={() => setPreserveFps(!preserveFps)}><span className={`checkbox ${preserveFps ? "checked" : ""}`}>{preserveFps && <Check size={12} />}</span><span><strong>Preserve source frame rate</strong><small>Recommended default</small></span></button><div className="export-privacy"><CheckCircle size={16} /><span>Clean export · ready for After Effects</span></div><div className="export-actions"><button className="button button-primary button-large" onClick={startExport} disabled={exportRun.running || exportIds.length === 0}><DownloadSimple size={17} />{exportRun.running ? "Exporting…" : doneCount === exportIds.length && doneCount > 0 ? "Export again" : "Start export"}</button><button className="text-button" onClick={() => setIncludeFailedDemo(!includeFailedDemo)}>{includeFailedDemo ? "Hide demo failure state" : "Show retry example"}</button></div></aside>
        </div>
        <div className="finalise-bar"><div><span className="finalise-icon"><HardDrives size={17} /></span><div><strong>{tempCleaned ? "Cleanup step finalised" : "Finalise and clean temporary media"}</strong><span>Available after this batch completes. Exports and originals are preserved.</span></div></div><button className="button button-secondary" onClick={confirmCleanup} disabled={tempCleaned || doneCount === 0 || doneCount < exportIds.length}><Trash size={15} />{tempCleaned ? "Finalised" : "Finalise & clean"}</button></div>
        {failedCount > 0 && <div className="inline-alert"><WarningCircle size={17} /> One export failed. Retry is available in the queue.</div>}
      </div>
    );
  }

  function renderSettings() {
    return (
      <div className="page settings-page">
        <div className="page-heading"><div><div className="eyebrow">PREFERENCES · LOCAL DEVICE</div><h1>Settings</h1><p>Keep the common choices close. Advanced device details stay out of the main workflow.</p></div><span className="demo-label"><span className="demo-dot" /> Preferences preview only</span></div>
        <div className="settings-layout">
          <nav className="settings-nav"><a className="active" href="#general"><House size={16} /> General</a><a href="#processing"><Cpu size={16} /> Processing</a><a href="#export-preferences"><Export size={16} /> Export</a><a href="#storage"><HardDrives size={16} /> Storage</a><a href="#diagnostics"><Info size={16} /> Diagnostics</a></nav>
          <div className="settings-content">
            <section className="settings-group panel" id="general"><div className="settings-group-heading"><div><h2>General</h2><p>Folders and application behavior</p></div><House size={18} /></div><label className="settings-row"><span><strong>Default output folder</strong><small>Where clean exports are saved</small></span><div className="settings-value"><span>{outputFolder}</span><button className="icon-button" onClick={() => notify("Folder picker is simulated.")}><FolderOpen size={16} /></button></div></label><label className="settings-row"><span><strong>Theme</strong><small>Choose the app appearance</small></span><select defaultValue="Dark"><option>Dark</option><option>System</option><option>Light</option></select></label><label className="settings-row"><span><strong>Autosave project edits</strong><small>Keep clip changes recoverable</small></span><button className={`toggle ${settingsToggles.autosave ? "on" : ""}`} onClick={() => toggleSetting("autosave")}><span /></button></label></section>
            <section className="settings-group panel" id="processing"><div className="settings-group-heading"><div><h2>Processing</h2><p>AI inference, decoding, and encoding can use separate devices.</p></div><Cpu size={18} /></div><label className="settings-row"><span><strong>Prefer NVIDIA for video encoding</strong><small>Only used when a compatible encoder is detected</small></span><button className={`toggle ${settingsToggles.nvidia ? "on" : ""}`} onClick={() => toggleSetting("nvidia")}><span /></button></label><label className="settings-row"><span><strong>CPU fallback</strong><small>Keep the workflow available without GPU support</small></span><button className={`toggle ${settingsToggles.cpuFallback ? "on" : ""}`} onClick={() => toggleSetting("cpuFallback")}><span /></button></label><label className="settings-row"><span><strong>Sequential processing</strong><small>One clip at a time to limit memory use</small></span><button className={`toggle ${settingsToggles.sequential ? "on" : ""}`} onClick={() => toggleSetting("sequential")}><span /></button></label><div className="settings-note"><Info size={15} /> Device detection and performance readings are not connected in this prototype.</div></section>
            <section className="settings-group panel" id="export-preferences"><div className="settings-group-heading"><div><h2>Export defaults</h2><p>Applied to new batches, with per-clip framing preserved.</p></div><Export size={18} /></div><label className="settings-row"><span><strong>Default resolution</strong><small>Can be changed for each batch</small></span><select value={exportResolution} onChange={(event) => setExportResolution(event.target.value)}><option>720p</option><option>1080p</option><option>1440p</option><option>2160p · 4K</option></select></label><label className="settings-row"><span><strong>Default format</strong><small>MP4 H.264 is broadly compatible</small></span><select value={exportCodec} onChange={(event) => setExportCodec(event.target.value)}><option>MP4 · H.264</option><option>MP4 · HEVC / H.265</option></select></label><label className="settings-row"><span><strong>Preserve source frame rate</strong><small>Do not convert 30 fps to 60 fps silently</small></span><button className={`toggle ${settingsToggles.sourceFps ? "on" : ""}`} onClick={() => toggleSetting("sourceFps")}><span /></button></label></section>
            <section className="settings-group panel" id="storage"><div className="settings-group-heading"><div><h2>Storage</h2><p>Short-lived working media with a configurable cap.</p></div><HardDrives size={18} /></div><label className="settings-row"><span><strong>Live buffer limit</strong><small>Used for authorised rolling live input</small></span><select value={bufferLimit} onChange={(event) => setBufferLimit(event.target.value)}><option>1 GB</option><option>2 GB</option><option>5 GB</option><option>10 GB</option></select></label><label className="settings-row"><span><strong>Automatic cleanup after finalisation</strong><small>Remove disposable chunks and previews once exports are ready</small></span><button className={`toggle ${settingsToggles.cleanup ? "on" : ""}`} onClick={() => toggleSetting("cleanup")}><span /></button></label><div className="storage-settings-footer"><div><span>Current temporary media use</span><strong>Unavailable in prototype</strong></div><button className="button button-secondary" onClick={() => notify("No temporary cache is stored by this prototype.")}><Trash size={15} /> Clear temporary cache</button></div></section>
            <section className="settings-group panel" id="diagnostics"><div className="settings-group-heading"><div><h2>Diagnostics</h2><p>Honest availability checks, shown per processing task.</p></div><Info size={18} /></div><div className="diagnostic-row"><div><strong>FFmpeg / FFprobe</strong><span>Not checked</span></div><span className="diagnostic-badge neutral">NOT DETECTED</span></div><div className="diagnostic-row"><div><strong>AI inference device</strong><span>Local adapter not connected</span></div><span className="diagnostic-badge neutral">UNKNOWN</span></div><div className="diagnostic-row"><div><strong>Video encoder / NVENC</strong><span>Encoder test not run</span></div><span className="diagnostic-badge neutral">UNKNOWN</span></div><button className="text-button" onClick={() => notify("Diagnostic checks are not connected in this prototype.")}>Run availability checks <ArrowRight size={14} /></button></section>
          </div>
        </div>
      </div>
    );
  }

  const currentTitle = ({ create: "Create", live: "Live Monitor", projects: "Projects", settings: "Settings", review: "Clip library", editor: "Clip editor", export: "Batch export", analysis: "Analysis" })[screen] || "Create";

  return (
    <div className="desktop-app">
      <div className="window-bar"><div className="window-brand"><span className="brand-mark"><Scissors size={16} weight="bold" /></span><span>Cosmic <b>Cutz</b></span></div><span className="window-caption">AI video clipping studio</span><div className="window-controls"><button aria-label="Minimise"><Minus size={13} /></button><button aria-label="Maximise"><span /></button><button aria-label="Close"><X size={15} /></button></div></div>
      <div className="app-frame">
        <aside className="sidebar">
          <button className="brand-lockup" onClick={() => changeScreen("create")}><span className="brand-mark large"><Scissors size={20} weight="bold" /></span><span className="brand-name">Cosmic <b>Cutz</b><small>AI VIDEO CLIPPING STUDIO</small></span></button>
          <div className="nav-section-label">WORKSPACE</div>
          <nav className="main-nav">{navItems.map(({ id, label, Icon }) => <button key={id} className={`nav-item ${screen === id ? "active" : ""}`} onClick={() => changeScreen(id)}><Icon size={19} weight={screen === id ? "fill" : "regular"} /><span>{label}</span>{id === "live" && liveConnected && <i className="live-nav-indicator" />}</button>)}</nav>
          <div className="sidebar-bottom"><div className="sidebar-divider" /><div className="local-status"><span className="status-orb" /><div><strong>Local-first workflow</strong><span>Prototype · no media upload</span></div></div><div className="sidebar-help"><span className="help-icon"><Info size={16} /></span><span>Need a hand?<small>How Cosmic Cutz works</small></span><CaretRight size={15} /></div></div>
        </aside>
        <div className="workspace">
          <header className="topbar"><div className="topbar-page"><span className="topbar-product">COSMIC CUTZ</span><CaretRight size={13} /><span>{currentTitle}</span></div><div className="topbar-tools"><span className="processing-ready"><i /> Demo ready</span><span className="topbar-divider" /><div className="disk-status"><HardDrives size={15} /><span>Storage status unavailable</span></div><div className="notification-wrap"><button className={`top-icon ${notificationsOpen ? "active" : ""}`} onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Notifications"><Bell size={17} /><i /></button>{notificationsOpen && <div className="notification-popover"><strong>Notifications</strong><p>No new notifications.</p><span>Prototype · backend status not connected</span></div>}</div><span className="user-avatar">CC</span></div></header>
          <main className="workspace-scroll" key={screen}>
            {screen === "create" && renderCreate()}
            {screen === "analysis" && renderAnalysis()}
            {screen === "review" && renderReview()}
            {screen === "editor" && renderEditor()}
            {screen === "live" && renderLive()}
            {screen === "projects" && renderProjects()}
            {screen === "export" && renderExport()}
            {screen === "settings" && renderSettings()}
          </main>
        </div>
      </div>
      {toast && <div className="toast"><CheckCircle size={17} />{toast}<button onClick={() => setToast("")} aria-label="Dismiss"><X size={15} /></button></div>}
      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setModal(null)} aria-label="Close"><X size={17} /></button><span className="modal-icon"><WarningCircle size={23} /></span><h2 id="modal-title">{modal.title}</h2><p>{modal.body}</p><div className="modal-actions"><button className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={modal.onConfirm}>{modal.confirmLabel}</button></div></div></div>}
    </div>
  );
}

export { App };
