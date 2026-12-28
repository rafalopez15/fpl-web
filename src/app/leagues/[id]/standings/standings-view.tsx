import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDown, ArrowUp } from "@/components/icons";
import { getDeadline, standingsPath } from "@/lib/gameweeks";
import { parseLeagueId } from "@/lib/league-id";
import { resolveStandingsPage } from "@/lib/league-page";
import type { League } from "@/lib/leagues";
import { teamCount } from "@/lib/moves";
import { pageMetadata } from "@/lib/pages";
import { getPastStandings, pastStandingsNotice } from "@/lib/past-standings";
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
  yourPastRankText,
  yourRankText,
} from "@/lib/standings";
import { findYourLeague, parseTeamId, type TeamLeague } from "@/lib/teams";
import { TEAM_COOKIE } from "@/lib/your-team";
import { GameweekBar } from "../gameweek-bar";
import { ViewSwitch } from "../view-switch";

// Shared by /leagues/[id]/standings (today's) and .../standings/gameweeks/[event].
type Params = Promise<{ id: string; event?: string }>;

// Bots wait for metadata, so a missing league gets them a 404.
export async function standingsMetadata(params: Params): Promise<Metadata> {
  const { id, event: rawEvent } = await params;
  const { league, event, latest } = await resolveStandingsPage(id, rawEvent);
  const past = event !== null && event !== latest ? event : undefined;
  return pageMetadata("standings", standingsTitle(league.name, past));
}

export function StandingsView({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Loading />}>
      <Standings params={params} />
    </Suspense>
  );
}

async function Standings({ params }: { params: Params }) {
  const { id, event: rawEvent } = await params;
  const yourTeam = parseTeamId((await cookies()).get(TEAM_COOKIE)?.value);
  const leagueId = parseLeagueId(id);
  const [{ league, event, latest, first }, yours] = await Promise.all([
    resolveStandingsPage(id, rawEvent),
    leagueId === null ? null : findYourLeague(yourTeam, leagueId),
  ]);
  const isPast = event !== null && event !== latest;
  const deadline = event === null ? null : await getDeadline(event);

  return (
    <>
      {event !== null && latest !== null && first !== null && (
        <GameweekBar
          path={(n) => standingsPath(league.id, n)}
          event={event}
          first={first}
          latest={latest}
          deadline={deadline}
        />
      )}
      {isPast ? (
        <PastTable league={league} event={event} yourTeam={yourTeam} />
      ) : (
        <CurrentTable league={league} yours={yours} yourTeam={yourTeam} />
      )}
    </>
  );
}

async function PastTable({
  league,
  event,
  yourTeam,
}: {
  league: League;
  event: number;
  yourTeam: number | null;
}) {
  const past = await getPastStandings(league.id, event);
  const standings = past.kind === "ok" ? past.standings : [];
  const notice = pastStandingsNotice(past);

  return (
    <main className="league">
      <Header
        league={league}
        yourRank={yourPastRankText(standings, yourTeam)}
      />
      {notice && <p className="notice">{notice}</p>}
      <Table standings={standings} yourTeam={yourTeam} />
    </main>
  );
}

async function CurrentTable({
  league,
  yours,
  yourTeam,
}: {
  league: League;
  yours: TeamLeague | null;
  yourTeam: number | null;
}) {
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
      <Header league={league} yourRank={yourRank} />
      <Table standings={league.standings} yourTeam={yourTeam} />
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

function Header({
  league,
  yourRank,
}: {
  league: League;
  yourRank: string | null;
}) {
  return (
    <>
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
    </>
  );
}

function Table({
  standings,
  yourTeam,
}: {
  standings: Standing[];
  yourTeam: number | null;
}) {
  if (standings.length === 0) return null;
  return (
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
        {standings.map((s) => (
          <StandingRow
            key={s.entry}
            standing={s}
            isYours={s.entry === yourTeam}
          />
        ))}
      </tbody>
    </table>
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

// The same shapes as the bar, header, switch and table, so nothing jumps.
function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the standings">
      <div className="gameweek-bar">
        <div className="stepper placeholder" />
      </div>
      <main className="league">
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
    </div>
  );
}
