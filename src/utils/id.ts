export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  const randomPart = Math.random().toString(36).substring(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
