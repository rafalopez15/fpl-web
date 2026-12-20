import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/pages";
import {
  loadRecentLeagues,
  MAX_RECENT_LEAGUES,
  parseRecentLeagues,
  RECENT_LEAGUES_COOKIE,
  RECENT_LEAGUES_TITLE,
} from "@/lib/recent-leagues";
import { LeagueForm } from "./league-form";

export const metadata = pageMetadata("leagues");

export default function Leagues() {
  return (
    <main>
      <h1>See what your mini-league did this gameweek</h1>
      <LeagueForm />
      {/* No fallback: most first visits have nothing to list. */}
      <Suspense>
        <RecentLeagues />
      </Suspense>
    </main>
  );
}

async function RecentLeagues() {
  // Keeps the browser from reusing an old list on the way back.
  await connection();
  const ids = parseRecentLeagues(
    (await cookies()).get(RECENT_LEAGUES_COOKIE)?.value,
  );
  if (ids.length === 0) return null;

  return (
    <Suspense
      fallback={
        <LoadingLeagues count={Math.min(ids.length, MAX_RECENT_LEAGUES)} />
      }
    >
      <LeagueList ids={ids} />
    </Suspense>
  );
}

async function LeagueList({ ids }: { ids: number[] }) {
  const leagues = await loadRecentLeagues(ids);
  if (leagues.length === 0) return null;

  return (
    <section className="leagues-section" aria-labelledby="recent-leagues">
      <h2 id="recent-leagues">{RECENT_LEAGUES_TITLE}</h2>
      <ul className="team-leagues">
        {leagues.map((league) => (
          <li key={league.id}>
            <Link href={`/leagues/${league.id}`}>
              <span className="team-name">{league.name}</span>
              <span className="league-rank">{league.teams}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Stand-ins, blurred past reading.
const BLURRED_NAMES = [
  "Sunday League",
  "The Office Mini-League",
  "Old Friends",
];

// The same shape as the list, so nothing jumps when the names arrive.
function LoadingLeagues({ count }: { count: number }) {
  return (
    <section
      className="leagues-section"
      aria-busy="true"
      aria-label={RECENT_LEAGUES_TITLE}
    >
      <h2>{RECENT_LEAGUES_TITLE}</h2>
      <ul className="team-leagues placeholder" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <span className="team-name">
              {BLURRED_NAMES[i % BLURRED_NAMES.length]}
            </span>
            <span className="league-rank">10 teams</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
