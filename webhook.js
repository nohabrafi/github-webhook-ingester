import 'dotenv/config';
import Fastify from 'fastify';
import {insertMany, queryOne} from "./db.js";
import {Webhooks} from "@octokit/webhooks";

const fastify = Fastify({
    logger: true
});

const webhook_secret = process.env.GITHUB_WEBHOOK_SECRET_TOKEN;

if (!webhook_secret) {
    console.error('Cannot start because Github webhook secret is missing!')
    process.exit(1)
}

const webhooks = new Webhooks({
    secret: webhook_secret
})

fastify.post('/webhooks/github', async (request, reply) => {

    reply.status(202).send("Accepted");

    const signature = request.headers["x-hub-signature-256"] ?? "";
    const request_body = request.body;
    const request_body_string = JSON.stringify(request_body);

    const sig_equal = await webhooks.verify(request_body_string, signature);

    if (!sig_equal) {
        // reply.status(401).send("Unauthorized");
        fastify.log.error("Not accepting Github webhook call, signatures do not match.");
    }

    const githubEvent = request.headers["x-github-event"];

    if (githubEvent === 'ping') {
        fastify.log.info('Github sent the ping event');
    }

    if (githubEvent === 'push') {
        fastify.log.info('push event from Github...');

        const {commits, sender, repository} = request_body;

        if (commits.length === 0 || !sender || !repository) throw Error('push event is missing properties!');

        const values = commits.map((commit) => {
            const {id, message, timestamp, url, author} = commit;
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
});

async function start() {
    //     test DB connection first
    await queryOne('SELECT 1');
    fastify.log.info('DB connection verified');

    await fastify.listen({port: 3003});
}

start().catch((error) => {
    fastify.log.error(error)
    process.exit(1);
});