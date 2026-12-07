import { ImageResponse } from "next/og";

import { currentSite } from "@/lib/current-site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "The site's name and what it does, on the site's colour";

/** The link preview: the site's name and tagline in white on its own colour. */
export default async function OpengraphImage() {
  const site = await currentSite();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: site.accent.light,
          color: "#ffffff",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 112, lineHeight: 1 }}>{site.name}</div>
        <div style={{ display: "flex", fontSize: 44, lineHeight: 1.25, maxWidth: 920 }}>{site.tagline}</div>
      </div>
    ),
    size,
  );
}
