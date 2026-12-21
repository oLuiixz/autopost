# Multi-store rollout: AutoPost

## Tenant model already present

AutoPost already has a multi-brand tenant foundation. A workspace is represented by
`brands`; membership is represented by `brand_users`; each membership has an
`owner`, `manager`, or `viewer` role. Platform connections, Shopify records,
ad snapshots, expenses, attribution events, notifications, and reports are scoped
by `brand_id` in the existing schema.

**Do not create a second organization/workspace layer yet.** First validate the
existing tenant boundaries and user experience with one real store, then add
organization billing or agency-level grouping only if the product needs it.

## First tenant: NORVRIK

Create NORVRIK as the first real brand/workspace after the app is deployed with a
dedicated Neon database. Suggested initial settings:

- Brand: NORVRIK
- Store URL: `norvrik.com` (Shopify connection still uses its `.myshopify.com` domain)
- Reporting currency: USD, only if the Shopify shop currency is USD
- Timezone: the store's actual reporting timezone
- Default COGS: configure after confirming the weighted product cost and shipping
- First member: account owner; do not invite other users until access is tested

Never insert NORVRIK into the public demo seed or hard-code its ID. It must be a
normal tenant created through the authenticated brand flow.

## Delivery sequence

1. **Tenant isolation:** validate every API route and query against membership,
   verify demo isolation, and secure public ingestion endpoints.
2. **Store data:** connect NORVRIK Shopify, import products/costs before orders,
   validate refunds, currency, fees, and webhook replay handling.
3. **Ads:** connect Meta first (Facebook + Instagram ad account), then verify
   account permissions, spend imports, campaign mapping, and timezones.
4. **Attribution:** ship first-party UTM/session capture, persist touchpoints,
   deduplicate browser events, connect purchase events to Shopify orders, and
   reconcile against Shopify revenue before exposing ROAS claims.
5. **Reporting:** reconcile daily revenue, refunds, COGS, fees, spend, blended
   ROAS, and profit against the source platforms.
6. **Scale:** add other stores as separate brands, test cross-tenant access, and
   only then consider agency/organization grouping.

## Release gates

- No production database or real credentials are used by unit tests.
- Every live integration is tested with the user's explicit account authorization.
- A viewer cannot mutate store settings or integrations.
- A user without membership cannot read or mutate another brand.
- Browser events are untrusted input; server-side order records remain the
  source of truth for purchases and revenue.
- No live spend, billing, messaging, or external account changes occur during
  setup without explicit approval.
