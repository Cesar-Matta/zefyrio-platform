// One short message at the bottom of the screen that says how an action ended.
export interface ToastMessage { id: number; text: string; tone: 'ok' | 'error' }

let current: ToastMessage | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: ToastMessage | null) {
  current = next;
  listeners.forEach((l) => l());
}

export function toast(text: string, tone: ToastMessage['tone'] = 'ok'): void {
  clearTimeout(timer);
  set({ id: nextId++, text, tone });
  timer = setTimeout(() => set(null), tone === 'error' ? 7000 : 4000);
}

export const toastStore = {
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  get: () => current,
};
