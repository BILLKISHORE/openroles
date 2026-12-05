// Where Scout keeps the candidate's data in this browser. The profile is split in two keys
// on purpose: the agents' actions read only the shareable key, so the private details
// (name, email, phone) are out of their reach by construction.

export const STORAGE_KEYS = Object.freeze({
  shareableProfile: "openroles.profile.shareable.v1",
  privateProfile: "openroles.profile.private.v1",
  comparison: "openroles.comparison.v1",
  shortlist: "openroles.shortlist.v1",
});

export const STORAGE_EVENT = "openroles:storage";

/**
 * Read a JSON value from localStorage.
 *
 * :param key: One of STORAGE_KEYS.
 * :param fallback: Returned when nothing is stored or the stored text is not JSON.
 * :return: The stored value or the fallback.
 */
export function readStored(key, fallback) {
  try {
    const text = localStorage.getItem(key);
    return text === null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
}

/**
 * Write a JSON value to localStorage and tell the page, so its views update.
 *
 * :param key: One of STORAGE_KEYS.
 * :param value: The value to store.
 */
export function writeStored(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }));
}
