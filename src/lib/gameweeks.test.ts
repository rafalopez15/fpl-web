import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { respond } from "../../test/respond";
import {
  canJumpToLatest,
  formatDeadline,
  gameweekPath,
  getDeadline,
  getLatestGameweek,
  getLiveGameweek,
  parseGameweek,
  standingsPath,
} from "@/lib/gameweeks";

beforeEach(() => vi.stubEnv("FPLAPI_URL", "https://api.example"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getLatestGameweek", () => {
  it("is FPL's current gameweek", async () => {
    respond(200, [
      { id: 9, is_current: false },
      { id: 10, is_current: true },
      { id: 11, is_current: false },
    ]);
    await expect(getLatestGameweek()).resolves.toBe(10);
  });

  it("is null before the season's first deadline", async () => {
    respond(200, [{ id: 1, is_current: false }]);
    await expect(getLatestGameweek()).resolves.toBeNull();
  });

  it("throws when fplAPI fails", async () => {
    respond(503, {});
    await expect(getLatestGameweek()).rejects.toThrow(
      "fplAPI returned 503 for gameweeks",
    );
  });
});

describe("parseGameweek", () => {
  it.each([
    ["1", 1],
    ["38", 38],
    ["07", 7],
  ])("reads %s", (raw, event) => {
    expect(parseGameweek(raw)).toBe(event);
  });

  it.each(["0", "39", "100", "abc", "1.5", ""])("rejects %s", (raw) => {
    expect(parseGameweek(raw)).toBeNull();
  });

  it("builds a gameweek's path", () => {
    expect(gameweekPath(5508, 10)).toBe("/leagues/5508/gameweeks/10");
  });
});

describe("getLiveGameweek", () => {
  it("is the current gameweek until FPL has checked its data", async () => {
    respond(200, [
      { id: 9, is_current: false, data_checked: true },
      { id: 10, is_current: true, data_checked: false },
    ]);
    await expect(getLiveGameweek()).resolves.toBe(10);
  });

  it("is null once FPL has checked it, or before the season", async () => {
    respond(200, [{ id: 10, is_current: true, data_checked: true }]);
    await expect(getLiveGameweek()).resolves.toBeNull();
    respond(200, [{ id: 1, is_current: false, data_checked: false }]);
    await expect(getLiveGameweek()).resolves.toBeNull();
  });

  it("is null when fplAPI fails, rather than failing the page", async () => {
    respond(503, {});
    await expect(getLiveGameweek()).resolves.toBeNull();
  });
});

describe("getDeadline", () => {
  it("is a gameweek's deadline from FPL", async () => {
    respond(200, [
      { id: 10, is_current: true, deadline_time: "2026-11-06T18:30:00Z" },
      { id: 11, is_current: false, deadline_time: "2026-11-21T11:00:00Z" },
    ]);
    await expect(getDeadline(11)).resolves.toBe("2026-11-21T11:00:00Z");
  });

  it("is null for a gameweek FPL doesn't list", async () => {
    respond(200, [
      { id: 10, is_current: true, deadline_time: "2026-11-06T18:30:00Z" },
    ]);
    await expect(getDeadline(39)).resolves.toBeNull();
  });
});

describe("formatDeadline", () => {
  it("shows a winter deadline in UK time", () => {
    expect(formatDeadline("2026-11-21T11:00:00Z")).toBe(
      "Deadline Sat 21 Nov, 11:00",
    );
  });

  it("shortens every month to three letters", () => {
    expect(formatDeadline("2026-09-04T17:30:00Z")).toBe(
      "Deadline Fri 4 Sep, 18:30",
    );
  });

  it("shows a summer deadline in UK summer time", () => {
    expect(formatDeadline("2026-08-14T17:30:00Z")).toBe(
      "Deadline Fri 14 Aug, 18:30",
    );
  });
});

describe("canJumpToLatest", () => {
  it("is offered from two gameweeks back", () => {
    expect(canJumpToLatest(15, 17)).toBe(true);
    expect(canJumpToLatest(16, 17)).toBe(false);
    expect(canJumpToLatest(17, 17)).toBe(false);
  });
});

describe("standingsPath", () => {
  it("is the league's standings for the gameweek", () => {
    expect(standingsPath(5508, 3)).toBe("/leagues/5508/standings/gameweeks/3");
  });
});
