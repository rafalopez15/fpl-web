import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDown, ArrowUp } from "@/components/icons";
import { parseLeagueId } from "@/lib/league-id";
import { findLeague } from "@/lib/leagues";
import { teamCount } from "@/lib/moves";
import { pageMetadata } from "@/lib/pages";
import {
  capNote,
  JOINED_TITLE,
  joinedNote,
  NO_TEAMS,
  pointsText,
  rankChange,
  rankChangeText,
  rankText,
  type Standing,
  STANDINGS_COLUMNS,
  standingsTitle,
  updatedText,
  YOUR_RANK,
  YOUR_TEAM,
  yourRankText,
} from "@/lib/standings";
import { findYourLeague, parseTeamId } from "@/lib/teams";
import { TEAM_COOKIE } from "@/lib/your-team";
import { ViewSwitch } from "../view-switch";

// Bots wait for metadata, so a missing league gets them a 404.
export async function generateMetadata({
  params,
}: PageProps<"/leagues/[id]/standings">): Promise<Metadata> {
  const league = await findLeague((await params).id);
  return pageMetadata("standings", standingsTitle(league.name));
}

// Always the latest standings, so no gameweek stepper.
export default function StandingsPage({
  params,
}: PageProps<"/leagues/[id]/standings">) {
  return (
    <Suspense fallback={<Loading />}>
      <Standings params={params} />
    </Suspense>
  );
}

async function Standings({
  params,
}: Pick<PageProps<"/leagues/[id]/standings">, "params">) {
  const { id } = await params;
  const yourTeam = parseTeamId((await cookies()).get(TEAM_COOKIE)?.value);
  const leagueId = parseLeagueId(id);
  const [league, yours] = await Promise.all([
    findLeague(id),
    leagueId === null ? null : findYourLeague(yourTeam, leagueId),
  ]);
  await connection();
  const yourRank = yourRankText(
    yours,
    league.standings.find((s) => s.entry === yourTeam),
  );
  const updated = updatedText(league.last_updated, new Date());
  const cap = capNote(league);
  const joinedId = `joined-${league.id}`;

  return (
    <main className="league">
      <div className="league-header">
        <div>
          <p className="muted small">Mini-league · {teamCount(league)}</p>
          <h1>{league.name}</h1>
          {yourRank && (
            <p className="your-rank">
              <span className="muted">{YOUR_RANK}</span>{" "}
              <strong>{yourRank}</strong>
            </p>
          )}
        </div>
      </div>
      <ViewSwitch leagueId={league.id} current="standings" />

      {league.standings.length > 0 && (
        <table className="standings">
          <thead>
            <tr>
              <th scope="col" className="standing-rank">
                {STANDINGS_COLUMNS.rank}
              </th>
              <th scope="col">{STANDINGS_COLUMNS.team}</th>
              <th scope="col" className="standing-points">
                <abbr title={STANDINGS_COLUMNS.gameweekFull}>
                  {STANDINGS_COLUMNS.gameweek}
                </abbr>
              </th>
              <th scope="col" className="standing-points">
                {STANDINGS_COLUMNS.total}
              </th>
            </tr>
          </thead>
          <tbody>
            {league.standings.map((s) => (
              <StandingRow
                key={s.entry}
                standing={s}
                isYours={s.entry === yourTeam}
              />
            ))}
          </tbody>
        </table>
      )}
      {(cap || updated) && (
        <p className="muted small footer">
          {[cap, updated].filter(Boolean).join(" · ")}
        </p>
      )}

      {league.new_entries.length > 0 && (
        <section className="joined" aria-labelledby={joinedId}>
          <h2 id={joinedId}>{JOINED_TITLE}</h2>
          <ul className="joined-list">
            {league.new_entries.map((e) => (
              <li key={e.entry}>
                <Link href={`/teams/${e.entry}`} className="team-name">
                  {e.entry_name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted small">{joinedNote(league)}</p>
        </section>
      )}

      {league.standings.length === 0 && league.new_entries.length === 0 && (
        <p className="muted">{NO_TEAMS}</p>
      )}
    </main>
  );
}

function StandingRow({
  standing,
  isYours,
}: {
  standing: Standing;
  isYours: boolean;
}) {
  const change = rankChange(standing);
  const changeText = rankChangeText(change);
  return (
    <tr className={isYours ? "your-row" : undefined}>
      <td className="standing-rank">
        {change !== null && change > 0 && <ArrowUp className="rank-up" />}
        {change !== null && change < 0 && <ArrowDown className="rank-down" />}
        <span>{rankText(standing.rank)}</span>
        {changeText && <span className="visually-hidden">, {changeText}</span>}
      </td>
      <td className="standing-team">
        <Link href={`/teams/${standing.entry}`} className="team-name">
          {standing.entry_name}
          {isYours && <span className="visually-hidden">, {YOUR_TEAM}</span>}
        </Link>
      </td>
      <td className="standing-points muted">
        {pointsText(standing.event_total)}
      </td>
      <td className="standing-points standing-total">
        {pointsText(standing.total)}
      </td>
    </tr>
  );
}

// The same shapes as the header, switch and table, so nothing jumps.
function Loading() {
  return (
    <main
      className="league"
      aria-busy="true"
      aria-label="Loading the standings"
    >
      <div className="league-header">
        <div>
          <span className="bar short" />
          <span className="bar title" />
        </div>
      </div>
      <div className="view-switch placeholder" aria-hidden="true" />
      <table className="standings placeholder" aria-hidden="true">
        <thead>
          <tr>
            <th>&nbsp;</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 10 }, (_, i) => (
            <tr key={i}>
              <td>
                <span className="bar" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
