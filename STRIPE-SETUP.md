# Stripe checkout setup

The storefront prices are set to **USD 19.99 per item**. The Vercel function creates a Stripe-hosted Checkout Session and calculates every product amount on the server, using the product IDs and variant choices from the server catalog.

## Vercel environment variables

Add these in the Vercel project under **Settings → Environment Variables**, then redeploy:

| Variable | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe secret key. Start with the test key (`sk_test_…`) while testing. Never put this in browser code or commit it. |
| `STORE_URL` | The deployed HTTPS URL of this Den & Fetch site. |
| `STRIPE_SHIPPING_RATE_ID` | A shipping rate created in Stripe in the same mode as the API key. Choose the actual delivery charge; do not use a free rate unless shipping really is free. |
| `SHIPPING_ALLOWED_COUNTRIES` | Comma-separated two-letter country codes that the supplier can ship to, for example `US`. |
| `SUPABASE_URL` | Project URL from Supabase → Connect or Project Settings → API Keys. |
| `SUPABASE_SECRET_KEY` | Supabase server-only secret key (`sb_secret_…`). If using a legacy key, use `SUPABASE_SERVICE_ROLE_KEY` instead. Never put either key in the storefront or send it in chat. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_…`) from the Stripe webhook endpoint configured below. |

Stripe test keys require a test shipping rate. Live keys require a live shipping rate. Keep both environments separate.

## Order database and payment webhook

The checkout function creates a pending order in Supabase before returning the Stripe Checkout URL. The Stripe webhook changes it to `paid` only after Stripe confirms the payment, and records the buyer email, shipping recipient/address, amount, currency, line items, and Stripe identifiers. You can view orders in Supabase → Table Editor → `orders`. The order endpoint is server-side; the Supabase service-role key must remain private.

1. Create a Supabase project and open **SQL Editor**.
2. Open `supabase/orders.sql` in this repository, copy all of it into the SQL Editor, and run it once.
3. In Supabase **Connect** or **Project Settings → API Keys**, copy the Project URL and the server-only **Secret key** (`sb_secret_…`). Add them to Vercel as `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. If your dashboard only has legacy keys, use its `service_role` key as `SUPABASE_SERVICE_ROLE_KEY`. Never use a publishable/anon key here, and keep the secret out of browser code, GitHub, and chat.
4. In Stripe, switch to the same mode as the key used by the store. Go to **Developers / Workbench → Webhooks → Add destination** and set the endpoint URL to `https://lojadog.vercel.app/api/stripe-webhook`.
5. Subscribe to `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Create the endpoint, reveal/copy its signing secret (`whsec_…`), then add it in Vercel as `STRIPE_WEBHOOK_SECRET`.
6. Redeploy the Vercel project after saving the environment variables. Use Stripe test mode and test keys first; create a test purchase, then check Supabase → `orders` for a `paid` row. Switch the webhook destination and keys to live mode only after that works.

If the project uses a restricted Stripe key (`rk_…`), its permissions must include creating Checkout Sessions. Do not paste any secret API key or webhook secret into chat.

## Before accepting real orders

- Check each AliExpress supplier's current item cost, variant stock, delivery destinations, and delivery charge. USD 19.99 is the selling price configured here; it does not confirm that the order will be profitable.
- Complete Stripe account verification, then add live Stripe keys and a live shipping rate in Vercel. Test mode does not charge real money.
- Orders are saved and payment status is synchronized, but this storefront does not submit orders to AliExpress/DSers. Review paid orders in Supabase and place supplier orders manually until an approved fulfillment integration is connected.
- Configure tax collection and customer-facing policies for the places where the store sells.
