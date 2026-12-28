import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { League } from "@/lib/leagues";
import {
  addRecentLeague,
  formatRecentLeagues,
  loadRecentLeagues,
  parseRecentLeagues,
  recentLeaguesCookie,
  visitedLeagueId,
} from "@/lib/recent-leagues";

// Outside Next there's no cache to configure.
vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

describe("parseRecentLeagues", () => {
  it.each([
    [undefined, []],
    ["", []],
    ["5508", [5508]],
    ["5508.314", [5508, 314]],
    ["5508.abc..0.314", [5508, 314]],
    ["5508.314.5508", [5508, 314]],
    ["99999999999.1", [1]],
    ["1.2.3.4.5.6.7.8.9.10.11", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  ])("reads %j as %j", (value, ids) => {
    expect(parseRecentLeagues(value)).toEqual(ids);
  });

  it("reads back what it writes", () => {
    expect(parseRecentLeagues(formatRecentLeagues([3, 2, 1]))).toEqual([
      3, 2, 1,
    ]);
  });
});

describe("addRecentLeague", () => {
  it("puts a new league first", () => {
    expect(addRecentLeague([2, 1], 3)).toEqual([3, 2, 1]);
  });

  it("moves a league opened again to the top", () => {
    expect(addRecentLeague([3, 2, 1], 1)).toEqual([1, 3, 2]);
  });

  it("drops the oldest past ten", () => {
    expect(addRecentLeague([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 11)).toEqual([
      11, 10, 9, 8, 7, 6, 5, 4, 3, 2,
    ]);
  });
});

describe("recentLeaguesCookie", () => {
  it("adds the league to the stored ones, out of scripts' reach", () => {
    expect(recentLeaguesCookie("5509.314", 5508)).toMatchObject({
      name: "leagues",
      value: "5508.5509.314",
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("starts a list on the first visit", () => {
    expect(recentLeaguesCookie(undefined, 5508).value).toBe("5508");
  });
});

describe("visitedLeagueId", () => {
  it.each([
    ["/leagues/5508", 5508],
    ["/leagues/5508/", 5508],
    ["/leagues/5508/standings", 5508],
    ["/leagues/5508/standings/gameweeks/3", 5508],
    ["/leagues/5508/gameweeks/3", 5508],
    ["/leagues", null],
    ["/leagues/abc", null],
    ["/leagues/0", null],
    ["/leagues/5508/opengraph-image", null],
    ["/leagues/5508/gameweeks/3/opengraph-image", null],
    ["/teams/5508", null],
  ])("takes %s as league %s", (path, id) => {
    expect(visitedLeagueId(path)).toBe(id);
  });
});

describe("loadRecentLeagues", () => {
  const league = (id: number, name: string): League => ({
    id,
    name,
    page: 1,
    has_next: false,
    standings: [],
    new_entries: [{ entry: 1, entry_name: "Late" }],
    new_entries_has_next: false,
  });

  beforeEach(() => vi.stubEnv("FPLAPI_URL", "https://api.example"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const stubLeagues = () =>
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof globalThis.fetch>(async (input) => {
        const id = Number((input as Request).url.split("/").pop());
        if (id === 404) return Response.json({}, { status: 404 });
        if (id === 500) return Response.json({}, { status: 500 });
        return Response.json(league(id, `League ${id}`));
      }),
    );

  it("names each league in order, leaving out missing and failing ones", async () => {
    stubLeagues();
    await expect(loadRecentLeagues([2, 404, 500, 1])).resolves.toEqual([
      { id: 2, name: "League 2", teams: "1 team" },
      { id: 1, name: "League 1", teams: "1 team" },
    ]);
  });

  it("lists five, past any missing ones", async () => {
    stubLeagues();
    const leagues = await loadRecentLeagues([404, 1, 500, 2, 3, 4, 5, 6]);
    expect(leagues.map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it("looks nothing up without remembered leagues", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal("fetch", fetch);
    await expect(loadRecentLeagues([])).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
