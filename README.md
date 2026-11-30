# github-webhook-ingester

Small Fastify service that receives GitHub **push** webhooks and stores the pushed
commits in PostgreSQL. It keeps the commit history on my
[portfolio](https://rafiscodeforge.dev) up to date without polling the GitHub API.
The data is served by [portfolio-backend](https://github.com/nohabrafi/portfolio-backend).

## How it works

1. GitHub sends `POST /webhooks/github` on every push to the configured repos.
2. The `X-Hub-Signature-256` header is checked against the raw request body using
   the shared secret. Requests with an invalid signature get `401`.
3. For `push` events, the commits are inserted into the `commits` table.
   `ON CONFLICT (sha) DO NOTHING` makes repeated deliveries safe.
   `ping` events are logged.

## Tech stack

Node.js 22 · Fastify · PostgreSQL (`pg`) · `@octokit/webhooks` · pm2

## Running locally

```bash
cp .env.example .env   # DATABASE_URL, GITHUB_WEBHOOK_SECRET_TOKEN
npm install
node webhook.js        # listens on port 3003
```

## GitHub setup

In each repo to track, go to **Settings → Webhooks → Add webhook**:
- Payload URL: `https://<your-domain>/webhooks/github`
- Content type: `application/json`
- Secret: same value as `GITHUB_WEBHOOK_SECRET_TOKEN`
- Events: *Just the push event*

## Deployment

`npm run deploy` rsyncs the service to my VPS and restarts it with pm2.


## License

[MIT](LICENSE)