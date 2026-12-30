const rawBase = (import.meta.env.VITE_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
const API_BASE =
  rawBase && !/^https?:\/\//i.test(rawBase) ? `https://${rawBase}` : rawBase;

/**
 * Perform a JSON fetch against the FastAPI backend and surface FastAPI error details.
 */
async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export function fetchHealth() {
  return requestJson("/api/health");
}

export function fetchProfiles() {
  return requestJson("/api/profiles");
}

export function fetchProfile(userId) {
  return requestJson(`/api/profile/${encodeURIComponent(userId)}`);
}

export function saveProfile(payload) {
  return requestJson("/api/profile", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function askQuestion(payload) {
  return requestJson("/api/ask", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchHistory(userId, limit = 30) {
  const params = new URLSearchParams({
    user_id: String(userId),
    limit: String(limit),
  });
  return requestJson(`/api/history?${params.toString()}`);
}

export function deleteHistoryItem(itemId) {
  return requestJson(`/api/history/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
  });
}

export function clearHistory(userId) {
  const params =
    userId !== undefined && userId !== null
      ? `?user_id=${encodeURIComponent(userId)}`
      : "";
  return requestJson(`/api/history${params}`, {
    method: "DELETE",
  });
}
