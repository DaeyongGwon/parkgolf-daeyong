/** 자동 저장 / 복원 — localStorage 기반 (외부 서버 불필요) */
const KEY = "park-golf-app::v2";

export interface PersistShape {
  settings?: unknown;
  participants?: unknown;
  result?: unknown;
  step?: number;
}

export function saveAll(data: PersistShape) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* quota exceeded etc — ignore */
  }
}

export function loadAll(): PersistShape | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistShape;
  } catch {
    return null;
  }
}

export function clearAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
