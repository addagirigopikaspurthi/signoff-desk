import { DurableObject } from "cloudflare:workers";
const json = (value, options = {}) =>
  Response.json(value, {
    ...options,
    headers: { "Cache-Control": "no-store" },
  });
const hash = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const currencies = ["USD", "INR", "EUR", "GBP", "AUD", "CAD"];
const fields = { client: 80, title: 100, scope: 2400, timeline: 160 };
const tool = {
  name: "create_change_order",
  description:
    "Save an unpublished extra-work proposal in Signoff Desk. Ask for missing price, currency and timeline. Never sends to a client.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: [...Object.keys(fields), "amount", "currency"],
    properties: {
      ...Object.fromEntries(
        Object.entries(fields).map(([k, maxLength]) => [
          k,
          { type: "string", minLength: 1, maxLength },
        ]),
      ),
      amount: {
        type: "number",
        exclusiveMinimum: 0,
        maximum: 100000000,
        description:
          "Total extra fee in major currency units, up to two decimals",
      },
      currency: { type: "string", enum: currencies },
    },
  },
};
function check(ok, msg = "Invalid request") {
  if (!ok) throw Error(msg);
}
function str(v, n) {
  check(
    typeof v === "string" && v.trim() && v.length <= n,
    "Fill all fields within the length limits.",
  );
  return v.trim();
}
function validate(d) {
  const { amount, currency } = d;
  check(
    currencies.includes(currency) &&
      typeof amount === "number" &&
      amount > 0 &&
      amount <= 1e8 &&
      Number(amount.toFixed(2)) === amount,
    "Use a positive fee with up to two decimals.",
  );
  return {
    ...Object.fromEntries(
      Object.entries(fields).map(([k, n]) => [k, str(d[k], n)]),
    ),
    amount,
    currency,
  };
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.headers.has("Origin") && req.headers.get("Origin") !== u.origin)
      return new Response(null, { status: 403 });
    const match = u.pathname.match(/^\/(desk|mcp|review)\/([a-f0-9]{64})\/?$/);
    if (!match) return new Response("Unknown link", { status: 404 });
    if (req.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (
      !req.headers.get("content-type")?.includes("application/json") ||
      Number(req.headers.get("content-length")) > 32000
    )
      return new Response(null, { status: 400 });
    const [, mode, key] = match;
    const id =
      mode === "desk"
        ? await hash(await hash(key))
        : mode === "mcp"
          ? await hash(key)
          : key;
    return env.DESKS.getByName(id).fetch(req);
  },
};
export class Desk extends DurableObject {
  async fetch(req) {
    const url = new URL(req.url),
      [, mode, key] = url.pathname.split("/");
    const db = this.ctx.storage.kv;
    try {
      const body = await req.text();
      check(body.length <= 32000);
      const b = JSON.parse(body);
      function create(data, source) {
        const valid = validate(data);
        const count = db.get("count") || 0;
        check(count < 150, "Demo workspace full. Start another workspace.");
        const order = {
          ...valid,
          id: crypto.randomUUID(),
          number: count + 1,
          version: 1,
          status: "Draft",
          source,
          updated: Date.now(),
        };
        db.put("count", count + 1);
        db.put("ids", [...(db.get("ids") || []), order.id]);
        db.put(order.id, order);
        return order;
      }
      if (mode === "mcp") {
        const { method, id, params } = b;
        if (id === undefined) return new Response(null, { status: 202 });
        const reply = (result) => json({ jsonrpc: "2.0", id, result });
        if (method === "initialize")
          return reply({
            protocolVersion: [
              "2025-03-26",
              "2025-06-18",
              "2025-11-25",
            ].includes(params?.protocolVersion)
              ? params.protocolVersion
              : "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "Signoff Desk", version: "1.0.0" },
          });
        if (method === "ping") return reply({});
        if (method === "tools/list") return reply({ tools: [tool] });
        if (method === "tools/call" && params?.name === tool.name) {
          try {
            const row = create(params.arguments, "MCP");
            return reply({
              content: [
                {
                  type: "text",
                  text:
                    "Draft #" +
                    row.number +
                    " saved. Open " +
                    url.origin +
                    "/#order/" +
                    row.id +
                    " in the browser where you connected Signoff Desk to review and publish.",
                },
              ],
            });
          } catch (e) {
            return reply({
              isError: true,
              content: [{ type: "text", text: e.message }],
            });
          }
        }
        return json({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: "Unknown method" },
        });
      }
      if (mode === "desk" && b.action === "list") {
        const connector = await hash(key);
        return json({
          connector,
          space: await hash(connector),
          orders: (db.get("ids") || [])
            .map((id) => db.get(id))
            .sort((a, b) => b.updated - a.updated),
        });
      }
      if (mode === "desk" && b.action === "create")
        return json(create(b.data, "Manual"));
      check(typeof b.id === "string" && b.id.length === 36);
      const row = db.get(b.id);
      check(row?.id, "Order unavailable.");
      if (mode === "review") {
        check(row.token && row.token === b.token, "Link expired or withdrawn.");
        if (b.action === "view") return json(row);
        check(
          row.status === "Awaiting" &&
            ["Approved", "Changes requested"].includes(b.action),
          "A decision has already been recorded.",
        );
        row.by = str(b.by, 80);
        row.note = b.note ? str(b.note, 600) : "";
        check(
          row.note || b.action === "Approved",
          "Explain the change you need.",
        );
        row.status = b.action;
        if (row.status === "Changes requested") {
          // Keep earlier terms in owner-only storage. Never return them on a client link.
          const historyKey = "revisions:" + row.id;
          row.hasRevisions = true;
          const { amount, currency, scope, timeline, by, note, title, client } =
            row;
          db.put(
            historyKey,
            [
              {
                amount,
                currency,
                scope,
                timeline,
                by,
                note,
                title,
                client,
                updated: Date.now(),
              },
              ...(db.get(historyKey) || []),
            ].slice(0, 10),
          );
        }
      } else {
        if (b.action === "history")
          return json(db.get("revisions:" + row.id) || []);
        check(
          row.version === b.version,
          "This order changed. Refresh before continuing.",
        );
        if (b.action === "withdraw" && row.status === "Awaiting") {
          delete row.token;
          row.status = "Draft";
        } else {
          check(
            ["Draft", "Changes requested"].includes(row.status) &&
              ["publish", "save"].includes(b.action),
            "This order is locked.",
          );
          Object.assign(row, validate(b.data));
          delete row.token;
          row.status = "Draft";
          if (b.action === "publish") {
            row.status = "Awaiting";
            row.token = crypto.randomUUID();
            delete row.by;
            delete row.note;
          }
        }
      }
      row.updated = Date.now();
      row.version++;
      db.put(row.id, row);
      return json(row);
    } catch (e) {
      return json({ error: e.message }, { status: 400 });
    }
  }
}
