# Deploy and Host Kutt on Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/kutt-server?referralCode=sLjDXb&utm_medium=integration&utm_source=button&utm_campaign=kutt-server)

[Kutt](https://github.com/thedevs-network/kutt) is a self-hosted URL shortener with custom addresses, expiring links, password protection and click statistics. This template runs Kutt v3.2.6 and PostgreSQL on Railway.

## About Hosting Kutt

Open the Railway domain and sign in with `ADMIN_EMAIL` and the generated `ADMIN_PASSWORD` on Kutt's Variables tab. Set your email before deploying. It defaults to `admin@example.com`. The template creates the owner before it accepts traffic and only when the user table is empty. Change the password in Settings after setup. Editing the variables later won't reset an existing account.

Visitors can follow your short links. Registration and anonymous link creation are disabled. Keep them disabled to control who can use your domain. Login rate limits are on. Email and password recovery require a separate mail configuration.

For branded links, add a domain in Railway Networking and set `DEFAULT_DOMAIN` to the hostname alone. Keep the old domain connected while people still use those links. For scripts, generate an API key in Settings and send it as `X-API-Key` to `/api/v2/links`.

## Common Use Cases

- Give a campaign a short address and track visits.
- Share temporary links with an expiry date.
- Create links automatically from a publishing workflow.

## Dependencies for Kutt Hosting

The included private Postgres service stores users, links and visits. Its volume lives at `/var/lib/postgresql/data`. Kutt stores optional theme overrides on a separate volume at `/kutt/custom`. Back up both before upgrades. No Redis or mail service is needed for the default setup.

### Deployment Dependencies

- [Kutt configuration and API](https://github.com/thedevs-network/kutt#configuration)
- [Template source](https://github.com/two-workspaces/kutt)

### Implementation Details

The wrapper runs the upstream migrations, seeds a verified admin with a bcrypt hash, then starts Kutt. The generated `JWT_SECRET` signs sessions. Changing it logs everyone out. A setup page explains missing variables or database problems. Check the deploy logs if that page appears. Railway checks `/api/health`.

**Memory.** With 0.5 GB or 1 GB per service, repeated page requests and redirects used about 175 MiB for Kutt and 46 MiB for Postgres. Allow roughly $2–3 per month for memory at that level, plus CPU, storage and traffic. Busy campaigns can use more.

The public setup API stays disabled even if the last user deletes their account. In that case, set new initial credentials and redeploy to create the owner again.

## Why Deploy Kutt on Railway?

Railway supplies a public HTTPS domain, private database networking and persistent volumes. Use a single replica with each volume.

This independent community template has no affiliation with the Kutt team. Kutt and the wrapper are MIT licensed.
