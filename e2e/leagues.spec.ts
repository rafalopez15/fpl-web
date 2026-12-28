import { expect, test, type Page, type Request } from "@playwright/test";
import { navigate } from "./navigate";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
// Next keeps visited pages hidden in the DOM, and getByText would match them.
const main = (page: Page) => page.getByRole("main");
const views = (page: Page) =>
  page.getByRole("navigation", { name: "League view" });

test("switches between a league's moves and standings", async ({ page }) => {
  await page.goto("/leagues/5508");
  await expect(
    views(page).getByRole("link", { name: "Moves" }),
  ).toHaveAttribute("aria-current", "page");

  await views(page).getByRole("link", { name: "Standings" }).click();
  await expect(page).toHaveURL("/leagues/5508/standings");
  await expect(page).toHaveTitle("FPLDev standings · FPL Social");
  await expect(
    views(page).getByRole("link", { name: "Standings" }),
  ).toHaveAttribute("aria-current", "page");

  await views(page).getByRole("link", { name: "Moves" }).click();
  await expect(page).toHaveURL("/leagues/5508");
});

test("shows the standings, with teams that joined apart", async ({ page }) => {
  await page.goto("/leagues/5508/standings");
  await expect(heading(page)).toHaveText("FPLDev");

  const rows = main(page).getByRole("table").getByRole("row");
  await expect(rows).toHaveText([
    /Rank\s*Team\s*GW\s*Total/,
    /1, up 1 place\s*VARiables\s*70\s*140/,
    /2, down 1 place\s*Expected Toulouse\s*–\s*120/,
  ]);
  await expect(main(page).getByText("Updated 5 min ago")).toBeVisible();

  const joined = main(page).getByRole("region", {
    name: "Joined this gameweek",
  });
  await expect(joined.getByRole("link")).toHaveText(["Late Arrivals"]);
  await expect(joined).toContainText("Ranked after FPL's next update.");
});

test("shows your rank and your row, with your team remembered", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "team", value: "123456", url: baseURL }]);
  await page.goto("/leagues/5508/standings");
  await expect(main(page).locator(".your-rank")).toHaveText("Your rank 1 of 3");
  const yours = main(page).getByRole("row", { name: /VARiables/ });
  await expect(yours).toHaveClass("your-row");
  await expect(yours.getByRole("link")).toHaveAccessibleName(
    /^VARiables\s*, your team$/,
  );
  await expect(main(page).locator("tr.your-row")).toHaveCount(1);

  // Outside the top 50: the rank comes from the team, and no row is tinted.
  await page.goto("/leagues/5510/standings");
  await expect(main(page).locator(".your-rank")).toHaveText(
    "Your rank 1,234 of 60,000",
  );
  await expect(main(page).locator("tr.your-row")).toHaveCount(0);
});

test("shows only the standings without a remembered team", async ({ page }) => {
  await page.goto("/leagues/5508/standings");
  await expect(heading(page)).toHaveText("FPLDev");
  await expect(main(page).getByText("Your rank")).toHaveCount(0);
  await expect(main(page).locator("tr.your-row")).toHaveCount(0);
});

test("shows how the table moved from one gameweek to the next", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "team", value: "123456", url: baseURL }]);
  await page.goto("/leagues/5514/standings");
  const rows = main(page).getByRole("table").getByRole("row");
  await expect(gameweekBar(page)).toContainText("Gameweek 3");
  await expect(rows).toHaveText([
    /Rank/,
    /1, up 1 place\s*VARiables/,
    /2, down 1 place\s*Expected Toulouse/,
    /3, down 2 places\s*Level Pegging/,
    /4\s*Started Late/,
  ]);

  // Ties share a rank, and a team created later comes last without one.
  await gameweekBar(page).getByRole("link", { name: "Gameweek 2" }).click();
  await expect(page).toHaveURL("/leagues/5514/standings/gameweeks/2");
  await expect(page).toHaveTitle(
    "Moving League standings after Gameweek 2 · FPL Social",
  );
  await expect(rows).toHaveText([
    /Rank/,
    /^1, up 2 places\s*Expected Toulouse\s*40\s*80$/,
    /^1, up 1 place\s*Level Pegging\s*35\s*80$/,
    /^3, down 2 places\s*VARiables, your team\s*20\s*70$/,
    /^–\s*Started Late\s*–\s*–$/,
  ]);
  await expect(main(page).locator(".your-rank")).toHaveText("Your rank 3 of 3");
  await expect(main(page).getByText("Updated")).toHaveCount(0);

  await gameweekBar(page).getByRole("link", { name: "Gameweek 1" }).click();
  await expect(page).toHaveURL("/leagues/5514/standings/gameweeks/1");
  await expect(rows.nth(1)).toHaveText(/^1\s*VARiables/);
  await expect(
    gameweekBar(page).getByRole("link", { name: "Gameweek 0" }),
  ).toHaveCount(0);

  await page.goto("/leagues/5514/standings/gameweeks/3");
  await expect(rows.nth(1)).toHaveText(/1, up 1 place\s*VARiables/);
  await expect(main(page).getByText("Updated 5 min ago")).toBeVisible();
});

