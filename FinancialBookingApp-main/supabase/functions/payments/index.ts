import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface PaymentRequest {
  appointment_id: string;
  client_id: string;
  advisor_id: string;
  amount: number;
  currency: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const url = new URL(req.url);
  const path = url.pathname.split('/functions/v1/payments')[1] || '/';

  try {
    // GET /payments - List payments
    if (req.method === 'GET') {
      const userId = url.searchParams.get('user_id');
      const role = url.searchParams.get('role');
      const statusParam = url.searchParams.get('status');
      const advisorId = url.searchParams.get('advisor_id');
      const limitParam = url.searchParams.get('limit') || '50';
      const offsetParam = url.searchParams.get('offset') || '0';

      let query = `${supabaseUrl}/rest/v1/payments?select=*,client:client_id(id,full_name,email),advisor:advisor_id(id)`;

      if (userId && role === 'client') {
        query += `&client_id=eq.${userId}`;
      } else if (advisorId) {
        query += `&advisor_id=eq.${advisorId}`;
      }

      if (statusParam) {
        query += `&status=eq.${statusParam}`;
      }

      query += `&limit=${limitParam}&offset=${offsetParam}`;
      query += '&order=created_at.desc';

      const response = await fetch(query, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // POST /payments - Create payment
    if (req.method === 'POST') {
      const body: PaymentRequest = await req.json();

      const createUrl = `${supabaseUrl}/rest/v1/payments?select=*`;
      const createResponse = await fetch(createUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          appointment_id: body.appointment_id,
          client_id: body.client_id,
          advisor_id: body.advisor_id,
          amount: body.amount,
          currency: body.currency || 'USD',
          status: 'pending'
        })
      });

      const payment = await createResponse.json();

      // In production, this would integrate with Stripe
      // For now, simulate a successful payment
      const paymentIntentId = `pi_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Update payment with Stripe ID
      const updateUrl = `${supabaseUrl}/rest/v1/payments?id=eq.${(payment[0] as any)?.id}`;
      await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          stripe_payment_intent_id: paymentIntentId,
          status: 'completed',
          updated_at: new Date().toISOString()
        })
      });

      // Update appointment status
      const appointmentUrl = `${supabaseUrl}/rest/v1/appointments?id=eq.${body.appointment_id}`;
      await fetch(appointmentUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: 'confirmed',
          updated_at: new Date().toISOString()
        })
      });

      // Update advisor earnings
      const analyticsUrl = `${supabaseUrl}/rest/v1/advisor_analytics`;
      const today = new Date().toISOString().split('T')[0];
      await fetch(analyticsUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          advisor_id: body.advisor_id,
          date: today,
          total_appointments: 1,
          completed_appointments: 1,
          total_earnings: body.amount * 0.85,
          average_rating: 0,
          total_reviews: 0
        }).replace('"date"', '"date"')
      });

      // Create notification
      const notificationUrl = `${supabaseUrl}/rest/v1/notifications`;
      await fetch(notificationUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify([
          {
            user_id: body.client_id,
            type: 'payment_completed',
            title: 'Payment Completed',
            message: `Your payment of $${body.amount} has been processed successfully.`,
            channel: 'in_app',
            status: 'pending'
          },
          {
            user_id: body.advisor_id,
            type: 'payment_received',
            title: 'Payment Received',
            message: `You received a payment of $${body.amount * 0.85} from a client.`,
            channel: 'in_app',
            status: 'pending'
          }
        ])
      });

      return new Response(JSON.stringify({
        ...payment[0],
        stripe_payment_intent_id: paymentIntentId,
        status: 'completed'
      }), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // PUT /payments/:id/refund - Refund payment
    if (req.method === 'PUT' && path.includes('/refund')) {
      const id = path.split('/')[1];
      const body = await req.json();
      const refundAmount = body.amount;
      const reason = body.reason;

      const paymentUrl = `${supabaseUrl}/rest/v1/payments?id=eq.${id}&select=*`;
      const paymentRes = await fetch(paymentUrl, {
        headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
      });
      const payment = (await paymentRes.json())[0];

      if (!payment) {
        return new Response(JSON.stringify({ error: 'Payment not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const updateUrl = `${supabaseUrl}/rest/v1/payments?id=eq.${id}`;
      const status = refundAmount >= payment.amount ? 'refunded' : 'partial_refund';
      await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status,
          refund_amount: refundAmount,
          refund_reason: reason,
          refund_date: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
      });

      // Create notification
      const notificationUrl = `${supabaseUrl}/rest/v1/notifications`;
      await fetch(notificationUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          user_id: payment.client_id,
          type: 'refund_processed',
          title: 'Refund Processed',
          message: `Your refund of $${refundAmount} has been processed.`,
          channel: 'in_app',
          status: 'pending'
        })
      });

      return new Response(JSON.stringify({ success: true, status }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
