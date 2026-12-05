"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { STORAGE_EVENT, STORAGE_KEYS } from "@/agents/scout/agent/storage-keys.js";

export { STORAGE_KEYS };

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

function subscribe(onChange: () => void): () => void {
  window.addEventListener(STORAGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(STORAGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readRaw(key: StorageKey): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function announce(key: StorageKey): void {
  window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }));
}

export function writeStoredValue(key: StorageKey, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
  announce(key);
}

export function removeStoredValue(key: StorageKey): void {
  window.localStorage.removeItem(key);
  announce(key);
}

/** Remove everything Scout stored about the candidate in this browser. */
export function deleteAllCandidateData(): void {
  for (const key of Object.values(STORAGE_KEYS)) {
    removeStoredValue(key);
  }
}

interface StoredValue<T> {
  /** The stored value, or the fallback. Undefined until the browser storage has been read. */
  value: T | undefined;
  isLoaded: boolean;
  save: (next: T) => void;
}

/**
 * Read one stored value and re-render when it changes, including when the agents'
 * actions change it or another tab does.
 *
 * :param key: One of STORAGE_KEYS.
 * :param parse: Turns the stored JSON (or null when nothing is stored) into a clean value.
 */
export function useStoredValue<T>(key: StorageKey, parse: (stored: unknown) => T): StoredValue<T> {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => undefined,
  );
  const value = useMemo(() => {
    if (raw === undefined) {
      return undefined;
    }
    try {
      return parse(raw === null ? null : JSON.parse(raw));
    } catch {
      return parse(null);
    }
  }, [raw, parse]);
  const save = useCallback((next: T) => writeStoredValue(key, next), [key]);
  return { value, isLoaded: raw !== undefined, save };
}
