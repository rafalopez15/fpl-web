import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHECK_MS,
  checkProgress,
  MAX_CHECKS,
  movesProgress,
  pendingNotice,
} from "@/lib/pending";

describe("pendingNotice", () => {
  it("promises the moves in about a minute while checking", () => {
    const message =
      "We're fetching this league's moves. They'll show here in about a minute.";
    expect(pendingNotice(0)).toBe(message);
    expect(pendingNotice(MAX_CHECKS - 1)).toBe(message);
  });

  it("says to check back once checking stops", () => {
    expect(pendingNotice(MAX_CHECKS)).toBe(
      "We're fetching this league's moves. Check back within the hour.",
    );
  });

  it("stops after about 3 minutes", () => {
    expect(MAX_CHECKS * CHECK_MS).toBe(180_000);
  });
});

describe("movesProgress", () => {
  it.each([
    ["a new league", { pending: true, new: true }, true],
    [
      "a league waiting for the hourly pass",
      { pending: true, new: false },
      false,
    ],
    ["a league with every team in", { pending: false, new: false }, false],
  ])(
    "says whether moves are arriving soon for %s",
    (_, flags, arrivingSoon) => {
      expect(movesProgress({ ...flags, teams: [] })).toEqual({
        arrivingSoon,
        teams: 0,
      });
    },
  );
});

describe("checkProgress", () => {
  afterEach(() => vi.unstubAllGlobals());

  const path = "/leagues/5508/gameweeks/2";

  it("returns the league's progress", async () => {
    const progress = { arrivingSoon: true, teams: 1 };
    const fetch = vi.fn(async () => Response.json(progress));
    vi.stubGlobal("fetch", fetch);
    await expect(checkProgress(path)).resolves.toEqual(progress);
    expect(fetch).toHaveBeenCalledWith(
      `${path}/progress`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it.each([
    ["an error answer", async () => new Response(null, { status: 500 })],
    ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("is null after %s", async (_, fetch) => {
    vi.stubGlobal("fetch", vi.fn(fetch));
    await expect(checkProgress(path)).resolves.toBeNull();
  });
});
