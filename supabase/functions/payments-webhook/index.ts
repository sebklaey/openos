import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const url = new URL(req.url);
  const env = url.searchParams.get('env') || 'sandbox';

  // Detect provider by headers
  const stripeSignature = req.headers.get('stripe-signature');

  if (stripeSignature) {
    return handleStripeWebhook(req, env, stripeSignature);
  } else {
    return handlePaddleWebhook(req, env);
  }
});

// ── Stripe ──

async function handleStripeWebhook(req: Request, env: string, signature: string) {
  try {
    const { verifyWebhook } = await import('../_shared/stripe.ts');
    const event = await verifyWebhook(req, env as any);
    console.log('Stripe event:', event.type, 'env:', env);

    switch (event.type) {
      case 'checkout.session.completed':
        console.log('Stripe checkout completed:', event.data.object.id);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleStripeSubscriptionUpsert(event.data.object, env);
        break;
      case 'customer.subscription.deleted':
        await handleStripeSubscriptionDeleted(event.data.object, env);
        break;
      case 'invoice.payment_failed':
        console.log('Stripe payment failed:', event.data.object.id);
        break;
      default:
        console.log('Unhandled Stripe event:', event.type);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Stripe webhook error:', e);
    return new Response('Webhook error', { status: 400 });
  }
}

async function handleStripeSubscriptionUpsert(subscription: any, env: string) {
  const userId = subscription.metadata?.userId;
  if (!userId) { console.error('No userId in Stripe subscription metadata'); return; }

  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.metadata?.lovable_external_id || item?.price?.id;
  const productId = item?.price?.product;
  const periodStart = subscription.current_period_start;
  const periodEnd = subscription.current_period_end;

  await supabase.from('subscriptions').upsert({
    user_id: userId,
    paddle_subscription_id: subscription.id, // reusing column for Stripe sub ID
    paddle_customer_id: subscription.customer, // reusing column for Stripe customer ID
    product_id: productId,
    price_id: priceId,
    status: subscription.status,
    current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end || false,
    environment: env,
    updated_at: new Date().toISOString(),
  }, {
    onConflict: 'paddle_subscription_id',
  });
}

async function handleStripeSubscriptionDeleted(subscription: any, env: string) {
  await supabase.from('subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('paddle_subscription_id', subscription.id)
    .eq('environment', env);
}

// ── Paddle (legacy) ──

async function handlePaddleWebhook(req: Request, env: string) {
  try {
    const { verifyWebhook, EventName } = await import('../_shared/paddle.ts');
    const event = await verifyWebhook(req, env as any);
    console.log('Paddle event:', event.eventType, 'env:', env);

    switch (event.eventType) {
      case EventName.SubscriptionCreated:
        await handlePaddleSubscriptionCreated(event.data, env);
        break;
      case EventName.SubscriptionUpdated:
        await handlePaddleSubscriptionUpdated(event.data, env);
        break;
      case EventName.SubscriptionCanceled:
        await supabase.from('subscriptions')
          .update({ status: 'canceled', updated_at: new Date().toISOString() })
          .eq('paddle_subscription_id', event.data.id)
          .eq('environment', env);
        break;
      default:
        console.log('Unhandled Paddle event:', event.eventType);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Paddle webhook error:', e);
    return new Response('Webhook error', { status: 400 });
  }
}

async function handlePaddleSubscriptionCreated(data: any, env: string) {
  const userId = data.customData?.userId;
  if (!userId) { console.error('No userId in Paddle customData'); return; }

  const item = data.items[0];
  await supabase.from('subscriptions').upsert({
    user_id: userId,
    paddle_subscription_id: data.id,
    paddle_customer_id: data.customerId,
    product_id: item.product.importMeta?.externalId || item.product.id,
    price_id: item.price.importMeta?.externalId || item.price.id,
    status: data.status,
    current_period_start: data.currentBillingPeriod?.startsAt,
    current_period_end: data.currentBillingPeriod?.endsAt,
    environment: env,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,environment' });
}

async function handlePaddleSubscriptionUpdated(data: any, env: string) {
  await supabase.from('subscriptions')
    .update({
      status: data.status,
      current_period_start: data.currentBillingPeriod?.startsAt,
      current_period_end: data.currentBillingPeriod?.endsAt,
      cancel_at_period_end: data.scheduledChange?.action === 'cancel',
      updated_at: new Date().toISOString(),
    })
    .eq('paddle_subscription_id', data.id)
    .eq('environment', env);
}
