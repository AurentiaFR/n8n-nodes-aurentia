# @aurentiaai/n8n-nodes-aurentia 1.0.0

n8n community node for [Aurentia](https://aurentia.fr). Two nodes:

- **Aurentia**: every action of your Aurentia AI team (generated from Aurentia's single tool registry), run with your
  rights and your project's credits. Sensitive actions go to "To approve" in Aurentia (`status: needs_approval`).
  Usable as a tool of an n8n AI agent.
- **Aurentia Trigger**: starts a workflow when something happens in Aurentia (contact created, invoice paid, task
  completed…). Webhook subscription, no polling.

## Credentials

**Aurentia API**: a project key (`aur_proj_…`, created by an admin in Aurentia › Settings › Integrations) or a personal
key (`aur_…`). Base URL: `https://app.aurentia.fr` unless you target a staging instance.

## Aurentia Trigger

1. Pick the events. You only receive the events that the role behind your key can read (checked by Aurentia on every
   delivery). With a personal key, also set **Project ID**.
2. Activate the workflow: the node subscribes this webhook in Aurentia. Deactivate it: the subscription is deleted.
3. Each delivery is a `POST` with a JSON body:

   ```json
   { "id": "…", "type": "contact.created", "occurredAt": "…", "projectId": "…",
     "object": { "app": "clients", "kind": "contact", "id": "…" },
     "actor": { "kind": "member", "agentId": null }, "data": { } }
   ```

   Headers: `X-Aurentia-Signature: t=<seconds>,v1=<hex HMAC-SHA256 of "t.body">` (checked by the node with the
   subscription secret, 5-minute window; a wrong signature gets `401`), `X-Aurentia-Delivery` (the event id, the same
   for every retry: deduplicate on it), `X-Aurentia-Event`, `X-Aurentia-Attempt`.

Deliveries are retried (3 attempts, then again later for up to 8 rounds) on network errors, timeouts, `408`, `425`,
`429` and `5xx`. A `410 Gone` answer deletes the subscription. Nothing is sent while the project's emergency cutoff is
on, once the project is deleted, or after the project key is revoked.

## Development

Generated from the Aurentia repository: `pnpm gen:n8n-v3` (actions, trigger events, changelog), `pnpm gen:n8n-v3 --check`
to verify. Build with `npm run build`, lint with `npm run lint`.

## Publishing

Not published yet. Before `npm publish` (by a human, `A-FAIRE-HUMAIN.md`, K3): `npm run build`, `npm run lint` (n8n
community-node rules, including the `crypto` import of the trigger), then a test workflow against staging.

See `CHANGELOG.md`.