test("offers no gameweek before the league started", async ({ page }) => {
  await page.goto("/leagues/5515/standings/gameweeks/2");
  await expect(main(page).getByRole("row")).toHaveCount(3);
  await expect(gameweekBar(page).getByRole("link")).toHaveCount(1);

  await page.goto("/leagues/5515/standings/gameweeks/1");
  await expect(page).toHaveURL("/leagues/5515/standings");
});

test("offers only today's table for a league over 50 teams", async ({
  page,
}) => {
  await page.goto("/leagues/5510/standings/gameweeks/2");
  await expect(page).toHaveURL("/leagues/5510/standings");
  await expect(main(page)).toContainText("Showing the top 50 teams");
  await expect(gameweekBar(page)).toHaveCount(0);
});

test("says when a past table isn't ready", async ({ page }) => {
  await page.goto("/leagues/5512/standings/gameweeks/2");
  await expect(heading(page)).toHaveText("Stuck League");
  await expect(main(page)).toContainText(
    "This gameweek's table isn't ready yet.",
  );
  await expect(main(page).getByRole("table")).toHaveCount(0);
});

test("opens a team's page from anywhere in its row", async ({ page }) => {
  await page.goto("/leagues/5508/standings");
  await main(page)
    .getByRole("row", { name: /Expected Toulouse/ })
    .getByRole("cell", { name: "120" })
    // The team link covers the row, so Playwright sees it intercept the cell's click.
    .click({ force: true });
  await expect(page).toHaveURL("/teams/10");
  await expect(heading(page)).toHaveText("Expected Toulouse");
});

test("gives link-preview bots a 404 for standings of a league that doesn't exist", async ({
  request,
}) => {
  const response = await request.get("/leagues/999/standings", {
    headers: { "User-Agent": "WhatsApp/2.23" },
  });
  expect(response.status()).toBe(404);
});

// Leagues in the stand-in fplAPI (e2e/fplapi.ts), one per scenario.
const STAND_IN = `http://localhost:${process.env.FIXTURE_PORT ?? 4010}`;
const FPLDEV = 5508;
const ARRIVING = 5509;
const BIG = 5510;
const LIVE = 5511;
const FLAKY = 5600;

const gameweekBar = (page: Page) =>
  page.getByRole("navigation", { name: "Gameweek" });

const card = (page: Page, team: string | RegExp) =>
  main(page).getByRole("listitem").filter({ hasText: team });

test("hides and shows transfers, one card or all", async ({ page }) => {
  await page.goto(`/leagues/${FPLDEV}`);
  const isak = main(page).getByText("Isak");
  const saka = card(page, "Expected Toulouse").getByText("Saka");
  await expect(isak).toBeVisible();

  // The button is server-rendered, so a click before hydration does nothing.
  await expect(async () => {
    await main(page)
      .getByRole("button", { name: "Hide VARiables’s transfers" })
      .click();
    await expect(isak).toBeHidden({ timeout: 1000 });
  }).toPass();
  await expect(saka).toBeVisible();
  await main(page)
    .getByRole("button", { name: "Show VARiables’s transfers" })
    .click();
  await expect(isak).toBeVisible();

  await main(page).getByRole("button", { name: "Collapse all" }).click();
  await expect(isak).toBeHidden();
  await expect(saka).toBeHidden();
  await main(page).getByRole("button", { name: "Expand all" }).click();
  await expect(isak).toBeVisible();
  await expect(saka).toBeVisible();
});

