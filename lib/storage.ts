// Everything the user enters stays on their device (localStorage). Safe if storage is blocked.
const PREFIX = "vaakin:";

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

// For THIS browser tab only (sessionStorage): where the person was (sample mode, which tab), so a reload
// (e.g. the phone closed the tab in the background while a job site was open) brings them back to the same
// place. Forgotten when the tab is closed, so nothing here is kept for good.
export function loadTab<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveTab(key: string, value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* blocked: a reload simply starts from the usual first screen */
  }
}

export function clearAll() {
  for (const store of [() => localStorage, () => sessionStorage]) {
    try {
      const s = store();
      Object.keys(s).filter((k) => k.startsWith(PREFIX)).forEach((k) => s.removeItem(k));
    } catch {
      /* ignore */
    }
  }
}
