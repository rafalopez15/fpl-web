// A stand-in fplAPI with fixed data, for end-to-end tests and checking pages locally:
// the app calls fplAPI from its server, so the browser can't mock it.
// Run with `node e2e/fplapi.ts`, then start the app with FPLAPI_URL=http://localhost:4010.
import { createServer } from "node:http";
import type { components } from "../src/lib/fplapi/schema";

type Schemas = components["schemas"];
type League = Schemas["LeagueStandingsResponse"];
type TeamActivity = Omit<
  Schemas["LeagueActivityResponse"]["teams"][number],
  "event"
>;
type Reply = [number, unknown];

const PORT = Number(process.env.FIXTURE_PORT ?? 4010);

// Two gameweeks are over, so the second one's table has moves from the first.
const CURRENT = 3;

const events: Schemas["EventResponse"][] = [1, 2, 3, 4].map((id) => ({
  id,
  name: `Gameweek ${id}`,
  deadline_time: `2026-08-${15 + 7 * (id - 1)}T10:00:00Z`,
  deadline_time_epoch: 0,
  finished: id < CURRENT,
  data_checked: id < CURRENT,
  is_previous: id === CURRENT - 1,
  is_current: id === CURRENT,
  is_next: id === CURRENT + 1,
}));

const elements: Schemas["ElementResponse"][] = [
  [1, "Haaland"],
  [2, "Isak"],
  [3, "Saka"],
  [4, "Palmer"],
].map(([id, web_name]) => ({
  id: id as number,
  web_name: web_name as string,
  team: 1,
  element_type: 4,
  now_cost: 100,
  status: "a",
}));

// Entries are the managers below, so standings rows open real team pages.
const standings: League["standings"] = [
  {
    entry: 123456,
    entry_name: "VARiables",
    rank: 1,
    last_rank: 2,
    total: 140,
    event_total: 70,
  },
  {
    entry: 10,
    entry_name: "Expected Toulouse",
    rank: 2,
    last_rank: 1,
    total: 120,
  },
];

const teams: TeamActivity[] = [
  {
    entry: 123456,
    transfers: [{ element_in: 2, element_out: 3 }],
    transfers_cost: 4,
    chip: null,
    captain: 1,
    captain_changed: false,
    points: 64,
    points_live: false,
  },
  {
    entry: 10,
    transfers: [{ element_in: 3, element_out: 1 }],
    transfers_cost: 0,
    chip: "wildcard",
    captain: 4,
    captain_changed: true,
    points: 58,
    points_live: false,
  },
];

// An earlier gameweek's final points, unlike the latest's.
const earlierTeams: TeamActivity[] = [
  { ...teams[0], points: 47 },
  { ...teams[1], points: 39 },
];

// The gameweek in progress: one team's points are final, the other's still live.
const liveTeams: TeamActivity[] = [
  teams[0],
  { ...teams[1], points: 71, points_live: true },
];

function league(id: number, name: string, rest: Partial<League> = {}): League {
  return {
    id,
    name,
    last_updated: new Date(Date.now() - 5 * 60_000).toISOString(),
    page: 1,
    has_next: false,
    standings,
    new_entries: [],
    new_entries_has_next: false,
    ...rest,
  };
}

function activity(
  league_id: number,
  event: number,
  done: TeamActivity[],
  pending = false,
  isNew = pending,
): Reply {
  const body: Schemas["LeagueActivityResponse"] = {
    league_id,
    event,
    pending,
    new: isNew,
    teams: done.map((t) => ({ ...t, event })),
  };
  return [200, body];
}

type Row = [
  entry: number,
  name: string,
  rank: number | null,
  last_rank: number | null,
  event_total: number | null,
  total: number | null,
];

// A table as of an earlier gameweek.
function past(id: number, event: number, rows: Row[], pending = false): Reply {
  const body: Schemas["PastStandingsResponse"] = {
    id,
    event,
    pending,
    page: 1,
    has_next: false,
    standings: rows.map(
      ([entry, entry_name, rank, last_rank, event_total, total]) => ({
        entry,
        entry_name,
        rank,
        last_rank,
        event_total,
        total,
      }),
    ),
    new_entries: [],
    new_entries_has_next: false,
  };
  return [200, body];
}

