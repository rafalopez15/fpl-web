import type { Page } from "@playwright/test";

// Through the header's links, or the menu on phones.
export async function navigate(page: Page, name: string) {
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name })
    .click();
}
