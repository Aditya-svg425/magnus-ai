export function parseCreatedAt(createdAt) {
  if (!createdAt || typeof createdAt !== "string") return null;
  const match = createdAt
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  return new Date(year, month, day, hour, minute);
}

export function getDateGroupLabel(createdAt) {
  const dt = parseCreatedAt(createdAt);
  if (!dt) return "EARLIER";
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemDayStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((todayStart - itemDayStart) / 86400000);
  if (diffDays === 0) return "TODAY";
  if (diffDays === 1) return "YESTERDAY";
  return "EARLIER";
}

export function getDateKey(createdAt) {
  const dt = createdAt ? parseCreatedAt(createdAt) : new Date();
  if (!dt) return "unknown";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function formatThreadSeparatorLabel(createdAt) {
  const dt = createdAt ? parseCreatedAt(createdAt) : new Date();
  if (!dt) return "TODAY";
  const group = createdAt ? getDateGroupLabel(createdAt) : "TODAY";
  const timeStr = dt.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (group === "TODAY" || group === "YESTERDAY") {
    return `${group} · ${timeStr}`;
  }
  const dateStr = dt
    .toLocaleDateString([], { month: "short", day: "numeric" })
    .toUpperCase();
  return `${dateStr} · ${timeStr}`;
}

export function groupHistoryByDate(items) {
  const groups = { TODAY: [], YESTERDAY: [], EARLIER: [] };
  for (const item of items) {
    const label = getDateGroupLabel(item.created_at);
    groups[label].push(item);
  }
  return ["TODAY", "YESTERDAY", "EARLIER"]
    .filter((label) => groups[label].length > 0)
    .map((label) => ({ label, items: groups[label] }));
}
