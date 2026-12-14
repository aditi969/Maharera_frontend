const FIXED_STATUS_COLORS: Record<string, string> = {
  active: "#2563EB",
  completed: "#16A34A",
  lapsed: "#D97706",
  "de-registered": "#DC2626",
  revoked: "#B91C1C",
  unknown: "#6B7280",
};

export function getStatusColor(status: string): string {
  const normalized = status.trim().toLowerCase();
  const knownColor = FIXED_STATUS_COLORS[normalized];
  if (knownColor) return knownColor;

  let hash = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) >>> 0;
  }
  return `hsl(${hash % 360} 62% 42%)`;
}
