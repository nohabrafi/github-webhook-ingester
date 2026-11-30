import 'dotenv/config';
import Fastify from 'fastify';
import { insertMany, queryOne } from "./db.js";
import { Webhooks } from "@octokit/webhooks";

const fastify = Fastify({
    logger: true
});

// GitHub signs the exact bytes of the request body (HMAC-SHA256, X-Hub-Signature-256).
// Re-serializing the parsed body with JSON.stringify can produce different bytes
// (whitespace, escaping), which breaks verification for genuine requests.
// So we keep the raw body for signature checks and still parse it as JSON for the handler.
fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    request.rawBody = body; // the exact payload GitHub signed
    try {
        done(null, JSON.parse(body))
    } catch (err) {
        err.statusCode = 400;
        done(err);
    }
})

const webhook_secret = process.env.GITHUB_WEBHOOK_SECRET_TOKEN;

if (!webhook_secret) {
    console.error('Cannot start because Github webhook secret is missing!')
    process.exit(1)
}

const webhooks = new Webhooks({
    secret: webhook_secret
});

fastify.post('/webhooks/github', async (request, reply) => {
    const signature = request.headers["x-hub-signature-256"] ?? "";
    const request_body = request.body;

    const sig_equal = await webhooks.verify(request.rawBody, signature);

    if (!sig_equal) {
        fastify.log.error("Not accepting Github webhook call, signatures do not match.");
        return reply.status(401).send("Unauthorized");
    }

    const githubEvent = request.headers["x-github-event"];

    if (githubEvent === 'ping') {
        fastify.log.info('Github sent the ping event');
    }

    if (githubEvent === 'push') {
        fastify.log.info('push event from Github...');

        const { commits, sender, repository } = request_body;

        if (!Array.isArray(commits) || !sender || !repository) {
            return reply.status(400).send("Malformed push payload");
        }

        if (commits.length === 0) {
            fastify.log.info(`push without commits (${request.body.ref}), nothing to store`);
            return reply.status(202).send("Accepted");
        }

        const values = commits.map((commit) => {
            const { id, message, timestamp, url, author } = commit;
            return {
                sha: id,
                message,
                author_name: author.name,
                commit_date: timestamp,
                url,
                avatar_url: sender.avatar_url,
                repo: repository.name,
                username: author.username
            }
        });

        const columns = Object.keys(values[0]);

        await insertMany('commits', columns, values);

        fastify.log.info(`${commits.length} commits for repo ${repository.name} saved into DB`);
    }

    return reply.status(202).send("Accepted");
});

async function start() {
    // test DB connection first
    await queryOne('SELECT 1');
    fastify.log.info('DB connection verified');

    await fastify.listen({ port: 3003 });
}

start().catch((error) => {
    fastify.log.error(error)
    process.exit(1);
});