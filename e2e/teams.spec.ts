import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
// Next keeps visited pages hidden in the DOM, and getByText would match them.
const main = (page: Page) => page.getByRole("main");
const field = (page: Page) => page.getByLabel("Manager ID");

async function navigate(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name })
    .click();
}

async function find(page: Page, id: string) {
  await field(page).fill(id);
  await page.getByRole("button", { name: "Find team" }).click();
}

test("links a team by its ID, then unlinks it", async ({ page }) => {
  await page.goto("/teams");
  await expect(heading(page)).toHaveText("Link your FPL team");

  await find(page, "999");
  await expect(page.locator("#team-error")).toHaveText(
    "No FPL team with that ID. Check the number and try again.",
  );

  await find(page, "503");
  await expect(page.locator("#team-error")).toContainText(
    "FPL is down or updating",
  );

  // A pasted FPL address works too.
  await find(page, "https://fantasy.premierleague.com/entry/10/event/9");
  await expect(main(page).getByText("Expected Toulouse")).toBeVisible();

  // "Not my team" starts over.
  await find(page, "10");
  await expect(main(page).getByText("Is this your team?")).toBeVisible();
  await expect(main(page).getByText("540 pts · Rank 2,004,118")).toBeVisible();
  await page.getByRole("button", { name: "Not my team" }).click();
  await expect(page.getByRole("button", { name: "Find team" })).toBeVisible();

  await find(page, "123456");
  await page.getByRole("button", { name: "Link team" }).click();
  await expect(page).toHaveURL("/teams/123456");
  await expect(heading(page)).toHaveText("VARiables");
  await expect(
    main(page).getByText("Your FPL team", { exact: true }),
  ).toBeVisible();

  // Your team and / open it now.
  await page.goto("/");
  await expect(page).toHaveURL("/teams/123456");

  await page.getByRole("button", { name: "Unlink team" }).click();
  await expect(
    page.getByRole("heading", { name: "Unlink VARiables?" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unlink team" })
    .click();
  await expect(page).toHaveURL("/teams");
  await expect(heading(page)).toHaveText("Link your FPL team");
  await navigate(page, "Your team");
  await expect(page).toHaveURL("/teams");
  await page.goto("/");
  await expect(page).toHaveURL("/leagues");
});

test("makes someone else's team yours when none is linked", async ({
  page,
  context,
}) => {
  await page.goto("/teams/10");
  await expect(heading(page)).toHaveText("Expected Toulouse");
  await expect(main(page).getByText("FPL team", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Squad" })).toBeVisible();
  await page.getByRole("button", { name: "Link team" }).click();
  await expect(
    main(page).getByText("Your FPL team", { exact: true }),
  ).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === "team")?.value).toBe(
    "10",
  );

  // With a team linked, another team's page doesn't offer it.
  await page.goto("/teams/123456");
  await expect(heading(page)).toHaveText("VARiables");
  await expect(main(page).getByText("Is this your team?")).toHaveCount(0);
});

// The stand-in's gameweek 2 is current and not yet checked by FPL.
test("marks the gameweek's points live", async ({ page }) => {
  await page.goto("/teams/123456");
  const points = main(page).getByRole("definition").last();
  await expect(points).toHaveText(/^\d+\s+Live$/);
});

test("lists a team's leagues, private ones opening on their moves", async ({
  page,
}) => {
  await page.goto("/teams/123456");
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([
    "Leagues",
    "General leagues",
    "Squad",
    "Transfers",
  ]);

  const leagues = main(page).getByRole("region", {
    name: "Leagues",
    exact: true,
  });
  // Visually hidden text breaks the accessible name with spaces before commas.
  const names = [
    /^Just Made\s*, not ranked yet$/,
    /^FPLDev\s*, rank 1\s*, up 1 place$/,
    /^Big League\s*, rank 1,234\s*, down 134 places$/,
  ];
  await expect(leagues.getByRole("link")).toHaveCount(names.length);
  for (const [i, name] of names.entries()) {
    await expect(leagues.getByRole("link").nth(i)).toHaveAccessibleName(name);
  }
  await expect(leagues.getByRole("link").nth(1)).toHaveText(/^FPLDev\s*1/);
  const overall = main(page)
    .getByRole("region", { name: "General leagues" })
    .getByRole("link");
  await expect(overall).toHaveAccessibleName(
    /^Overall\s*, rank 1,571,477\s*, up \d+ places$/,
  );
  // A general league is always too big for moves.
  await expect(overall).toHaveAttribute("href", /\/standings$/);

  await leagues.getByRole("link", { name: /FPLDev/ }).click();
  await expect(page).toHaveURL("/leagues/5508");
  await expect(heading(page)).toHaveText("FPLDev");
  await expect(
    page
      .getByRole("navigation", { name: "League view" })
      .getByRole("link", { name: "Moves" }),
  ).toHaveAttribute("aria-current", "page");
});

test("shows Team not found for a team FPL doesn't have", async ({
  page,
  request,
}) => {
  await page.goto("/teams/999");
  await expect(heading(page)).toHaveText("Team not found");
  const response = await request.get("/teams/999", {
    headers: { "User-Agent": "WhatsApp/2.23" },
  });
  expect(response.status()).toBe(404);
});

test("shows the error state when FPL is down", async ({ page }) => {
  await page.goto("/teams/503");
  await expect(heading(page)).toHaveText("Couldn't load this team");
});
