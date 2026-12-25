const { chromium } = require("playwright");
(async () => {
  let b = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
    }),
    p = await b.newPage({ ignoreHTTPSErrors: true });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 130));
  });
  await p.goto("http://localhost:3000");
  await p.waitForTimeout(4500);
  await p.screenshot({ path: "/tmp/page.png" });
  await p.locator(".stop").first().click();
  await p.locator("#bookmark").click();
  await p.waitForTimeout(400);
  await p.reload();
  await p.getByText("Saved", { exact: true }).click();
  await p.locator("dialog button").last().waitFor();
  console.log(await p.locator("dialog").innerText());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("dialog h2 button").click();
  await p.locator("#toggle").click();
  console.log(await p.locator("#toggle").innerText());
  await b.close();
})();