test("steps back a gameweek and forward to the latest", async ({ page }) => {
  await page.goto(`/leagues/${FPLDEV}`);
  const stepper = page.getByRole("navigation", { name: "Gameweek" });
  await expect(stepper).toContainText("Gameweek 3");
  await expect(stepper.getByRole("link")).toHaveCount(1);

  await stepper.getByRole("link", { name: "Gameweek 2" }).click();
  await expect(page).toHaveURL(`/leagues/${FPLDEV}/gameweeks/2`);
  await expect(stepper).toContainText("Gameweek 2");

  await stepper.getByRole("link", { name: "Gameweek 3" }).click();
  await expect(page).toHaveURL(`/leagues/${FPLDEV}/gameweeks/3`);
  await expect(stepper).toContainText("Gameweek 3");
  await expect(stepper.getByRole("link", { name: "Gameweek 4" })).toHaveCount(
    0,
  );
});

for (const path of ["/leagues/5514", "/leagues/5514/standings"]) {
  test(`jumps to the latest gameweek on ${path}`, async ({ page }) => {
    const latest = gameweekBar(page).getByRole("link", {
      name: "Latest gameweek",
    });
    // One gameweek back, the next arrow does the same.
    await page.goto(`${path}/gameweeks/2`);
    await expect(gameweekBar(page)).toContainText("Gameweek 2");
    await expect(latest).toHaveCount(0);

    await page.goto(`${path}/gameweeks/1`);
    await latest.click();
    await expect(page).toHaveURL(`${path}/gameweeks/3`);
    await expect(gameweekBar(page)).toContainText("Gameweek 3");
    await expect(latest).toHaveCount(0);
  });
}

test("shows each team's gameweek points and season total", async ({ page }) => {
  await page.goto(`/leagues/${FPLDEV}`);
  const varTeam = card(page, "VARiables");
  await expect(varTeam).toContainText("64 pts");
  await expect(varTeam).toContainText("Total 140");
  await expect(gameweekBar(page)).not.toContainText("Live");

  await page.goto(`/leagues/${FPLDEV}/gameweeks/2`);
  await expect(card(page, "VARiables")).toContainText("47 pts");
  await expect(card(page, "Expected Toulouse")).toContainText("39 pts");
});

test("marks the gameweek live while points can change", async ({ page }) => {
  await page.goto(`/leagues/${LIVE}`);
  await expect(card(page, "Expected Toulouse")).toContainText("71 pts");
  await expect(gameweekBar(page)).toContainText("Gameweek 3 Live");

  // Only the latest gameweek's points can be live.
  await gameweekBar(page).getByRole("link", { name: "Gameweek 2" }).click();
  await expect(gameweekBar(page)).toContainText("Gameweek 2");
  await expect(gameweekBar(page)).not.toContainText("Live");
});

test("marks a team that joined after the gameweek", async ({ page }) => {
  await page.goto(`/leagues/${FPLDEV}`);
  await expect(card(page, "Late Arrivals")).toContainText("New to the league");
  await expect(card(page, "Late Arrivals")).not.toContainText("pts");
  await expect(card(page, "Late Arrivals")).toContainText(
    "Joined after this gameweek",
  );
});

test("shows which teams' moves are still arriving", async ({ page }) => {
  await page.clock.install();
  await page.goto(`/leagues/${ARRIVING}`);
  await expect(heading(page)).toHaveText("Still Arriving");
  const waiting = card(page, "Expected Toulouse");
  await expect(waiting).toContainText("Moves arriving");
  await expect(waiting.locator(".blurred-moves")).toBeVisible();
  await expect(waiting).not.toContainText("pts");
  await expect(card(page, "VARiables").locator(".blurred-moves")).toHaveCount(
    0,
  );
  await expect(card(page, "VARiables")).toContainText("1 transfer");
  await expect(main(page).getByText("Moves arriving")).toHaveCount(1);

  // Plain text once the page stops checking for more.
  await runOutOfChecks(page, ARRIVING);
  await expect(waiting).toContainText("Moves arriving within the hour");
  await expect(main(page).locator(".blurred-moves")).toHaveCount(0);
});