// Each scenario is a league id.
const FPLDEV = 5508;
const ARRIVING = 5509;
const BIG = 5510;
const LIVE = 5511;
const STUCK = 5512;
const WAITING = 5513;
const MOVED = 5514;
const LATE_START = 5515;
// Any id from 5600 is a league that fails while in `failing`. Each test worker uses
// its own, so parallel runs don't turn each other's failure on and off.
const FLAKY = 5600;
// Any id from 5700 is a new league with no moves until a test makes its teams arrive.
// It fails while in `failing` too.
const FILLING = 5700;

const failing = new Set<number>();
const arrived = new Map<number, number>();

const scenarios: Record<
  number,
  {
    league: () => League;
    activity: (event: number) => Reply;
    // Pending without it.
    past?: (event: number) => Reply;
  }
> = {
  // Every team's gameweek is in, and one team joined after it.
  [FPLDEV]: {
    league: () =>
      league(FPLDEV, "FPLDev", {
        new_entries: [{ entry: 30, entry_name: "Late Arrivals" }],
      }),
    activity: (event) =>
      activity(FPLDEV, event, event === CURRENT ? teams : earlierTeams),
  },
  // One team's gameweek is in, the other's is still being fetched.
  [ARRIVING]: {
    league: () => league(ARRIVING, "Still Arriving"),
    activity: (event) => activity(ARRIVING, event, teams.slice(0, 1), true),
  },
  // Nothing ever arrives.
  [STUCK]: {
    league: () => league(STUCK, "Stuck League"),
    activity: (event) => activity(STUCK, event, [], true),
  },
  // Known already: waiting for the hourly pass after a deadline.
  [WAITING]: {
    league: () => league(WAITING, "Waiting League"),
    activity: (event) => activity(WAITING, event, [], true, false),
  },
  // The gameweek is on, so one team's points are live.
  [LIVE]: {
    league: () => league(LIVE, "Live League"),
    // Like fplAPI, only the latest gameweek's points are live.
    activity: (event) =>
      activity(LIVE, event, event === CURRENT ? liveTeams : earlierTeams),
  },
  // Over 50 teams: fplAPI sends the first 50 and won't track the league's moves.
  [BIG]: {
    league: () =>
      league(BIG, "Big League", {
        has_next: true,
        standings: Array.from({ length: 50 }, (_, i) => ({
          entry: 1000 + i,
          entry_name: `Team ${i + 1}`,
          rank: i + 1,
          last_rank: i + 1,
          total: 200 - i,
        })),
      }),
    activity: () => [422, { detail: "League has more than 50 teams" }],
    past: () => [
      422,
      { detail: "Past standings need a league of 50 teams or fewer" },
    ],
  },
  // The order changes each gameweek. In gameweek 2 two teams tie, and one hasn't been
  // created yet.
  [MOVED]: {
    league: () =>
      league(MOVED, "Moving League", {
        standings: [
          ...standings,
          {
            entry: 20,
            entry_name: "Level Pegging",
            rank: 3,
            last_rank: 1,
            total: 110,
          },
          {
            entry: 21,
            entry_name: "Started Late",
            rank: 4,
            last_rank: 0,
            total: 30,
          },
        ],
      }),
    activity: (event) => activity(MOVED, event, teams),
    past: (event) =>
      past(
        MOVED,
        event,
        event === 1
          ? [
              [123456, "VARiables", 1, null, 50, 50],
              [20, "Level Pegging", 2, null, 45, 45],
              [10, "Expected Toulouse", 3, null, 40, 40],
              [21, "Started Late", null, null, null, null],
            ]
          : [
              [10, "Expected Toulouse", 1, 3, 40, 80],
              [20, "Level Pegging", 1, 2, 35, 80],
              [123456, "VARiables", 3, 1, 20, 70],
              [21, "Started Late", null, null, null, null],
            ],
      ),
  },
  // Counts points from gameweek 2.
  [LATE_START]: {
    league: () => league(LATE_START, "Late Starters", { start_event: 2 }),
    activity: (event) => activity(LATE_START, event, teams),
    past: (event) =>
      past(LATE_START, event, [
        [10, "Expected Toulouse", 1, null, 58, 58],
        [123456, "VARiables", 2, null, 47, 47],
      ]),
  },
};

