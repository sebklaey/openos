import { createClient } from 'npm:@supabase/supabase-js@2';
import { getPaddleClient, type PaddleEnv } from '../_shared/paddle.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authenticated user
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401, headers: corsHeaders });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401, headers: corsHeaders });
    }

    const { environment } = await req.json();
    const env = (environment || 'sandbox') as PaddleEnv;

    // Get user's subscription
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('paddle_subscription_id, paddle_customer_id, environment')
      .eq('user_id', user.id)
      .eq('environment', env)
      .in('status', ['active', 'trialing', 'past_due'])
      .single();

    if (!sub) {
      return new Response(JSON.stringify({ error: 'No active subscription' }), { status: 404, headers: corsHeaders });
    }

    const paddle = getPaddleClient(env);
    const portalSession = await paddle.customerPortalSessions.create(
      sub.paddle_customer_id,
      [sub.paddle_subscription_id]
    );

    return new Response(JSON.stringify({
      url: portalSession.urls.general.overview,
    }), { headers: corsHeaders });

  } catch (e: any) {
    console.error('Customer portal error:', e);
    return new Response(JSON.stringify({ error: e.message || 'Internal error' }), { status: 500, headers: corsHeaders });
  }
});
