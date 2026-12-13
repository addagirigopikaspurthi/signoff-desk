const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  nav = $("nav");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (text, act, cls = "") =>
  `<button type="button" class="${cls}" data-act="${act}">${text}</button>`;
const money = (r) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: r.currency,
  }).format(r.amount);
const badge = (r) => `<span class="badge ${r.status}">${r.status}</span>`;
const sample = {
  client: "Northline Studio",
  title: "Two additional campaign formats",
  scope:
    "Adapt the approved campaign artwork for Instagram Stories and LinkedIn. Includes one revision and two final exports. New creative concepts are excluded.",
  amount: 450,
  currency: "USD",
  timeline: "Adds 2 working days after approval",
};
const prompt =
  "Use Signoff Desk to draft a change order for Northline Studio. They want our approved campaign adapted for Instagram Stories and LinkedIn. Include one revision and two exports, exclude new concepts. Charge $450 USD total and add two working days after approval.";
let key,
  desk,
  filter = "All",
  current,
  review,
  loading = false;
async function api(data) {
  const res = await fetch(review ? "/review/" + review.space : "/desk/" + key, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Please retry.");
  return result;
}
function notify(msg) {
  const out = $("output");
  out.textContent = msg;
  out.hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => (out.hidden = true), 3300);
}
function fail(e) {
  const el = dialog.open
    ? dialog.querySelector(".error")
    : main.querySelector(".error");
  if (el) el.textContent = e.message;
  else notify(e.message);
}
function modal(title, body) {
  dialog.innerHTML = `<div class="bar"><h2 id="dialog-title">${title}</h2>${btn("Close", "close")}</div>${body}<div role="alert" class="error"></div>`;
  dialog.setAttribute("aria-labelledby", "dialog-title");
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
const art = `<svg viewBox="0 0 400 300" aria-hidden="true">
<g fill="none" stroke="#639083" opacity=".5"><circle cx="200" cy="150" r="141"/><circle cx="200" cy="150" r="124"/><path d="M0 150H400M200 0V300" stroke-dasharray="4 6"/></g>
<rect x="109" y="46" width="174" height="220" rx="12" fill="#8dc4ab" transform="rotate(-12 196 156)"/>
<g transform="rotate(8 210 150)"><rect x="121" y="36" width="179" height="226" rx="12" fill="#fffef2"/>
<path d="M145 67h40M145 95h130M145 140h125M145 155h94M145 170h100" stroke="#b8c7bb" stroke-width="6"/>
<path d="M145 114h90" stroke="#16463b" stroke-width="11"/>
<path d="M147 225q47-65 30-20t21 0q-5 20 15 6l32-4" stroke="#215b4e" stroke-width="3" fill="none"/></g>
<circle cx="293" cy="215" r="43" fill="#dcfa91" stroke="#103e37" stroke-width="5"/><path d="M274 215l13 13 25-28" fill="none" stroke="#103e37" stroke-width="7" stroke-linecap="round"/>
<path fill="#dcfa91" d="M78 51l5 17 17 5-17 5-5 17-5-17-17-5 17-5zM337 69l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/></svg>`;
function render() {
  const rows = desk.orders,
    visible = rows.filter((r) => filter === "All" || r.status === filter);
  nav.innerHTML =
    btn("Workspace", "workspace") + btn("Connect Claude", "connect", "primary");
  main.innerHTML =
    (rows.length
      ? `<div class="stats">${["Draft", "Awaiting", "Approved"].map((s) => `<div class="stat"><small>${s}</small><b>${rows.filter((r) => r.status === s).length}</b></div>`).join("")}</div>`
      : `<section class="hero"><div class="eyebrow">Change orders for freelancers</div><h1>Get the extra work<br>approved first.</h1><p>Turn a client’s “one more thing” into a clear scope, fee and deadline. Review Claude’s draft, then share one approval link.</p>${btn("Connect Claude →", "connect")}${btn("Try a sample", "sample", "plain")}${art}</section>`) +
    `<div class="bar"><h2>Change orders</h2>${btn("+ New order", "new", "primary")}</div>
 ${rows.length ? `<div class="filters">${["All", "Draft", "Awaiting", "Changes requested", "Approved"].map((s) => btn(s, "filter:" + s, filter === s ? "active" : "")).join("")}</div>` : ""}
 <section class="panel">${visible.map((r) => btn(`<small>#${r.number}</small><span><strong>${esc(r.title)}</strong><br><span class="muted">${esc(r.client)} · ${r.source}</span></span><strong>${money(r)}</strong>${badge(r)}<span>→</span>`, "open:" + r.id, "row")).join("") || `<div class="empty"><h3>${rows.length ? "No matching orders" : "Your first draft will appear here"}</h3><p>${rows.length ? "Choose a different status." : "This desk updates automatically when Claude creates a draft."}</p></div>`}</section><p class="muted">Private to this browser · Save your access link under Workspace. Use fictional data for this demo.</p>`;
}
let refreshId = 0;
async function refresh() {
  const requestId = ++refreshId;
  const next = await api({ action: "list" });
  if (requestId !== refreshId) return;
  if (JSON.stringify(next) !== JSON.stringify(desk)) {
    const arrived = desk && next.orders.length > desk.orders.length;
    if (arrived) filter = "All";
    desk = next;
    render();
    if (dialog.open && arrived && dialog.querySelector('[data-act="prompt"]')) {
      dialog.close();
      notify("New draft received. Open it to review the terms.");
    } else if (dialog.open && dialog.querySelector('[data-act="withdraw"]')) {
      const updated = desk.orders.find((o) => o.id === current.id);
      if (updated && updated.version !== current.version) openOrder(updated);
    }
  }
}
function summary(r) {
  return `${badge(r)}<h2 style="margin-top:15px">${esc(r.title)}</h2><p>Prepared for ${esc(r.client)}</p><small>Additional scope</small><div class="wrap">${esc(r.scope)}</div><small>Schedule impact</small><div class="wrap">${esc(r.timeline)}</div><div class="money">Additional fee <strong>${r.currency} ${money(r)}</strong></div>${r.by ? `<strong>${r.status} by ${esc(r.by)}</strong><p>${new Date(r.updated).toLocaleString()}</p><div class="wrap">${esc(r.note)}</div>` : ""}`;
}
function openOrder(r = {}) {
  current = r;
  const historyButton = r.hasRevisions
    ? btn("Revision history", "history")
    : "";
  if (["Awaiting", "Approved"].includes(r.status)) {
    const url =
      location.origin + "/#review/" + desk.space + "/" + r.id + "/" + r.token;
    return modal(
      "Change order #" + r.number,
      summary(r) +
        `<label>Client link<input readonly id="link" value="${url}"></label><p>${r.status === "Approved" ? "Approved and locked. Anyone with this link can view and print the record." : "Anyone with this link can view the order and submit the first decision."}</p><div class="actions">${historyButton}${r.status === "Awaiting" ? btn("Withdraw & edit", "withdraw") : ""}${btn("Preview", "preview")}${btn("Copy link", "copy", "primary")}</div>`,
    );
  }
  const input = (label, k, max) =>
    `<label>${label}<input required name="${k}" maxlength="${max}" value="${esc(r[k])}"></label>`;
  modal(
    r.id ? "Edit order #" + r.number : "New change order",
    `
 ${r.by ? `<div class="note">Feedback from ${esc(r.by)}\n${esc(r.note)}</div>` : ""}${historyButton}
 <form id="edit">${input("Client", "client", 80)}${input("Order title", "title", 100)}
 <label>Additional scope<textarea name="scope" required maxlength="2400">${esc(r.scope)}</textarea></label>
 <div class="pair"><label>Currency<select name="currency">${["USD", "INR", "EUR", "GBP", "AUD", "CAD"].map((c) => `<option ${c === r.currency ? "selected" : ""}>${c}</option>`).join("")}</select></label>
 <label>Additional fee<input type="number" name="amount" min="0.01" max="100000000" step="0.01" required value="${esc(r.amount)}"></label></div>
 ${input("Schedule impact", "timeline", 160)}
 <div class="actions"><button value="save">Save draft</button>${r.id ? '<button class="primary" value="publish">Create client link →</button>' : ""}</div></form>`,
  );
}
function client(r) {
  main.innerHTML = `<article class="sheet"><small>Change order #${r.number}</small><br><br>${summary(r)}
 ${r.status === "Awaiting" ? `<form><label>Your name<input required maxlength="80" name="by"></label><label>Comment (required for changes)<textarea name="note" maxlength="600"></textarea></label><p>Approving confirms the extra scope, fee and timing above. No payment will be taken.</p><div class="actions"><button value="Changes requested">Request changes</button><button class="primary" value="Approved">Approve ${money(r)}</button></div></form>` : btn("Print record", "print")}<div class="error" role="alert"></div></article>`;
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (loading) return;
  loading = true;
  try {
    const data = Object.fromEntries(new FormData(e.target)),
      action = e.submitter.value;
    if (review) return client(await api({ ...review, ...data, action }));
    data.amount = Number(data.amount);
    const r = await api({
      action: current.id ? action : "create",
      data,
      id: current.id,
      version: current.version,
    });
    filter = "All";
    await refresh();
    render();
    if (action === "publish") openOrder(r);
    else {
      dialog.close();
      notify("Draft saved");
    }
  } catch (err) {
    fail(err);
  } finally {
    loading = false;
  }
});
document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-act]");
  if (!button) return;
  const [a, v] = button.dataset.act.split(":");
  try {
    if (a === "close") dialog.close();
    if (a === "filter") {
      filter = v;
      render();
    }
    if (a === "open") openOrder(desk.orders.find((r) => r.id === v));
    if (a === "new") openOrder();
    if (a === "sample") openOrder(sample);
    if (a === "print") window.print();
    if (a === "history") {
      if (dialog.querySelector(".history")) {
        dialog.querySelector(".history").remove();
        button.textContent = "Revision history";
        return;
      }
      const revisions = await api({ action: "history", id: current.id });
      if (!button.isConnected) return;
      const panel = document.createElement("section");
      panel.className = "history";
      panel.innerHTML =
        "<h3>Previous change requests</h3>" +
        revisions
          .map(
            (r) =>
              `<div class="note"><strong>${esc(r.by)} · ${new Date(r.updated).toLocaleString()}</strong>\n${esc(r.note)}</div><details><summary>Previous terms · ${money(r)}</summary><div class="wrap">${esc(r.client)} · ${esc(r.title)}\n${esc(r.scope)}\n${esc(r.timeline)}</div></details>`,
          )
          .join("");
      button.after(panel);
      button.textContent = "Hide history";
      panel.scrollIntoView({ block: "nearest" });
    }
    if (a === "preview") window.open($("#link").value, "_blank", "noopener");
    if (a === "withdraw") {
      openOrder(
        await api({ action: a, id: current.id, version: current.version }),
      );
      await refresh();
    }
    if (a === "workspace")
      modal(
        "Your workspace",
        `<p>Save this private link to reopen your desk on another device. Anyone with it can edit your orders. Never send it to a client.</p><input readonly id="link" value="${location.origin}/#desk/${key}"><div class="actions">${btn("Copy private link", "copy", "primary")}</div>`,
      );
    if (a === "connect")
      modal(
        "Connect Claude",
        `<p>1. In Claude, open Settings → Connectors → Add custom connector. Name it Signoff Desk.</p><label>2. Paste this private server URL<input id="link" readonly value="${location.origin}/mcp/${desk.connector}"></label>${btn("Copy MCP URL", "copy", "primary")}<p>Anyone with this URL can add drafts only. Keep it private.</p><p>3. Enable Signoff Desk in a new chat. Send this prompt and allow the tool call.</p><div class="note">${prompt}</div>${btn("Copy prompt", "prompt")}<p>Return to this tab to review the draft.</p>`,
      );
    if (a === "copy" || a === "prompt") {
      await navigator.clipboard.writeText(
        a === "copy" ? $("#link").value : prompt,
      );
      button.textContent = "Copied ✓";
    }
  } catch (err) {
    fail(err);
  }
});
async function start() {
  const [mode, x, y, z] = location.hash.slice(1).split("/");
  if (mode === "review") {
    review = { space: x, id: y, token: z };
    return client(await api({ ...review, action: "view" }));
  }
  if (mode === "desk" && /^[a-f0-9]{64}$/.test(x)) localStorage.desk = x;
  key = localStorage.desk ||=
    crypto.randomUUID().replaceAll("-", "") +
    crypto.randomUUID().replaceAll("-", "");
  history.replaceState(null, "", "/");
  await refresh();
  if (mode === "connect")
    document.querySelector("nav [data-act=connect]").click();
  if (mode === "order") {
    const r = desk.orders.find((o) => o.id === x);
    if (r) openOrder(r);
    else notify("Open the browser where you connected Claude.");
  }
  setInterval(() => {
    if (
      !document.hidden &&
      (!dialog.open ||
        dialog.querySelector('[data-act="prompt"],[data-act="withdraw"]'))
    )
      refresh().catch(fail);
  }, 6000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh().catch(fail);
  });
}
window.onhashchange = () => location.reload();
start().catch((e) => (main.textContent = e.message));
