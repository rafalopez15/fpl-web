import { type NextRequest, NextResponse } from "next/server";
import {
  RECENT_LEAGUES_COOKIE,
  recentLeaguesCookie,
  visitedLeagueId,
} from "@/lib/recent-leagues";

// Remembers league visits here: people arrive by link, and a Server Component can't
// set cookies. Ids that 404 are stored too and left out when listed.
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const id = visitedLeagueId(request.nextUrl.pathname);
  if (id === null) return response;

  response.cookies.set(
    recentLeaguesCookie(request.cookies.get(RECENT_LEAGUES_COOKIE)?.value, id),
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
