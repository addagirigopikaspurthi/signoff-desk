# Signoff Desk

[Live app](https://signoff-desk.voloplay.workers.dev/) · [Get your MCP URL](https://signoff-desk.voloplay.workers.dev/#connect)

A designer quotes a fixed project. The client asks for two more formats. Before work starts, the designer can agree on the additional fee and schedule with the client.

## Try it with Claude

1. Open the live app and choose **Connect Claude**. Copy the MCP URL. Each browser gets a private workspace without a login. Keep this tab open.
2. In [Claude](https://claude.ai/), open Settings → Connectors → Add custom connector. Name it Signoff Desk, paste the URL and add it. Follow [Anthropic’s connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) if the option is unavailable.
3. Enable the connector in a new chat. Send the following and allow the tool call.

> Use Signoff Desk to draft a change order for Northline Studio. Adapt the approved artwork for Stories and LinkedIn. Include two exports and one revision. Exclude new concepts. Charge USD 450 total and add two working days from approval.

4. Return to the same browser. Open the MCP draft, change the fee to 475 and create the client link. Copy it into a private window. Request a change or approve as a fictional client.
5. Return to the dashboard to see the result. For a revision, edit the scope, create a replacement link and verify the first link no longer works.

The sample button demonstrates manual entry only. Workspace → Copy private link restores access from another browser. Send clients only the generated client link.

## Implementation

Cloudflare Workers serves static HTML, CSS and JavaScript. A SQLite-backed Durable Object per workspace stores the records. The only external tool is create_change_order via stateless JSON responses over Streamable HTTP POST. GET returns 405. The tool has no publishing, reading or signing authority. No model SDKs, provider keys or inference calls are required.

An owner key is generated in the browser. Its SHA-256 digest permits draft creation. A second digest identifies the storage object. Separate random review tokens permit one decision on the published terms. Synchronous storage updates and version checks reject stale edits. A withdrawn or revised link expires. An approved record is read-only.

## Run and test

Use Node 24, Chrome and npm. Run npm ci and npm run dev. Set BASE_URL to the local origin before npm test for local testing. By default npm test uses the deployed demo and creates a disposable workspace with fictional data. It drives Chrome and calls MCP directly, without a Claude session. To deploy your own instance, choose a unique Worker name in wrangler.jsonc, authenticate Wrangler and run npm run deploy.

## Demo limits

Use fictional data. Access depends on possession of links. Losing the browser data and recovery link loses access. Names are self-reported. Feedback is replaced on republication. This is an operational approval record with no identity verification, immutable revision history, billing or payment collection. Workspaces have a 150-order cap. Before commercial launch, add abuse controls, retention and deletion settings, verified accounts and connector rotation. Pricing and acquisition targets are hypotheses.
