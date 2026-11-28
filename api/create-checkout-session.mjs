import { products } from './products.mjs';
import { randomUUID } from 'node:crypto';
import { insertOrder } from './lib/orders.mjs';

const catalog = new Map(products.map((product) => [product.id, product]));
const UNIT_AMOUNT = 1999;

function reply(res, status, payload) {
  return res.status(status).json(payload);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, { error: 'Use POST to start checkout.' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const storeUrl = process.env.STORE_URL;
  const shippingRate = process.env.STRIPE_SHIPPING_RATE_ID;
  const allowedCountries = (process.env.SHIPPING_ALLOWED_COUNTRIES || '')
    .split(',').map((country) => country.trim().toUpperCase()).filter(Boolean);

  if (!secretKey || !storeUrl || !shippingRate || !allowedCountries.length || !process.env.STRIPE_WEBHOOK_SECRET ||
      !process.env.SUPABASE_URL ||
      !(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    return reply(res, 503, {
      error: 'Checkout setup is incomplete. Configure Stripe, shipping, and the order database in Vercel.'
    });
  }
  if (!/^(sk|rk)_(test|live)_/.test(secretKey)) {
    return reply(res, 503, { error: 'The Stripe secret key is invalid.' });
  }

  let baseUrl;
  try {
    baseUrl = new URL(storeUrl);
    if (baseUrl.protocol !== 'https:' && baseUrl.hostname !== 'localhost') throw new Error('HTTPS required');
  } catch {
    return reply(res, 503, { error: 'STORE_URL must be the HTTPS address of this store.' });
  }

  const items = req.body && req.body.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 40) {
    return reply(res, 400, { error: 'Your cart is empty or invalid.' });
  }

  const form = new URLSearchParams();
  const orderId = randomUUID();
  form.set('mode', 'payment');
  form.set('client_reference_id', orderId);
  form.set('metadata[order_id]', orderId);
  form.set('success_url', `${baseUrl.origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  form.set('cancel_url', `${baseUrl.origin}/?checkout=cancel`);
  form.set('billing_address_collection', 'required');
  form.set('shipping_address_collection[allowed_countries][0]', allowedCountries[0]);
  allowedCountries.slice(1).forEach((country, index) => {
    form.set(`shipping_address_collection[allowed_countries][${index + 1}]`, country);
  });
  form.set('shipping_options[0][shipping_rate]', shippingRate);
  form.set('phone_number_collection[enabled]', 'true');
  const orderItems = [];

  for (const [index, item] of items.entries()) {
    const product = item && catalog.get(String(item.id));
    const quantity = Number(item && item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return reply(res, 400, { error: 'A product or quantity in your cart is invalid. Please reload the store and try again.' });
    }
    const color = typeof item.color === 'string' ? item.color : '';
    const size = typeof item.size === 'string' ? item.size : '';
    const colors = product.colors.filter((value) => typeof value === 'string');
    const sizes = product.sizes.filter((value) => typeof value === 'string');
    if ((colors.length ? !colors.includes(color) : Boolean(color)) ||
        (sizes.length ? !sizes.includes(size) : Boolean(size))) {
      return reply(res, 400, { error: 'A selected color or size is not available. Please choose it again.' });
    }

    const prefix = `line_items[${index}]`;
    form.set(`${prefix}[price_data][currency]`, 'usd');
    form.set(`${prefix}[price_data][unit_amount]`, String(UNIT_AMOUNT));
    form.set(`${prefix}[price_data][product_data][name]`, product.name);
    form.set(`${prefix}[price_data][product_data][metadata][catalog_id]`, product.id);
    if (product.description) form.set(`${prefix}[price_data][product_data][description]`, product.description.slice(0, 500));
    form.set(`${prefix}[quantity]`, String(quantity));
    if (color || size) {
      form.set(`${prefix}[price_data][product_data][metadata][variant]`, [color, size].filter(Boolean).join(' / '));
    }
    orderItems.push({
      product_id: product.id,
      name: product.name,
      unit_amount: UNIT_AMOUNT,
      quantity,
      color: color || null,
      size: size || null,
      line_total: UNIT_AMOUNT * quantity
    });
  }

  try {
    const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: form
    });
    const session = await stripeResponse.json();
    if (!stripeResponse.ok || !session.url) {
      console.error('Stripe Checkout session could not be created:', session.error?.type || stripeResponse.status);
      return reply(res, 502, { error: 'Stripe could not start checkout. Please check the store payment settings.' });
    }
    try {
      await insertOrder({
        id: orderId,
        stripe_checkout_session_id: session.id,
        status: 'pending',
        currency: 'usd',
        amount_total: orderItems.reduce((sum, item) => sum + item.line_total, 0),
        items: orderItems
      });
    } catch (error) {
      console.error('Could not save pending order:', error.message);
      return reply(res, 503, { error: 'The order system is temporarily unavailable. Please try again later.' });
    }
    return reply(res, 200, { url: session.url });
  } catch (error) {
    console.error('Stripe Checkout request failed:', error.message);
    return reply(res, 502, { error: 'Could not connect to Stripe. Please try again.' });
  }
}
