const API = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    const message = body?.detail || body?.error || `The local engine returned ${response.status}.`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }
  return body;
}

const json = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  health: () => request("/health"),
  diagnostics: () => request("/diagnostics"),
  systemMetrics: () => request("/system/metrics"),
  settings: () => request("/settings"),
  saveSettings: (body) => request("/settings", json("PUT", body)),
  clearCache: () => request("/settings/clear-cache", { method: "POST" }),
  browseFolder: () => request("/settings/browse-folder", { method: "POST" }),
  projects: async () => (await request("/projects")).projects,
  project: (id) => request(`/projects/${encodeURIComponent(id)}`),
  importFile: async (file, title = "") => {
    const body = new FormData();
    body.set("file", file);
    body.set("project_title", title);
    return request("/projects/import", { method: "POST", body });
  },
  importUrl: (url, authorized) => request("/projects/from-url", json("POST", { url, authorized })),
  analyse: (projectId, options) => request(`/projects/${projectId}/analyse`, json("POST", options)),
  job: async (id) => (await request(`/jobs/${id}`)).job,
  cancelJob: (id) => request(`/jobs/${id}/cancel`, { method: "POST" }),
  createClip: async (projectId, body) => (await request(`/projects/${projectId}/clips`, json("POST", body))).clip,
  updateClip: async (projectId, clipId, edit) => (await request(`/projects/${projectId}/clips/${clipId}`, json("PUT", edit))).clip,
  decideClip: (projectId, clipId, decision) => request(`/projects/${projectId}/clips/${clipId}/decision`, json("POST", { decision })),
  deleteProject: (id) => request(`/projects/${id}?confirm=true`, { method: "DELETE" }),
  cleanup: (id) => request(`/projects/${id}/cleanup?confirm=true`, { method: "POST" }),
  exports: async (projectId) => (await request(`/exports${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ""}`)).exports,
  startExport: async (options) => (await request("/exports", json("POST", options))).job,
  pauseExport: (id) => request(`/exports/${id}/pause`, { method: "POST" }),
  resumeExport: (id) => request(`/exports/${id}/resume`, { method: "POST" }),
  cancelExport: (id) => request(`/exports/${id}/cancel`, { method: "POST" }),
  retryExport: async (id) => (await request(`/exports/${id}/retry`, { method: "POST" })).job,
  openOutput: (path) => request("/exports/open-folder", json("POST", path ? { path } : {})),
  live: async () => (await request("/live")).session,
  startLive: async (body) => (await request("/live/start", json("POST", body))).session,
  stopLive: async (id) => (await request(`/live/${id}/stop`, { method: "POST" })).session,
  saveLiveEvent: async (sessionId, eventId) => request(`/live/${sessionId}/events/${eventId}/save`, { method: "POST" }),
  dismissLiveEvent: (sessionId, eventId) => request(`/live/${sessionId}/events/${eventId}?confirm=true`, { method: "DELETE" }),
};

