import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  DollarSign,
  Users,
  TrendingUp,
  Star,
  CheckCircle,
  XCircle,
  ArrowRight,
  Video,
  Phone,
  MapPin
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Badge, Avatar, Button } from '../../components/ui';
import { supabase, Appointment } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { format, isToday, isTomorrow } from 'date-fns';

interface AppointmentWithClient extends Appointment {
  client?: any;
}

export function AdvisorDashboard() {
  const { profile } = useAuth();
  const [todayAppointments, setTodayAppointments] = useState<AppointmentWithClient[]>([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState<AppointmentWithClient[]>([]);
  const [stats, setStats] = useState({
    todayCount: 0,
    thisWeekCount: 0,
    thisMonthEarnings: 0,
    totalClients: 0,
    rating: 0,
    totalReviews: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      fetchDashboardData();
    }
  }, [profile]);

  async function fetchDashboardData() {
    try {
      const advisorProfile = await supabase
        .from('advisor_profiles')
        .select('id')
        .eq('user_id', profile!.id)
        .single();

      if (!advisorProfile.data) return;

      const advisorId = advisorProfile.data.id;
      const today = new Date();
      const todayStr = format(today, 'yyyy-MM-dd');
      const weekEnd = format(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');
      const monthStart = format(new Date(today.getFullYear(), today.getMonth(), 1), 'yyyy-MM-dd');

      const [todayRes, upcomingRes, paymentsRes, clientsRes, reviewsRes] = await Promise.all([
        supabase
          .from('appointments')
          .select(`
            *,
            client:client_id (
              id,
              full_name,
              avatar_url
            )
          `)
          .eq('advisor_id', advisorId)
          .eq('scheduled_date', todayStr)
          .in('status', ['confirmed', 'pending'])
          .order('start_time'),
        supabase
          .from('appointments')
          .select(`
            *,
            client:client_id (
              id,
              full_name,
              avatar_url
            )
          `)
          .eq('advisor_id', advisorId)
          .in('status', ['confirmed', 'pending'])
          .gt('scheduled_date', todayStr)
          .order('scheduled_date')
          .limit(10),
        supabase
          .from('payments')
          .select('amount')
          .eq('advisor_id', advisorId)
          .eq('status', 'completed')
          .gte('created_at', monthStart),
        supabase
          .from('appointments')
          .select('client_id')
          .eq('advisor_id', advisorId)
          .eq('status', 'completed'),
        supabase
          .from('reviews')
          .select('rating')
          .eq('advisor_id', advisorId)
      ]);

      setTodayAppointments((todayRes.data as AppointmentWithClient[]) || []);
      setUpcomingAppointments((upcomingRes.data as AppointmentWithClient[]) || []);

      const monthlyEarnings = (paymentsRes.data || []).reduce((sum: number, p: any) => sum + p.amount, 0);
      const uniqueClients = new Set((clientsRes.data || []).map((c: any) => c.client_id));
      const avgRating = (reviewsRes.data || []).length > 0
        ? (reviewsRes.data || []).reduce((sum: number, r: any) => sum + r.rating, 0) / reviewsRes.data.length
        : 0;

      setStats({
        todayCount: (todayRes.data || []).length,
        thisWeekCount: (upcomingRes.data || []).filter((a: any) => a.scheduled_date <= weekEnd).length,
        thisMonthEarnings: monthlyEarnings,
        totalClients: uniqueClients.size,
        rating: avgRating,
        totalReviews: (reviewsRes.data || []).length
      });

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getMeetingIcon = (type: string) => {
    switch (type) {
      case 'video': return Video;
      case 'phone': return Phone;
      case 'in_person': return MapPin;
      default: return Video;
    }
  };

  const statCards = [
    {
      label: "Today's Sessions",
      value: stats.todayCount,
      icon: Calendar,
      color: 'bg-blue-100 text-blue-600'
    },
    {
      label: 'This Week',
      value: stats.thisWeekCount,
      icon: Clock,
      color: 'bg-emerald-100 text-emerald-600'
    },
    {
      label: 'Monthly Earnings',
      value: `$${stats.thisMonthEarnings.toFixed(0)}`,
      icon: DollarSign,
      color: 'bg-amber-100 text-amber-600'
    },
    {
      label: 'Total Clients',
      value: stats.totalClients,
      icon: Users,
      color: 'bg-slate-100 text-slate-600'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Welcome Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {profile?.full_name?.split(' ')[0]}!
          </h1>
          <p className="text-slate-500 mt-1">Here is your overview for today.</p>
        </div>
        <div className="flex items-center gap-1 bg-amber-50 px-4 py-2 rounded-lg">
          <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
          <span className="font-bold text-slate-900">{stats.rating.toFixed(1)}</span>
          <span className="text-slate-500">({stats.totalReviews} reviews)</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardContent className="flex items-center gap-4 py-6">
                <div className={`w-12 h-12 rounded-xl ${stat.color} flex items-center justify-center`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                  <div className="text-sm text-slate-500">{stat.label}</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Today's Schedule */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Today's Schedule</CardTitle>
          <span className="text-sm text-slate-500">{format(new Date(), 'EEEE, MMMM d')}</span>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse flex items-center gap-4 p-4 bg-slate-50 rounded-lg">
                  <div className="w-10 h-10 bg-slate-200 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : todayAppointments.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No appointments scheduled for today</p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayAppointments.map((appointment) => {
                const MeetingIcon = getMeetingIcon(appointment.meeting_type);
                return (
                  <div
                    key={appointment.id}
                    className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <div className="text-center min-w-[60px]">
                      <div className="text-lg font-bold text-slate-900">
                        {formatTime(appointment.start_time)}
                      </div>
                      <div className="text-xs text-slate-500">{appointment.duration_minutes} min</div>
                    </div>
                    <div className="w-px h-12 bg-slate-200" />
                    <Avatar
                      name={appointment.client?.full_name || 'Client'}
                      src={appointment.client?.avatar_url}
                      size="md"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">
                        {appointment.client?.full_name || 'Client'}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <MeetingIcon className="w-4 h-4" />
                        {appointment.meeting_type.replace('_', ' ')}
                      </div>
                    </div>
                    <Badge variant={appointment.status === 'confirmed' ? 'success' : 'warning'}>
                      {appointment.status}
                    </Badge>
                    {appointment.meeting_link && (
                      <Button
                        size="sm"
                        onClick={() => window.open(appointment.meeting_link, '_blank')}
                      >
                        Join
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upcoming This Week */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Upcoming This Week</CardTitle>
          <a href="/appointments" className="text-sm text-emerald-600 hover:text-emerald-700 font-medium">
            View All
          </a>
        </CardHeader>
        <CardContent>
          {upcomingAppointments.length === 0 ? (
            <div className="text-center py-8">
              <TrendingUp className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No upcoming appointments this week</p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingAppointments.slice(0, 5).map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg"
                >
                  <div className="text-center min-w-[50px]">
                    <div className="text-xs font-medium text-slate-500">
                      {format(new Date(appointment.scheduled_date), 'EEE')}
                    </div>
                    <div className="text-lg font-bold text-slate-900">
                      {format(new Date(appointment.scheduled_date), 'd')}
                    </div>
                  </div>
                  <Avatar
                    name={appointment.client?.full_name || 'Client'}
                    src={appointment.client?.avatar_url}
                    size="sm"
                  />
                  <div className="flex-1">
                    <div className="font-medium text-slate-900 text-sm">
                      {appointment.client?.full_name || 'Client'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatTime(appointment.start_time)} - {appointment.duration_minutes} min
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
