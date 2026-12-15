const maxAgeMs = 30 * 60 * 1000;
const storageKey = (userId, stage) => `sipkita.extension-readiness.v1:${userId}:${stage}`;

export function readExtensionReadiness(userId, stage) {
  if (!userId) return null;
  try {
    const snapshot = JSON.parse(sessionStorage.getItem(storageKey(userId, stage)));
    if (!snapshot || !Number.isFinite(snapshot.savedAt) || Date.now() - snapshot.savedAt >= maxAgeMs) return null;
    const { lanes } = snapshot;
    const valid = ['LANJUT', 'BARU'].every((choice) => typeof lanes?.[choice]?.ready === 'boolean' &&
      Array.isArray(lanes[choice].checks) && lanes[choice].checks.every((check) =>
        typeof check?.label === 'string' && typeof check.ok === 'boolean'));
    return valid ? lanes : null;
  } catch {
    return null;
  }
}

export function saveExtensionReadiness(userId, stage, lanes) {
  if (!userId) return;
  try {
    sessionStorage.setItem(storageKey(userId, stage), JSON.stringify({ savedAt: Date.now(), lanes }));
  } catch {
    // Jika penyimpanan dibatasi, kartu tetap memakai hasil pemeriksaan server.
  }
}
