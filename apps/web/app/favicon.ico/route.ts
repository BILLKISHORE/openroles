import { NextResponse } from "next/server";

import { currentOrigin } from "@/lib/current-site";

/** Tools that ask for the default icon path get this site's generated icon. */
export async function GET(): Promise<NextResponse> {
  return NextResponse.redirect(new URL("/icon", await currentOrigin()), 308);
}
