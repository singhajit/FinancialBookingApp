import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AppointmentRequest {
  client_id: string;
  advisor_id: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  meeting_type: 'video' | 'phone' | 'in_person';
  notes?: string;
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
  const path = url.pathname.split('/functions/v1/appointments')[1] || '/';

  try {
    // GET /appointments - List appointments
    if (req.method === 'GET') {
      const userId = url.searchParams.get('user_id');
      const role = url.searchParams.get('role');
      const statusParam = url.searchParams.get('status');
      const dateParam = url.searchParams.get('date');

      let query = `${supabaseUrl}/rest/v1/appointments?select=*`;

      if (userId && role === 'client') {
        query += `&client_id=eq.${userId}`;
      } else if (userId && role === 'advisor') {
        query += `&advisor_id=eq.${userId}`;
      }

      if (statusParam) {
        query += `&status=eq.${statusParam}`;
      }

      if (dateParam) {
        query += `&scheduled_date=eq.${dateParam}`;
      }

      query += '&order=scheduled_date.desc,start_time.desc';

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

    // POST /appointments - Create appointment
    if (req.method === 'POST') {
      const body: AppointmentRequest = await req.json();

      // Check for double booking
      const checkUrl = `${supabaseUrl}/rest/v1/appointments?select=id&advisor_id=eq.${body.advisor_id}&scheduled_date=eq.${body.scheduled_date}&start_time=eq.${body.start_time}&status=in.(pending,confirmed)`;

      const checkResponse = await fetch(checkUrl, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        }
      });

      const existingAppointments = await checkResponse.json();

      if (existingAppointments && existingAppointments.length > 0) {
        return new Response(JSON.stringify({
          error: 'Time slot is already booked'
        }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Create appointment
      const createUrl = `${supabaseUrl}/rest/v1/appointments?select=*`;
      const createResponse = await fetch(createUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          ...body,
          status: 'pending',
          reminder_sent_24h: false,
          reminder_sent_1h: false
        })
      });

      const appointment = await createResponse.json();

      // Get advisor and client info for notifications
      const advisorUrl = `${supabaseUrl}/rest/v1/advisor_profiles?id=eq.${body.advisor_id}&select=*,user_profiles!inner(full_name,email)`;
      const clientUrl = `${supabaseUrl}/rest/v1/user_profiles?id=eq.${body.client_id}&select=full_name,email`;

      const [advisorRes, clientRes] = await Promise.all([
        fetch(advisorUrl, {
          headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
        }),
        fetch(clientUrl, {
          headers: { 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` }
        })
      ]);

      const advisor = await advisorRes.json();
      const client = await clientRes.json();

      // Create notifications
      const notificationUrl = `${supabaseUrl}/rest/v1/notifications`;
      const notifications = [
        {
          user_id: body.client_id,
          type: 'appointment_booked',
          title: 'Appointment Confirmed',
          message: `Your appointment with ${(advisor[0] as any)?.user_profiles?.full_name} is scheduled for ${body.scheduled_date} at ${body.start_time}`,
          channel: 'in_app',
          status: 'pending',
          reference_type: 'appointment',
          reference_id: (appointment[0] as any)?.id
        },
        {
          user_id: body.advisor_id,
          type: 'new_appointment',
          title: 'New Appointment',
          message: `New appointment booked by ${(client[0] as any)?.full_name} for ${body.scheduled_date} at ${body.start_time}`,
          channel: 'in_app',
          status: 'pending',
          reference_type: 'appointment',
          reference_id: (appointment[0] as any)?.id
        }
      ];

      await fetch(notificationUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(notifications)
      });

      return new Response(JSON.stringify(appointment[0]), {
        status: 201,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // PUT /appointments/:id - Update appointment
    if (req.method === 'PUT') {
      const id = path.split('/')[1];
      const body = await req.json();

      const updateUrl = `${supabaseUrl}/rest/v1/appointments?id=eq.${id}&select=*`;
      const response = await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          ...body,
          updated_at: new Date().toISOString()
        })
      });

      const updated = await response.json();

      return new Response(JSON.stringify(updated[0]), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // DELETE /appointments/:id - Cancel appointment
    if (req.method === 'DELETE') {
      const id = path.split('/')[1];
      const userId = url.searchParams.get('user_id');

      const updateUrl = `${supabaseUrl}/rest/v1/appointments?id=eq.${id}`;
      const response = await fetch(updateUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify({
          status: 'cancelled',
          cancelled_by: userId,
          cancelled_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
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
