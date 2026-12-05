import { ImageResponse } from "next/og";

import { currentSite } from "@/lib/current-site";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** The favicon: the site's initial on its own accent colour, so the four tabs are easy to tell apart. */
export default async function Icon() {
  const site = await currentSite();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: site.accent.light,
          color: "#ffffff",
          borderRadius: 14,
          fontSize: 44,
          fontFamily: "Georgia, serif",
        }}
      >
        {site.shortName.charAt(0)}
      </div>
    ),
    size,
  );
}
