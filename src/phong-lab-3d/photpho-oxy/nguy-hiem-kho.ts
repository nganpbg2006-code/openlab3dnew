/**
 * Danger store cho thí nghiệm Đốt phosphor đỏ trong khí oxi (R18) —
 * bám mẫu alO2DangerStore.ts: store ngoài React, component banner đọc
 * qua useSyncExternalStore.
 */
import type { PO2DangerSpec } from './dong-co';

export interface PO2DangerSnapshot {
  danger: PO2DangerSpec | null;
  warning: PO2DangerSpec | null;
}

let snapshot: PO2DangerSnapshot = { danger: null, warning: null };
const listeners = new Set<() => void>();

export function getPO2DangerSnapshot(): PO2DangerSnapshot {
  return snapshot;
}

export function subscribePO2Danger(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPO2Alerts(
  danger: PO2DangerSpec | null,
  warning: PO2DangerSpec | null,
): void {
  if (snapshot.danger === danger && snapshot.warning === warning) return;
  snapshot = { danger, warning };
  for (const listener of listeners) listener();
}

export function clearPO2Alerts(): void {
  setPO2Alerts(null, null);
}
