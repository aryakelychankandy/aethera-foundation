import { useSyncExternalStore } from 'react';

let toasts = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function toast(message, kind = 'ok') {
  const t = { id: Math.random().toString(36).slice(2), message, kind };
  toasts = [...toasts, t];
  emit();
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== t.id); emit(); }, kind === 'bad' ? 6000 : 3200);
}

export const useToasts = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => toasts);

/** Run an action, toast any error message it throws, return true on success. */
export async function attempt(fn, okMessage) {
  try {
    await fn();
    if (okMessage) toast(okMessage);
    return true;
  } catch (e) {
    toast(e.message || 'Something went wrong. Try again.', 'bad');
    return false;
  }
}
