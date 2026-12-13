import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base =
  process.env.BASE_URL || "https://signoff-desk.voloplay.workers.dev";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const owner = await browser.newPage({
    viewport: { width: 1360, height: 850 },
  });
  owner.on("pageerror", console.error);
  owner.setDefaultTimeout(16000);
  await owner.goto(base);
  await owner.locator("nav button").last().click();
  const url = await owner.locator("#link").inputValue();
  await owner.getByText("Close", { exact: true }).click();
  await owner.screenshot({ path: "qa-home.png" });
  let id = 0;
  async function rpc(method, params = {}) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", method, params, id: ++id }),
    });
    const body = await res.text();
    assert.equal(res.status, 200, body.slice(0, 200));
    return JSON.parse(body).result;
  }
  assert.ok(
    (await rpc("initialize", { protocolVersion: "2025-11-25" })).capabilities
      .tools,
  );
  const name = (await rpc("tools/list")).tools[0].name;
  const data = {
    client: "Northline Studio",
    title: "Campaign formats",
    scope: "Two extra exports and one revision",
    amount: 450,
    currency: "USD",
    timeline: "Two business days",
  };
  assert.ok(
    (await rpc("tools/call", { name, arguments: { ...data, amount: -1 } }))
      .isError,
  );
  assert.ok(!(await rpc("tools/call", { name, arguments: data })).isError);
  console.log(
    "MCP initialize, discovery, fee validation and draft creation passed",
  );
  await owner.locator(".row").waitFor();
  await owner.screenshot({ path: "qa-draft.png" });
  await owner.locator(".row").click();
  await owner.locator("[name=amount]").fill("475");
  await owner.screenshot({ path: "qa-edit.png" });
  await owner.locator("[value=publish]").click();
  const link = await owner.locator("#link").inputValue();
  const client = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  client.setDefaultTimeout(12000);
  await client.goto(link);
  await client.getByText("Approve $475.00").waitFor();
  assert.ok(
    await client.evaluate(() => document.body.scrollWidth <= innerWidth),
  );
  await client.screenshot({ path: "qa-client.png" });
  await client.fill("[name=by]", "Test Client");
  await client.fill("[name=note]", "Include source file");
  await client.screenshot({ path: "qa-review.png", fullPage: true });
  await client.getByText("Request changes").click();
  await client.getByText("Print record").waitFor();
  await owner.reload();
  await owner.getByText("Changes requested", { exact: true }).last().click();
  await owner
    .locator("[name=scope]")
    .fill("Two extra exports, source file and one revision");
  await owner.screenshot({ path: "qa-edit.png" });
  await owner.locator("[value=publish]").click();
  const next = await owner.locator("#link").inputValue();
  assert.notEqual(link, next);
  await client.reload();
  await client.getByText("Link expired or withdrawn.").waitFor();
  await client.goto(base);
  await client.goto(next);
  await client.fill("[name=by]", "Test Client");
  await client.getByText("Approve $475.00").click();
  await client.getByText("Print record").waitFor();
  const [, space, order, token] = new URL(next).hash.slice(1).split("/");
  const replay = await fetch(base + "/review/" + space, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: order, token, by: "Other", action: "Approved" }),
  });
  assert.equal(replay.status, 400);
  await owner.reload();
  await owner.locator(".row .Approved").waitFor();
  await owner.screenshot({ path: "qa-approved.png" });
  console.log(
    "Edit, mobile review, revision, expired link, approval, duplicate rejection and persisted status passed",
  );
} finally {
  await browser.close();
}
