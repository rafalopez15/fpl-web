import { describe, expect, it } from "vitest";
import { MAX_REFRESHES, pendingNotice, REFRESH_MS } from "@/lib/pending";

describe("pendingNotice", () => {
  it("promises the moves in about a minute while refreshing", () => {
    const message =
      "We're fetching this league's moves. They'll show here in about a minute.";
    expect(pendingNotice(0)).toBe(message);
    expect(pendingNotice(MAX_REFRESHES - 1)).toBe(message);
  });

  it("says to check back once refreshing stops", () => {
    expect(pendingNotice(MAX_REFRESHES)).toBe(
      "We're fetching this league's moves. Check back within the hour.",
    );
  });

  it("stops after about 3 minutes", () => {
    expect(MAX_REFRESHES * REFRESH_MS).toBe(180_000);
  });
});
