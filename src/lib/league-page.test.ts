import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveLeaguePage, resolveStandingsPage } from "@/lib/league-page";
import type { League } from "@/lib/leagues";

const league: League = {
  id: 5508,
  name: "FPLDev",
  page: 1,
  has_next: false,
  standings: [],
  new_entries: [],
  new_entries_has_next: false,
};

// fplAPI by path: the league's standings and the gameweeks.
function fplapi(
  events: { id: number; is_current: boolean }[],
  overrides: Partial<League> = {},
) {
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/api/events")) return Response.json(events);
    if (url.endsWith("/api/leagues/5508"))
      return Response.json({ ...league, ...overrides });
    return Response.json({ detail: "League not found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetch);
}

const current = [
  { id: 9, is_current: false },
  { id: 10, is_current: true },
  { id: 11, is_current: false },
];

// What redirect() throws, so Next sends the browser there.
const redirectsTo = (path: string) =>
  expect.objectContaining({ digest: expect.stringContaining(`;${path};`) });

beforeEach(() => vi.stubEnv("FPLAPI_URL", "https://api.example"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("resolveLeaguePage", () => {
  it("shows the latest gameweek by default", async () => {
    fplapi(current);
    await expect(resolveLeaguePage("5508")).resolves.toEqual({
      league,
      event: 10,
      latest: 10,
    });
  });

  it("shows an earlier gameweek", async () => {
    fplapi(current);
    await expect(resolveLeaguePage("5508", "3")).resolves.toEqual({
      league,
      event: 3,
      latest: 10,
    });
  });

  it.each([
    ["a future gameweek", "11"],
    ["a gameweek that doesn't exist", "39"],
    ["something that isn't a gameweek", "abc"],
  ])("sends %s back to the latest", async (_, raw) => {
    fplapi(current);
    await expect(resolveLeaguePage("5508", raw)).rejects.toEqual(
      redirectsTo("/leagues/5508"),
    );
  });

  it("has no gameweek before the season", async () => {
    fplapi([{ id: 1, is_current: false }]);
    await expect(resolveLeaguePage("5508")).resolves.toEqual({
      league,
      event: null,
      latest: null,
    });
    await expect(resolveLeaguePage("5508", "1")).rejects.toEqual(
      redirectsTo("/leagues/5508"),
    );
  });

  it("is not found for a league fplAPI doesn't know", async () => {
    fplapi(current);
    await expect(resolveLeaguePage("1")).rejects.toEqual(
      expect.objectContaining({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }),
    );
  });
});

describe("resolveStandingsPage", () => {
  const today = redirectsTo("/leagues/5508/standings");

  it("shows today's table by default", async () => {
    fplapi(current);
    await expect(resolveStandingsPage("5508")).resolves.toEqual({
      league,
      event: 10,
      latest: 10,
      first: 1,
    });
  });

  it("shows gameweeks from the league's first to the latest", async () => {
    fplapi(current, { start_event: 4 });
    for (const event of [4, 9, 10]) {
      await expect(
        resolveStandingsPage("5508", String(event)),
      ).resolves.toMatchObject({ event, first: 4 });
    }
  });

  it.each([
    ["a gameweek before the league started", "3"],
    ["a future gameweek", "11"],
    ["something that isn't a gameweek", "abc"],
  ])("sends %s back to today's table", async (_, raw) => {
    fplapi(current, { start_event: 4 });
    await expect(resolveStandingsPage("5508", raw)).rejects.toEqual(today);
  });

  it("offers a league over 50 teams only today's table", async () => {
    fplapi(current, { has_next: true });
    await expect(resolveStandingsPage("5508", "3")).rejects.toEqual(today);
    await expect(resolveStandingsPage("5508", "10")).resolves.toMatchObject({
      event: 10,
      first: null,
    });
  });

  it("has no gameweek before the season", async () => {
    fplapi([{ id: 1, is_current: false }]);
    await expect(resolveStandingsPage("5508")).resolves.toMatchObject({
      event: null,
      latest: null,
    });
    await expect(resolveStandingsPage("5508", "1")).rejects.toEqual(today);
  });
});
