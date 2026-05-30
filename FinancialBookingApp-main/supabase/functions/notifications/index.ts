import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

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
  const path = url.pathname.split('/functions/v1/notifications')[1] || '/';

  try {
    // GET /notifications - List notifications
    if (req.method === 'GET') {
      const userId = url.searchParams.get('user_id');
      const statusParam = url.searchParams.get('status');
      const typeParam = url.searchParams.get('type');
      const limitParam = url.searchParams.get('limit') || '20';
      const offsetParam = url.searchParams.get('offset') || '0';

      let query = `${supabaseUrl}/rest/v1/notifications?select=*&order=created_at.desc&limit=${limitParam}&offset=${offsetParam}`;

      if (userId) {
        query += `&user_id=eq.${userId}`;
      }
      if (statusParam) {
        query += `&status=eq.${statusParam}`;
      }
      if (typeParam) {
        query += `&type=eq.${typeParam}`;
      }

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

    // POST /notifications - Create notification
    if (req.method === 'POST') {
      const body = await req.json();

      const createUrl = `${supabaseUrl}/rest/v1/notifications?select=*`;
      const response = await fetch(createUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          ...body,
          status: 'pending'
        })
      });

      const notification = await response.json();

      // In production, this would send via email/SMS/Push
      return new Response(JSON.stringify(notification[0]), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // PUT /notifications/:id/read - Mark as read
    if (req.method === 'PUT' && path.includes('/read')) {
      const id = path.split('/')[1];
      const all = url.searchParams.get('all');
      const userId = url.searchParams.get('user_id');

      if (all === 'true' && userId) {
        const updateUrl = `${supabaseUrl}/rest/v1/notifications?user_id=eq.${userId}&status=neq.read`;
        await fetch(updateUrl, {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: 'read',
            read_at: new Date().toISOString()
          })
        });
        return new Response(JSON.stringify({ success: true, markedAll: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const updateUrl = `${supabaseUrl}/rest/v1/notifications?id=eq.${id}`;
      const response = await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: 'read',
          read_at: new Date().toISOString()
        })
      });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // DELETE /notifications/:id - Delete notification
    if (req.method === 'DELETE') {
      const id = path.split('/')[1];

      const deleteUrl = `${supabaseUrl}/rest/v1/notifications?id=eq.${id}`;
      await fetch(deleteUrl, {
        method: 'DELETE',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        }
      });

      return new Response(JSON.stringify({ success: true }), {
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
