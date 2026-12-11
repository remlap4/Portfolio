// Run with Playwright available: node tests/browser.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.PORTFOLIO_URL || "http://127.0.0.1:8000/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    (await page.locator("h1").textContent()).replace(/\s/g, ""),
    "PalmerZukermanSchure.",
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollHeight <= innerHeight,
    ),
    true,
    "Home should fit desktop viewport",
  );
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.locator(".resume-note").click();
  assert.equal(await page.locator(".resume-menu").getAttribute("open"), "");
  for (const link of await page.locator(".resume-options a").all()) {
    // Fetch resolved URLs: nested paths and spaces must work on GitHub Pages, too.
    const href = await link.evaluate((el) => el.href);
    const pdf = await context.request.get(href);
    assert.equal(pdf.status(), 200);
    assert.ok((await pdf.body()).subarray(0, 4).toString() === "%PDF");
  }
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".resume-menu").getAttribute("open"), null);
  await page.locator("#nav-work").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await page.locator(".work-card:visible").count(), 6);
  await page.getByRole("button", { name: "Internships 2" }).click();
  assert.equal(await page.locator(".work-card:visible").count(), 2);
  await page.reload();
  assert.equal(await page.locator(".work-card:visible").count(), 2);
  await page
    .getByRole("link", { name: "Finding faults before they spread" })
    .click();
  assert.ok(page.url().endsWith("/projects/bell/"));
  assert.equal(
    await page.locator("#nav-work").getAttribute("aria-current"),
    "page",
  );
  await page.goBack();
  assert.equal(await page.locator(".work-card:visible").count(), 2);
  await page.getByRole("button", { name: "All work 6" }).click();
  await page.goBack();
  assert.equal(await page.locator(".work-card:visible").count(), 2);
  const routes = [
    "",
    "work/",
    "about/",
    "contact/",
    "quiz/",
    "projects/order-book/",
    "projects/nba-odds/",
    "projects/bell/",
    "projects/federated-learning/",
    "projects/expression-recognition/",
    "projects/canfar/",
  ];
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (theme) => localStorage.setItem("portfolio-theme", theme),
      theme,
    );
    for (const route of routes) {
      await page.goto(base + route);
      assert.equal(await page.locator("h1").count(), 1, route);
      assert.equal(
        await page.locator("html").getAttribute("data-theme"),
        theme,
      );
      for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${theme} overflow ${route} at ${width}`,
        );
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  assert.equal(await menu.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  await menu.click();
  await page.locator("#nav-about").click();
  assert.ok(page.url().endsWith("/about/"));
  assert.equal(await page.locator(".sidebar").isVisible(), false);
  await page.goto(base + "quiz/");
  for (let i = 0; i < 5; i++) {
    await page.locator(".answer").first().click();
    assert.equal(await page.locator(".answer:disabled").count(), 3);
    assert.ok((await page.locator(".feedback").textContent()).length > 20);
    await page.locator(".quiz-next").click();
  }
  assert.ok(
    (await page.locator("#quiz-content h3").textContent()).includes("/ 5"),
  );
  await page.locator(".quiz-restart").click();
  assert.equal(
    await page.locator(".progress").textContent(),
    "Question 1 of 5",
  );
  await page.goto(base + "projects/order-book/");
  assert.equal(await page.locator("#mode").inputValue(), "guided");
  for (const [scenario, steps, live] of [
    ["fifo", 3, "1"],
    ["sweep", 4, "2"],
    ["replace", 5, "1"],
  ]) {
    await page.locator(`[data-scenario="${scenario}"]`).click();
    for (let i = 0; i < steps; i++) await page.locator("#step").click();
    assert.equal(await page.locator("#live-count").textContent(), live);
    assert.equal(await page.locator("#run-status").textContent(), "Complete");
  }
  await page.locator(".back-link").click();
  assert.ok(page.url().endsWith("/work/"));
  await page.goto(base + "#about");
  await page.waitForURL("**/about/");
  const nojs = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await nojs.goto(base);
  assert.ok(await nojs.locator("#nav-work").isVisible());
  await nojs.locator("#nav-work").click();
  assert.equal(await nojs.locator(".work-card:visible").count(), 6);
  await nojs.getByRole("link", { name: "Making sense of NBA odds" }).click();
  assert.ok(
    await nojs
      .getByRole("heading", { name: "The setting: one game, different prices", exact: true })
      .isVisible(),
  );
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(
    "PASS: 11 pages, both themes, 5 widths, persistent filters/theme, history, mobile menu, PDF downloads, quiz, demo scenarios, old bookmarks, no-JS navigation, no browser errors.",
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
