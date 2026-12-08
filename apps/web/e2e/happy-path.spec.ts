import { expect, test } from "@playwright/test";

test("compare CAD→EUR live, filter, open details, re-price, pause", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Best right now/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Best recipient amount")).not.toHaveText("—");
  await expect(page.getByText("Live", { exact: true })).toBeVisible();

  // The board lists stablecoin routes alongside Wise and banks
  const board = page.getByRole("region", { name: /All options/ });
  await page.getByRole("radio", { name: /^Apps/ }).click();
  await expect(board.getByRole("button", { name: /Wise/ })).toBeVisible();

  // Details drawer
  await board.getByRole("button", { name: /Wise/ }).click();
  const drawer = page.locator("dialog[open]");
  await expect(drawer.getByText("Steps")).toBeVisible();
  await page.keyboard.press("Escape");

  // Changing the amount re-prices every route
  const before = await page.getByLabel("Best recipient amount").innerText();
  await page.getByLabel("You send").fill("100000");
  await expect(page.getByLabel("Best recipient amount")).not.toHaveText(before, { timeout: 15_000 });

  // Pausing stops the live loop
  await page.getByRole("radio", { name: "Pause" }).click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();

  // Speed vs. value chart, then the sources page with outbound links
  await expect(page.getByRole("heading", { name: "Speed vs. value" })).toBeVisible();
  await page.getByRole("link", { name: "Sources" }).click();
  await expect(page.getByRole("heading", { name: "Sources & method" })).toBeVisible();
  await expect(page.getByRole("link", { name: /endpoint/ }).first()).toHaveAttribute("target", "_blank");
  await expect(page.getByRole("heading", { name: "Method" })).toBeVisible();
});

test("phone width: no horizontal page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Best right now/ })).toBeVisible({ timeout: 30_000 });
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw);
});
