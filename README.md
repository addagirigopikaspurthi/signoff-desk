# Signoff Desk

**Agree on the price of extra work before starting it.** A change-order desk for fixed-price freelancers, built by A. Spurthi.

[Open the live app](https://signoff-desk.voloplay.workers.dev/) · [Get a private Claude connector](https://signoff-desk.voloplay.workers.dev/#connect) · [Watch the 3:40 product walkthrough](https://signoff-desk.voloplay.workers.dev/walkthrough.mp4)

![Signoff Desk home with options to connect Claude or try a sample](docs/desk.png)

## The problem

A designer finishes a campaign. The client asks for two extra sizes. The designer thinks it is a $450 add-on. The client thinks it is included. A polite reply helps, but neither person should have to search a conversation to find the latest scope, price and delivery date.

Claude turns the request into a draft. The designer checks the terms and creates a link. The client can respond from a phone, even after the chat closes. The designer can see what the client requested earlier and which terms were approved.

## Try it in two minutes

No app login is required. Use fictional project details. Keep your original tab open.

1. **Connect.** [Open setup](https://signoff-desk.voloplay.workers.dev/#connect) and choose **Copy MCP URL**. The URL is unique to this browser’s desk.
2. **Add to Claude.** Open **Settings → Connectors → Add custom connector**, name it **Signoff Desk** and paste the copied server URL. Enable it in a new chat. [Claude connector instructions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
3. **Send this request** and allow Claude to call `create_change_order`.

> Use Signoff Desk to draft a change order for Northline Studio. Adapt our approved campaign for Instagram Stories and LinkedIn. Include two exports and one revision. Exclude new concepts. Charge USD 450 total and add two working days after approval.

4. **Edit.** Return to the same tab. The draft marked **MCP** appears automatically. Open it, change the fee to **475** and choose **Create client link**.
5. **Review.** Open the client link in a private window. Enter a fictional name and request “Please include the source file.” Return to the designer’s desk, edit the scope and create a replacement link.
6. **Verify.** The old link expires. Approve the revised terms from the new link. Reload the desk and open **Approved → Revision history**. The client can print their decision.

Without Claude, choose **Try a sample → Save draft** and reopen the saved order. This exercises manual entry only.

<table>
<tr><th>Designer revises the scope</th><th>Client reviews on mobile</th></tr>
<tr><td width="72%"><img src="docs/revision.png" alt="Editor with client feedback and a revised fee of 475 dollars"></td><td><img src="docs/client.png" alt="Client requesting the source file"></td></tr>
</table>

## Who can do what?

| Link | Authority | Who should receive it |
| --- | --- | --- |
| Workspace recovery | Read, edit, publish and withdraw orders | Designer only |
| MCP server | Create unpublished drafts | The designer’s Claude connector |
| Client review | Read one published order and submit its first decision | Intended reviewer |

Save the recovery link under **Workspace**. The browser stores the access key locally. Clearing site data without saving the link loses access. Never post workspace or connector URLs in issues, recordings or the README.

## Architecture

```mermaid
flowchart LR
  A[Customer's Claude] -->|MCP draft| B[Cloudflare Worker]
  C[Designer dashboard] -->|Edit and publish| B
  D[Client browser] -->|Approve or request changes| B
  B -->|Read and write| E[SQLite-backed Durable Object per workspace]
```

- **No inference in the app.** The customer uses their own Claude account. The deployed Worker has no AI provider keys, model calls or runtime npm dependencies. The official MCP SDK is a development dependency for testing.
- **One tool.** Streamable HTTP POST accepts a client, title, scope, timeline, positive fee and currency. Supported currencies are USD, INR, EUR, GBP, AUD and CAD. The tool cannot publish or approve.
- **Decisions.** Version checks guard against stale designer edits. A synchronous state transition accepts the first client decision. Withdrawing or revising invalidates the old link. Approval locks the record.
- **History.** The latest ten change requests and their prior terms are stored separately for the designer. A replacement client link shows only the current proposal.
- **Source map.** [Worker and MCP handler](worker.js) · [Dashboard and review page](public/app.js) · [Cloudflare configuration](wrangler.jsonc) · [End-to-end test](test.js)

## Run locally

Use Node.js 24, npm and Chrome. From the repository root run:

```sh
npm ci
npm run dev
```

In a second terminal, point the test at the origin printed by Wrangler.

```sh
# macOS or Linux
BASE_URL=http://localhost:8787 npm test
```

```powershell
# Windows PowerShell
$env:BASE_URL = "http://localhost:8787"
npm test
```

With **BASE_URL unset**, `npm test` targets the hosted demo and creates a separate workspace with fictional data. For your own deployment, change the Worker name in `wrangler.jsonc`, run `npx wrangler login`, then `npm run deploy`. Claude needs the public HTTPS endpoint.

## Verification and limits

The hosted test uses the official MCP SDK and Chrome. It checks discovery, invalid fees, draft creation, live updates, a $450 to $475 edit, mobile feedback, link replacement, approval, duplicate rejection, persistence, private history and workspace recovery. The walkthrough illustrates that test with synthetic narration. A real Claude chat is a separate manual check.

This is a demo with a cap of 150 orders per desk. Anyone holding a review link can act first. Names are self-reported. There is no identity verification, payment processing or legal signature service. Before commercial use, add account recovery, access revocation, retention controls and abuse limits.

## Business hypothesis

Test **$9 per active designer per month**. With a hypothetical $10 monthly hosting budget at 100 paid accounts, infrastructure would average $0.10 per account before support and payment fees. Model spend by Signoff Desk is zero. Track second orders within 30 days and paid renewals before scaling acquisition. [Founder pitch and demo cues](Founder-script.md)
