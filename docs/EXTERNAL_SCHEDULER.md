# External scheduler (Cloudflare Workers Free)

AutoPost uses a small Cloudflare Worker as the scheduler. This keeps all four existing schedules without relying on Vercel Cron Jobs, whose Hobby plan rejects schedules that run more than once per day.

## Schedules preserved

All expressions are UTC, matching the existing Vercel cron expressions:

| Job | Cron expression | Frequency |
| --- | --- | --- |
| Daily summary | `0 * * * *` | Every hour, at minute 0 |
| Weekly summary | `5 * * * *` | Every hour, at minute 5 |
| Anomaly checks | `0 */2 * * *` | Every 2 hours |
| Platform sync | `15 * * * *` | Every hour, at minute 15 |

The weekly-summary endpoint is intentionally still called hourly. Its application logic (`summaryIsDue`) decides whether a weekly summary is actually due for each workspace, so the schedule is preserved exactly as it was.

## Why Cloudflare Workers Free

The free Workers plan currently includes up to five Cron Triggers per account, 100,000 requests/day, and up to 15 minutes of wall time per scheduled invocation. AutoPost uses four triggers. Network waiting does not count toward the Worker CPU-time allowance. Confirm current limits in Cloudflare's documentation before relying on them for production.

## Deploy

1. Create or sign in to a Cloudflare account: https://dash.cloudflare.com/sign-up
2. Install Node.js (if needed) and Wrangler, then authenticate:
   `npm install -g wrangler`
   `wrangler login`
3. From this directory, deploy the Worker:
   `wrangler deploy`
4. Add the Worker secrets (never commit these values):
   `wrangler secret put AUTOPOST_BASE_URL`
   Enter the public base URL of the deployed AutoPost Vercel app, without a trailing slash.
   `wrangler secret put CRON_SECRET`
   Enter the exact same CRON_SECRET already configured in Vercel for AutoPost.
5. In Cloudflare Dashboard > Workers & Pages > autopost-cron > Triggers, verify that all four cron expressions are listed.
6. Use the Worker's Cron Trigger > Past Events view to confirm executions and inspect logs.

The worker sends the same `Authorization: Bearer <CRON_SECRET>` header expected by AutoPost's cron route handlers. The secret is stored as a Cloudflare Worker secret and is never exposed in a URL or source file.

## Important

- Do not enable Vercel Cron Jobs for this project; `vercel.json` intentionally has no `crons` property.
- Do not change or rotate the Vercel `CRON_SECRET` unless you also update the Cloudflare Worker secret.
- Scheduled invocations run in UTC.
- Cloudflare may take several minutes (up to 15 minutes) to propagate trigger changes. A missed run during initial propagation is possible.
- The worker throws on non-2xx responses, so failures appear in Cloudflare Cron Trigger logs.
- This Worker does not perform the business jobs itself; it securely calls the existing AutoPost endpoints.
