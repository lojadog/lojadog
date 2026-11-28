import { createHmac, timingSafeEqual } from 'node:crypto';
import { updateOrder } from './lib/orders.mjs';

export const config = { api: { bodyParser: false } };

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function verifySignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader) return false;
  const parts = signatureHeader.split(',').map((part) => part.split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length ||
      Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest();
  return signatures.some((signature) => {
    if (!/^[a-f\d]{64}$/i.test(signature)) return false;
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST for Stripe webhooks.' });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || !process.env.SUPABASE_URL ||
      !(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    return res.status(503).json({ error: 'Webhook is not configured.' });
  }

  let event;
  try {
    const rawBody = await readRawBody(req);
    if (!verifySignature(rawBody, req.headers['stripe-signature'], webhookSecret)) {
      return res.status(400).json({ error: 'Invalid Stripe signature.' });
    }
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid webhook request.' });
  }

  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    return res.status(200).json({ received: true });
  }

  const session = event.data?.object;
  if (!session || session.payment_status !== 'paid') {
    return res.status(200).json({ received: true });
  }

  const orderId = session.metadata?.order_id || session.client_reference_id;
  if (!orderId) return res.status(400).json({ error: 'Checkout session has no order reference.' });

  try {
    const address = session.shipping_details?.address || session.customer_details?.address || null;
    await updateOrder(orderId, {
      status: 'paid',
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      customer_email: session.customer_details?.email || session.customer_email || null,
      recipient_name: session.shipping_details?.name || session.customer_details?.name || null,
      shipping_address: address,
      amount_total: session.amount_total,
      currency: session.currency,
      paid_at: new Date().toISOString()
    });
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Could not record paid order:', error.message);
    return res.status(500).json({ error: 'Could not record order.' });
  }
}
