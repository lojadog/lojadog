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

Stripe test keys require a test shipping rate. Live keys require a live shipping rate. Keep both environments separate.

## Before accepting real orders

- Check each AliExpress supplier's current item cost, variant stock, delivery destinations, and delivery charge. USD 19.99 is the selling price configured here; it does not confirm that the order will be profitable.
- Complete Stripe account verification, then add live Stripe keys and a live shipping rate in Vercel. Test mode does not charge real money.
- This static storefront does not yet save paid orders to an order database or submit them to AliExpress/DSers. After a payment, review it in Stripe and place the supplier order manually until a fulfillment connection and payment webhook are configured.
- Configure tax collection and customer-facing policies for the places where the store sells.
