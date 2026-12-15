import { type NextRequest, NextResponse } from "next/server";
import {
  addRecentLeague,
  formatRecentLeagues,
  parseRecentLeagues,
  RECENT_LEAGUES_COOKIE,
  visitedLeagueId,
} from "@/lib/recent-leagues";

// Browsers cap cookies at 400 days.
const MAX_AGE = 400 * 24 * 60 * 60;

// Remembers league visits here: people arrive by link, and a Server Component can't
// set cookies. Ids that 404 are stored too and left out when listed.
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const id = visitedLeagueId(request.nextUrl.pathname);
  if (id === null) return response;

  const ids = parseRecentLeagues(
    request.cookies.get(RECENT_LEAGUES_COOKIE)?.value,
  );
  response.cookies.set(
    RECENT_LEAGUES_COOKIE,
    formatRecentLeagues(addRecentLeague(ids, id)),
    {
      maxAge: MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  );
  return response;
}

// Prefetches skipped: a link to a league on screen isn't a visit.
export const config = {
  matcher: [
    {
      source: "/leagues/:path+",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "next-router-segment-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
