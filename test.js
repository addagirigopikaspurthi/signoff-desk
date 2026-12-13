import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const base =
  process.env.BASE_URL || "https://signoff-desk.voloplay.workers.dev";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const owner = await browser.newPage({
    viewport: { width: 1360, height: 850 },
  });
  owner.on("pageerror", console.error);
  owner.setDefaultTimeout(16000);
  await owner.goto(base + "/#connect");
  const url = await owner.locator("#link").inputValue();
  await owner.getByText("Close", { exact: true }).click();
  await owner.screenshot({ path: "qa-home.png" });
  await owner.locator("nav button").last().click();
  const sdk = new Client({ name: "signoff-check", version: "1.0.0" });
  await sdk.connect(new StreamableHTTPClientTransport(new URL(url)));
  await sdk.ping();
  const name = "create_change_order";
  assert.deepEqual(
    (await sdk.listTools()).tools.map((t) => t.name),
    [name],
  );
  const data = {
    client: "Northline Studio",
    title: "Campaign formats",
    scope: "Two extra exports and one revision",
    amount: 450,
    currency: "USD",
    timeline: "Two business days",
  };
  assert.ok(
    (await sdk.callTool({ name, arguments: { ...data, amount: -1 } })).isError,
  );
  const result = await sdk.callTool({ name, arguments: data });
  assert.ok(!result.isError);
  assert.ok(result.content[0].text.includes(base + "/#order/"));
  await sdk.close();
  await owner.locator("dialog").waitFor({ state: "hidden" });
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
  await owner.bringToFront();
  await owner
    .locator("dialog")
    .getByText(/Feedback from Test Client/)
    .waitFor();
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
  await owner.locator(".row").click();
  await owner.getByText("Revision history").click();
  await owner
    .locator(".history")
    .getByText(/Include source file/)
    .waitFor();
  const record = await (
    await fetch(base + "/review/" + space, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: order, token, action: "view" }),
    })
  ).json();
  assert.equal(record.amount, 475);
  assert.equal(record.status, "Approved");
  assert.ok(!JSON.stringify(record).includes("Include source file"));
  await owner.getByText("Close", { exact: true }).click();
  await owner.getByText("Workspace", { exact: true }).click();
  const recovery = await owner.locator("#link").inputValue();
  const other = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  await other.goto(base);
  await other.getByText("Try a sample").waitFor();
  assert.equal(await other.locator(".row").count(), 0);
  await other.goto(recovery);
  await other.locator(".row .Approved").waitFor();
  assert.ok(
    await other.evaluate(() => document.body.scrollWidth <= innerWidth),
  );
  console.log(
    "Owner revision history, client privacy, workspace isolation and mobile recovery passed",
  );
  console.log(
    "Edit, mobile review, revision, expired link, approval, duplicate rejection and persisted status passed",
  );
} finally {
  await browser.close();
}
