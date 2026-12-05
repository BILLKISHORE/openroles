export declare const STORAGE_KEYS: Readonly<{
  shareableProfile: "openroles.profile.shareable.v1";
  privateProfile: "openroles.profile.private.v1";
  comparison: "openroles.comparison.v1";
  shortlist: "openroles.shortlist.v1";
}>;
export declare const STORAGE_EVENT: "openroles:storage";
export declare function readStored<T>(key: string, fallback: T): T;
export declare function writeStored(key: string, value: unknown): void;
