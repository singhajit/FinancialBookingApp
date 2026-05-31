import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  Star,
  Clock,
  DollarSign,
  Award,
  Users,
  ChevronRight,
  MapPin,
  Globe,
  GraduationCap,
  Briefcase
} from 'lucide-react';
import { Card, CardContent, Button, Badge, Avatar, Input, Select, Alert } from '../../components/ui';
import { supabase, AdvisorProfile, UserProfile, FinancialTopic } from '../../lib/supabase';

interface AdvisorWithProfile extends AdvisorProfile {
  user_profile?: UserProfile;
}

export function BookAppointment() {
  const navigate = useNavigate();
  const [advisors, setAdvisors] = useState<AdvisorWithProfile[]>([]);
  const [topics, setTopics] = useState<FinancialTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [sortBy, setSortBy] = useState('rating');

  useEffect(() => {
    fetchAdvisors();
    fetchTopics();
  }, [searchQuery, selectedTopic, sortBy]);

  async function fetchTopics() {
    const { data } = await supabase
      .from('financial_topics')
      .select('*')
      .eq('is_active', true)
      .order('name');
    setTopics(data || []);
  }

  async function fetchAdvisors() {
    setLoading(true);
    try {
      let query = supabase
        .from('advisor_profiles')
        .select(`
          *,
          user_profile:user_profiles!advisor_profiles_id_fkey (
            id,
            full_name,
            avatar_url,
            email
          )
        `)
        .eq('is_verified', true)
        .eq('is_available', true);

      if (selectedTopic) {
        query = query.contains('expertise_areas', [selectedTopic]);
      }

      if (sortBy === 'rating') {
        query = query.order('rating', { ascending: false });
      } else if (sortBy === 'price_low') {
        query = query.order('hourly_rate', { ascending: true });
      } else if (sortBy === 'price_high') {
        query = query.order('hourly_rate', { ascending: false });
      } else if (sortBy === 'experience') {
        query = query.order('years_experience', { ascending: false });
      }

      const { data, error } = await query.limit(20);

      if (!error && data) {
        let filteredData = data as AdvisorWithProfile[];

        if (searchQuery) {
          const query_lower = searchQuery.toLowerCase();
          filteredData = filteredData.filter((advisor: any) =>
            advisor.user_profile?.full_name?.toLowerCase().includes(query_lower) ||
            advisor.bio?.toLowerCase().includes(query_lower) ||
            advisor.expertise_areas?.some((area: string) => area.toLowerCase().includes(query_lower))
          );
        }

        setAdvisors(filteredData);
      }
    } catch (error) {
      console.error('Error fetching advisors:', error);
    } finally {
      setLoading(false);
    }
  }

  const handleBookNow = (advisorId: string) => {
    navigate(`/book/${advisorId}`);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Find Your Financial Advisor</h1>
        <p className="text-slate-500 mt-1">Browse our verified financial experts and book a consultation.</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, expertise, or keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all text-sm"
              >
                <option value="">All Topics</option>
                {topics.map(topic => (
                  <option key={topic.id} value={topic.name}>{topic.name}</option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all text-sm"
              >
                <option value="rating">Highest Rated</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
                <option value="experience">Most Experienced</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <div>
        {loading ? (
          <div className="grid md:grid-cols-2 gap-6">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="py-6">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 bg-slate-200 rounded-full" />
                    <div className="flex-1 space-y-3">
                      <div className="h-4 bg-slate-200 rounded w-1/3" />
                      <div className="h-3 bg-slate-200 rounded w-1/2" />
                      <div className="h-3 bg-slate-200 rounded w-full" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : advisors.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">No advisors found</h3>
              <p className="text-slate-500">Try adjusting your search filters.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {advisors.map((advisor) => (
              <Card key={advisor.id} hover className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="p-6">
                    <div className="flex items-start gap-4">
                      <Avatar
                        name={(advisor.user_profile as any)?.full_name || 'Advisor'}
                        src={(advisor.user_profile as any)?.avatar_url}
                        size="xl"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="font-semibold text-slate-900 text-lg">
                            {(advisor.user_profile as any)?.full_name || 'Financial Advisor'}
                          </h3>
                          <div className="flex items-center gap-1 text-amber-500">
                            <Star className="w-4 h-4 fill-current" />
                            <span className="font-medium">{advisor.rating?.toFixed(1) || '0.0'}</span>
                            <span className="text-slate-400 text-sm">({advisor.total_reviews || 0})</span>
                          </div>
                        </div>
                        <p className="text-sm text-slate-500 mb-3 line-clamp-2">
                          {advisor.bio || 'Experienced financial advisor specializing in personalized financial planning.'}
                        </p>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {advisor.expertise_areas?.slice(0, 3).map((area, idx) => (
                            <Badge key={idx} variant="info">{area}</Badge>
                          ))}
                          {advisor.expertise_areas?.length > 3 && (
                            <Badge variant="default">+{advisor.expertise_areas.length - 3}</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-slate-500">
                          <div className="flex items-center gap-1">
                            <Briefcase className="w-4 h-4" />
                            {advisor.years_experience || 0} yrs exp
                          </div>
                          <div className="flex items-center gap-1">
                            <GraduationCap className="w-4 h-4" />
                            {advisor.certifications?.length || 0} certs
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="w-4 h-4" />
                            {advisor.total_sessions || 0} sessions
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-5 h-5 text-emerald-600" />
                      <span className="text-lg font-bold text-slate-900">
                        ${advisor.hourly_rate}
                      </span>
                      <span className="text-sm text-slate-500">/hour</span>
                    </div>
                    <Button onClick={() => handleBookNow(advisor.id)}>
                      Book Now
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}