test("shows the top 50 of a league over 50 teams", async ({ page }) => {
  await page.goto(`/leagues/${BIG}`);
  await expect(main(page)).toContainText("Mini-league · 50+ teams");
  await expect(main(page)).toContainText("Leagues up to 50 teams for now.");
  await expect(main(page)).toContainText(
    "Top 50 teams · Updated hourly by FPL",
  );
  await expect(card(page, /Team \d+/)).toHaveCount(50);
});

test("shows the error state, and retries once fplAPI answers", async ({
  page,
  request,
}, testInfo) => {
  const id = FLAKY + testInfo.parallelIndex;
  await request.post(`${STAND_IN}/failing/${id}`);
  try {
    await page.goto(`/leagues/${id}`);
    await expect(heading(page)).toHaveText("Couldn't load this league");

    // fplAPI recovers before Try again; the finally only cleans up after a failure.
    await request.delete(`${STAND_IN}/failing/${id}`);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(heading(page)).toHaveText("Flaky");
  } finally {
    await request.delete(`${STAND_IN}/failing/${id}`);
  }
});

test("serves the league's share image", async ({ page, request }) => {
  await page.goto(`/leagues/${FPLDEV}`);
  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  const url = new URL(image!);
  const response = await request.get(url.pathname + url.search);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
});

test("lists the leagues you opened, most recent first", async ({ page }) => {
  await page.goto("/leagues");
  await expect(
    main(page).getByRole("region", { name: "Recent leagues" }),
  ).toHaveCount(0);

  await page.goto("/leagues/5509");
  await expect(heading(page)).toHaveText("Still Arriving");
  await page.goto("/leagues/999");
  await page.goto("/leagues/5508/standings");
  await expect(heading(page)).toHaveText("FPLDev");

  await page.goto("/leagues");
  const recent = main(page).getByRole("region", { name: "Recent leagues" });
  await expect(recent.getByRole("link")).toHaveText([
    /FPLDev\s*3 teams/,
    /Still Arriving\s*2 teams/,
  ]);
  await recent.getByRole("link", { name: /Still Arriving/ }).click();
  await expect(page).toHaveURL("/leagues/5509");
});

test("counts opening a league, not a prefetch of its link", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "team", value: "123456", url: baseURL }]);
  const prefetched = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/leagues/") &&
      r.request().headers()["next-router-prefetch"] !== undefined,
  );
  await page.goto("/teams/123456");
  await prefetched;
  const cookies = await context.cookies();
  expect(cookies.map((c) => c.name)).not.toContain("leagues");

  await main(page)
    .getByRole("link", { name: /FPLDev/ })
    .click();
  await expect(heading(page)).toHaveText("FPLDev");

  await page.goto("/leagues");
  const recent = main(page).getByRole("region", { name: "Recent leagues" });
  await expect(recent.getByRole("link")).toHaveText([/FPLDev/]);
});

test("remembers a league opened with the form", async ({ page }) => {
  await page.goto("/leagues/5509");
  await expect(heading(page)).toHaveText("Still Arriving");

  await page.goto("/leagues");
  await page.getByLabel("Your mini-league").fill("5508");
  await page.getByRole("button", { name: "Open" }).click();
  await expect(heading(page)).toHaveText("FPLDev");

  await page.goto("/leagues");
  const recent = main(page).getByRole("region", { name: "Recent leagues" });
  await expect(recent.getByRole("link")).toHaveText([
    /FPLDev/,
    /Still Arriving/,
  ]);
});

test("updates the recent leagues on the way back through the header", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "team", value: "123456", url: baseURL }]);
  const recent = main(page).getByRole("region", { name: "Recent leagues" });

  await page.goto("/leagues");
  // The saved team's link replaces the header's fallback as the page streams in.
  await expect(page.locator('a.nav-link[href="/teams"]')).toHaveCount(0);
  await navigate(page, "Your team");
  await main(page)
    .getByRole("link", { name: /FPLDev/ })
    .click();
  await expect(heading(page)).toHaveText("FPLDev");
  await navigate(page, "Leagues");
  await expect(recent.getByRole("link")).toHaveText([/FPLDev/]);

  await page.goto("/leagues/5509");
  await expect(heading(page)).toHaveText("Still Arriving");
  await page.goto("/leagues");
  await recent.getByRole("link", { name: /FPLDev/ }).click();
  await expect(heading(page)).toHaveText("FPLDev");
  await navigate(page, "Leagues");
  await expect(recent.getByRole("link")).toHaveText([
    /FPLDev/,
    /Still Arriving/,
  ]);
});

