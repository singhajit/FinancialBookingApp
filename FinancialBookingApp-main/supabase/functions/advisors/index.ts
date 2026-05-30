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
  const path = url.pathname.split('/functions/v1/advisors')[1] || '/';

  try {
    // GET /advisors - List advisors with filters
    if (req.method === 'GET') {
      const expertiseParam = url.searchParams.get('expertise');
      const minRatingParam = url.searchParams.get('min_rating');
      const maxRateParam = url.searchParams.get('max_rate');
      const minRateParam = url.searchParams.get('min_rate');
      const verifiedParam = url.searchParams.get('verified');
      const availableParam = url.searchParams.get('available');
      const searchParam = url.searchParams.get('search');
      const sortByParam = url.searchParams.get('sort_by') || 'rating';
      const limitParam = url.searchParams.get('limit') || '20';
      const offsetParam = url.searchParams.get('offset') || '0';

      let query = `${supabaseUrl}/rest/v1/advisor_profiles?select=*,user_profile:user_id(id,full_name,email,avatar_url)&limit=${limitParam}&offset=${offsetParam}`;

      if (verifiedParam === 'true') {
        query += '&is_verified=eq.true';
      }
      if (availableParam === 'true') {
        query += '&is_available=eq.true';
      }
      if (minRatingParam) {
        query += `&rating=gte.${minRatingParam}`;
      }
      if (maxRateParam) {
        query += `&hourly_rate=lte.${maxRateParam}`;
      }
      if (minRateParam) {
        query += `&hourly_rate=gte.${minRateParam}`;
      }

      // Sort
      const sortOptions: Record<string, string> = {
        'rating': 'rating.desc',
        'price_low': 'hourly_rate.asc',
        'price_high': 'hourly_rate.desc',
        'experience': 'years_experience.desc',
        'reviews': 'total_reviews.desc'
      };
      query += `&order=${sortOptions[sortByParam] || 'rating.desc'}`;

      const response = await fetch(query, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        }
      });

      let data = await response.json();

      // Filter by expertise (array contains)
      if (expertiseParam) {
        data = data.filter((advisor: any) =>
          advisor.expertise_areas && advisor.expertise_areas.some((area: string) =>
            area.toLowerCase().includes(expertiseParam.toLowerCase())
          )
        );
      }

      // Filter by search term
      if (searchParam) {
        const search = searchParam.toLowerCase();
        data = data.filter((advisor: any) =>
          advisor.user_profile?.full_name?.toLowerCase().includes(search) ||
          advisor.bio?.toLowerCase().includes(search) ||
          (advisor.expertise_areas || []).some((area: string) => area.toLowerCase().includes(search))
        );
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // GET /advisors/:id - Get single advisor
    if (req.method === 'GET' && path.match(/^\/[a-f0-9-]+$/)) {
      const id = path.split('/')[1];

      const query = `${supabaseUrl}/rest/v1/advisor_profiles?id=eq.${id}&select=*,user_profile:user_id(id,full_name,email,avatar_url,phone)`;
      const response = await fetch(query, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!data || data.length === 0) {
        return new Response(JSON.stringify({ error: 'Advisor not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Get advisor availability
      const availUrl = `${supabaseUrl}/rest/v1/advisor_availability?advisor_id=eq.${id}&is_available=eq.true&order=day_of_week`;
      const availRes = await fetch(availUrl, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        }
      });
      const availability = await availRes.json();

      // Get recent reviews
      const reviewsUrl = `${supabaseUrl}/rest/v1/reviews?advisor_id=eq.${id}&is_public=eq.true&order=created_at.desc&limit=5`;
      const reviewsRes = await fetch(reviewsUrl, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`
        }
      });
      const reviews = await reviewsRes.json();

      return new Response(JSON.stringify({
        ...data[0],
        availability,
        reviews
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // PUT /advisors/:id - Update advisor
    if (req.method === 'PUT' || req.method === 'PATCH') {
      const id = path.split('/')[1];
      const body = await req.json();

      const updateUrl = `${supabaseUrl}/rest/v1/advisor_profiles?id=eq.${id}&select=*`;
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
