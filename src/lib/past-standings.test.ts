import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { League } from "@/lib/leagues";
import {
  firstGameweek,
  getPastStandings,
  pastStandingsNotice,
} from "@/lib/past-standings";
import { respond } from "../../test/respond";

beforeEach(() => vi.stubEnv("FPLAPI_URL", "https://api.example"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const teams = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    entry: i + 1,
    entry_name: `Team ${i + 1}`,
  }));

function league(overrides: Partial<League> = {}): League {
  return {
    id: 5508,
    name: "FPLDev",
    page: 1,
    has_next: false,
    standings: teams(3),
    new_entries: [],
    new_entries_has_next: false,
    ...overrides,
  };
}

describe("firstGameweek", () => {
  it("is the gameweek the league counts from", () => {
    expect(firstGameweek(league({ start_event: 5 }))).toBe(5);
  });

  it("is 1 when fplAPI doesn't say", () => {
    expect(firstGameweek(league())).toBe(1);
  });

  it("offers past tables up to 50 teams, new ones included", () => {
    const new_entries = teams(1);
    expect(firstGameweek(league({ standings: teams(49), new_entries }))).toBe(
      1,
    );
    expect(
      firstGameweek(league({ standings: teams(50), new_entries })),
    ).toBeNull();
    expect(firstGameweek(league({ has_next: true }))).toBeNull();
    expect(firstGameweek(league({ new_entries_has_next: true }))).toBeNull();
  });
});

describe("getPastStandings", () => {
  const table = { ...league(), event: 3, pending: false };

  it("returns the table after the gameweek", async () => {
    const fetch = respond(200, table);
    await expect(getPastStandings(5508, 3)).resolves.toEqual({
      kind: "ok",
      standings: table.standings,
    });
    const request = fetch.mock.calls[0][0] as Request;
    expect(request.url).toBe("https://api.example/api/leagues/5508?event=3");
  });

  it("is pending until every team's totals are stored", async () => {
    respond(200, { ...table, standings: [], pending: true });
    await expect(getPastStandings(5508, 3)).resolves.toEqual({
      kind: "pending",
    });
  });

  it.each([
    [422, "too-big"],
    [429, "busy"],
  ])("turns a %i into %s", async (status, kind) => {
    respond(status, { detail: "No" });
    await expect(getPastStandings(5508, 3)).resolves.toEqual({ kind });
  });

  it("throws on any other error", async () => {
    respond(503, { detail: "FPL is unavailable" });
    await expect(getPastStandings(5508, 3)).rejects.toThrow(
      "fplAPI returned 503 for league 5508's gameweek 3 standings",
    );
  });

  it("throws rather than show today's table as a past one", async () => {
    respond(200, league());
    await expect(getPastStandings(5508, 3)).rejects.toThrow();
  });
});

describe("pastStandingsNotice", () => {
  it("is null when there's a table", () => {
    expect(pastStandingsNotice({ kind: "ok", standings: [] })).toBeNull();
  });

  it("says why there isn't one", () => {
    expect(pastStandingsNotice({ kind: "pending" })).toBe(
      "This gameweek's table isn't ready yet. Check back in a few minutes.",
    );
    expect(pastStandingsNotice({ kind: "too-big" })).toBe(
      "Past standings need a league of 50 teams or fewer.",
    );
    expect(pastStandingsNotice({ kind: "busy" })).toBe(
      "Lots of leagues are being added right now. Try again in a few minutes.",
    );
  });
});