function scenario(id: number) {
  if (id >= FILLING && id < FILLING + 100) {
    const count = arrived.get(id) ?? 0;
    return {
      league: () => league(id, "Brand New"),
      activity: (event: number): Reply =>
        failing.has(id)
          ? [503, { detail: "FPL data is currently unavailable" }]
          : activity(id, event, teams.slice(0, count), count < teams.length),
    };
  }
  if (id < FLAKY || id >= FLAKY + 100) return scenarios[id];
  return {
    league: () => league(id, "Flaky"),
    activity: (event: number): Reply =>
      failing.has(id)
        ? [500, { detail: "Internal Server Error" }]
        : activity(id, event, teams),
  };
}

type ManagerLeague = Schemas["League"];

function inLeague(
  id: number,
  name: string,
  kind: ManagerLeague["kind"],
  size: number,
  rank: number | null = null,
  last_rank: number | null = null,
): ManagerLeague {
  return { id, name, kind, size, rank, last_rank };
}

function manager(
  id: number,
  name: string,
  [points, rank, event]: number[],
  leagues: ManagerLeague[],
): Schemas["ManagerResponse"] {
  return {
    id,
    name,
    current_event: CURRENT,
    summary_overall_points: points,
    summary_overall_rank: rank,
    summary_event_points: event,
    leagues,
  };
}

// The navigation test saves 123456; ID 503 stands in for FPL being down.
const managers = [
  manager(
    123456,
    "VARiables",
    [563, 1_571_477, 71],
    [
      // Not ranked yet.
      inLeague(5520, "Just Made", "invitational", 1),
      inLeague(FPLDEV, "FPLDev", "invitational", 3, 1, 2),
      // Outside the top 50 its standings show.
      inLeague(BIG, "Big League", "invitational", 60_000, 1234, 1100),
      inLeague(314, "Overall", "system", 11_203_456, 1_571_477, 1_600_000),
    ],
  ),
  manager(
    10,
    "Expected Toulouse",
    [540, 2_004_118, 58],
    [
      inLeague(FPLDEV, "FPLDev", "invitational", 3, 2, 1),
      inLeague(314, "Overall", "system", 11_203_456, 2_004_118, 2_004_118),
    ],
  ),
];

function route(method: string, path: string, query: URLSearchParams): Reply {
  // Not fplAPI's: tests make a flaky league fail (POST) and recover (DELETE).
  const flaky = path.match(/^\/failing\/(\d+)$/);
  if (flaky && (method === "POST" || method === "DELETE")) {
    const id = Number(flaky[1]);
    if (method === "POST") failing.add(id);
    else failing.delete(id);
    return [200, { failing: failing.has(id) }];
  }

  // Nor this: tests set how many of a new league's teams are in.
  const arrive = path.match(/^\/arrived\/(\d+)\/(\d+)$/);
  if (arrive && method === "POST") {
    arrived.set(Number(arrive[1]), Number(arrive[2]));
    return [200, {}];
  }

  if (path === "/api/events") return [200, events];
  if (path === "/api/elements") return [200, elements];
  const leaguePath = path.match(/^\/api\/leagues\/(\d+)(\/activity)?$/);
  const found = leaguePath && scenario(Number(leaguePath[1]));
  if (found && !leaguePath[2]) {
    const event = Number(query.get("event") ?? CURRENT);
    if (event >= CURRENT) return [200, found.league()];
    const { past: table } = found as (typeof scenarios)[number];
    return table?.(event) ?? past(Number(leaguePath[1]), event, [], true);
  }
  if (found) {
    const event = Number(query.get("event"));
    return events.some((e) => e.id === event && e.id <= CURRENT)
      ? found.activity(event)
      : [404, { detail: "Gameweek not found" }];
  }
  const manager = path.match(/^\/api\/managers\/(\d+)$/);
  if (manager) {
    const found = managers.find((m) => m.id === Number(manager[1]));
    if (found) return [200, found];
    if (manager[1] === "503") return [503, { detail: "FPL is unavailable" }];
    return [404, { detail: "Manager not found" }];
  }
  if (path.startsWith("/api/leagues/")) {
    return [404, { detail: "League not found" }];
  }
  return [404, { detail: "Not found" }];
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const [status, body] = route(
    request.method ?? "GET",
    url.pathname,
    url.searchParams,
  );
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}).listen(PORT, () => {
  console.log(`Stand-in fplAPI on http://localhost:${PORT}`);
});
