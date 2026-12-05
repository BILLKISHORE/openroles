/**
 * Content-Security-Policy for the pages and for the action bridge.
 *
 * Spec section 4 asks for a restrictive policy, because any script on the origin can read
 * a visitor's saved key. Scripts need a per-request nonce. The browser runtime writes its
 * own style elements, so styles allow inline.
 */

/** Providers the runtime's settings panel offers. A visitor's key goes only to one of them. */
export const BYOK_PROVIDER_ORIGINS = [
  "https://api.otari.ai",
  "https://eu.api.otari.ai",
  "https://otari.ai",
  "https://openrouter.ai",
  "https://api.openai.com",
  "https://api.anthropic.com",
  "https://generativelanguage.googleapis.com",
] as const;

export interface CspOptions {
  readonly nonce: string;
  readonly isDev: boolean;
  readonly apiOrigin: string;
  /** Partner sites this site's agents call: their files are fetched and their bridge framed. */
  readonly partnerOrigins: readonly string[];
  /** Other origins the page may call, such as a separate model router. */
  readonly extraConnectOrigins?: readonly string[];
}

function join(directives: readonly (readonly string[])[]): string {
  return directives.map((parts) => parts.join(" ")).join("; ");
}

export function pageCsp(options: CspOptions): string {
  const script = ["script-src", "'self'", `'nonce-${options.nonce}'`, "'strict-dynamic'"];
  const directives: string[][] = [
    ["default-src", "'self'"],
    options.isDev ? [...script, "'unsafe-eval'"] : script,
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:"],
    ["font-src", "'self'", "data:"],
    ["connect-src", "'self'", options.apiOrigin, ...(options.extraConnectOrigins ?? []), ...BYOK_PROVIDER_ORIGINS, ...options.partnerOrigins],
    ["frame-src", ...(options.partnerOrigins.length ? options.partnerOrigins : ["'none'"])],
    ["worker-src", "'self'", "blob:"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  return join(directives);
}

/**
 * The bridge page is loaded by partner sites in a hidden frame or opened as a window, so
 * it must not restrict frame-ancestors. It runs only this site's own modules.
 */
export function bridgeCsp(apiOrigin: string): string {
  return join([
    ["default-src", "'self'"],
    ["script-src", "'self'"],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["connect-src", "'self'", apiOrigin],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
  ]);
}
