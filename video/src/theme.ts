import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";

// The same tokens as docs/STYLE.md: paper, ink and one colour field per site. No shadows, no gradients.
export const SANS = loadInter("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const SERIF = loadSerif("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;

export const INK = "#14171f";
export const PAPER = "#ffffff";
export const SITES = [
  { name: "OpenRoles Scout", host: "openroles-scout.51-79-254-198.sslip.io", color: "#4338ca" },
  { name: "Northwind Labs Careers", host: "openroles-northwind.51-79-254-198.sslip.io", color: "#0f766e" },
  { name: "Kestrel Health Careers", host: "openroles-kestrel.51-79-254-198.sslip.io", color: "#be123c" },
  { name: "Brightline Fintech Careers", host: "openroles-brightline.51-79-254-198.sslip.io", color: "#b45309" },
] as const;
export const SCOUT = SITES[0].color;

export const WIDTH = 1920;
export const HEIGHT = 1080;
export const BAND = 134; // the subtitle band at the bottom
export const STAGE = HEIGHT - BAND;