// A page asking whether more moves are in.
const isCheck = (id: number) => (request: Request) =>
  new URL(request.url()).pathname === `/leagues/${id}/gameweeks/3/progress`;

// Counts the requests a page makes from now on.
function count(page: Page, matches: (request: Request) => boolean) {
  const seen = { requests: 0 };
  page.on("request", (r) => {
    if (matches(r)) seen.requests += 1;
  });
  return seen;
}

async function runOutOfChecks(page: Page, id: number) {
  const checks = count(page, isCheck(id));
  await expect
    .poll(
      async () => {
        await page.clock.runFor(12_000);
        return checks.requests;
      },
      { intervals: [50], timeout: 20_000 },
    )
    .toBe(15);
}

// Lets checks run until the text shows.
async function waitThroughChecks(page: Page, text: string) {
  await expect(async () => {
    await page.clock.runFor(12_000);
    await expect(main(page).getByText(text)).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

test("shows a new league's moves as they arrive, without reloading", async ({
  page,
  request,
}, testInfo) => {
  const id = 5700 + testInfo.parallelIndex;
  const arrive = (teams: number) =>
    request.post(`${STAND_IN}/arrived/${id}/${teams}`);
  await arrive(0);
  await page.clock.install();
  await page.goto(`/leagues/${id}`);
  const notice = main(page).getByText(/They'll show here in about a minute/);
  await expect(notice).toBeVisible();

  await arrive(1);
  await waitThroughChecks(page, "Isak");
  await expect(notice).toHaveCount(0);
  await expect(main(page).getByText(/Moves arriving/)).toHaveCount(1);

  await arrive(2);
  await waitThroughChecks(page, "Palmer");
  await expect(main(page).getByText(/Moves arriving/)).toHaveCount(0);

  const checks = count(page, isCheck(id));
  await page.clock.runFor(30_000);
  expect(checks.requests).toBe(0);
});

test("keeps the moves on screen when a check fails, and tries again", async ({
  page,
  request,
}, testInfo) => {
  const id = 5750 + testInfo.parallelIndex;
  const arrive = (teams: number) =>
    request.post(`${STAND_IN}/arrived/${id}/${teams}`);
  await arrive(1);
  await page.clock.install();
  await page.goto(`/leagues/${id}`);
  await expect(main(page).getByText("Isak")).toBeVisible();

  await request.post(`${STAND_IN}/failing/${id}`);
  try {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          new URL(r.url()).pathname.startsWith(`/leagues/${id}`) &&
          r.request().headers()["next-router-prefetch"] === undefined,
      ),
      page.clock.runFor(12_000),
    ]);
    await response.finished();
  } finally {
    await request.delete(`${STAND_IN}/failing/${id}`);
  }
  await expect(main(page).getByText("Isak")).toBeVisible();

  await arrive(2);
  await waitThroughChecks(page, "Palmer");
  await expect(main(page).getByText("Isak")).toBeVisible();
});

test("stops checking a new league that stays pending", async ({ page }) => {
  await page.clock.install();
  await page.goto("/leagues/5512");
  const notice = main(page).getByText(/We're fetching this league's moves/);
  await expect(notice).toContainText("in about a minute");
  await expect(main(page).locator(".blurred-moves")).toHaveCount(2);

  await runOutOfChecks(page, 5512);
  await expect(notice).toContainText("Check back within the hour.");
  await expect(main(page).locator(".blurred-moves")).toHaveCount(0);

  const checks = count(page, isCheck(5512));
  await page.clock.runFor(60_000);
  expect(checks.requests).toBe(0);
});

for (const [name, path] of [
  ["a pending league that isn't new", "/leagues/5513"],
  ["a pending earlier gameweek", "/leagues/5512/gameweeks/2"],
]) {
  test(`promises nothing soon for ${name}`, async ({ page }) => {
    await page.clock.install();
    await page.goto(path);
    await expect(
      main(page).getByText(/Check back within the hour/),
    ).toBeVisible();
    await expect(main(page).locator(".blurred-moves")).toHaveCount(0);
    const checks = count(page, (r) =>
      new URL(r.url()).pathname.endsWith("/progress"),
    );
    await page.clock.runFor(30_000);
    expect(checks.requests).toBe(0);
  });
}
