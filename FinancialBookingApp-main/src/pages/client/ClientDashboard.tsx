import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  TrendingUp,
  CreditCard,
  Star,
  ArrowRight,
  Users,
  DollarSign,
  CheckCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Avatar } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { supabase, Appointment, AdvisorProfile, UserProfile } from '../../lib/supabase';
import { format, isToday, isTomorrow, addDays } from 'date-fns';

interface AppointmentWithAdvisor extends Appointment {
  advisor_profile?: UserProfile;
  advisor_details?: AdvisorProfile;
}

export function ClientDashboard() {
  const { profile } = useAuth();
  const [upcomingAppointments, setUpcomingAppointments] = useState<AppointmentWithAdvisor[]>([]);
  const [recentPayments, setRecentPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      fetchDashboardData();
    }
  }, [profile]);

  async function fetchDashboardData() {
    try {
      const [appointmentsRes, paymentsRes] = await Promise.all([
        supabase
          .from('appointments')
          .select(`
            *,
            advisor_profile:advisor_id (
              id,
              user_profiles!advisor_profiles_id_fkey (
                id,
                full_name,
                avatar_url
              )
            )
          `)
          .eq('client_id', profile!.id)
          .in('status', ['confirmed', 'pending'])
          .gte('scheduled_date', new Date().toISOString().split('T')[0])
          .order('scheduled_date', { ascending: true })
          .limit(5),
        supabase
          .from('payments')
          .select('*')
          .eq('client_id', profile!.id)
          .order('created_at', { ascending: false })
          .limit(5)
      ]);

      setUpcomingAppointments(appointmentsRes.data || []);
      setRecentPayments(paymentsRes.data || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }

  const stats = [
    {
      label: 'Upcoming Sessions',
      value: upcomingAppointments.length,
      icon: Calendar,
      color: 'bg-emerald-100 text-emerald-600'
    },
    {
      label: 'Completed Sessions',
      value: recentPayments.filter(p => p.status === 'completed').length,
      icon: CheckCircle,
      color: 'bg-blue-100 text-blue-600'
    },
    {
      label: 'Total Spent',
      value: `$${recentPayments.reduce((sum, p) => sum + (p.amount || 0), 0).toFixed(0)}`,
      icon: DollarSign,
      color: 'bg-amber-100 text-amber-600'
    }
  ];

  const formatDateLabel = (date: string) => {
    const dateObj = new Date(date);
    if (isToday(dateObj)) return 'Today';
    if (isTomorrow(dateObj)) return 'Tomorrow';
    return format(dateObj, 'MMM d, yyyy');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Welcome Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {profile?.full_name?.split(' ')[0]}!
          </h1>
          <p className="text-slate-500 mt-1">Here is your financial advisory overview.</p>
        </div>
        <Link to="/book">
          <Button>
            Book New Session
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat, index) => {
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

      {/* Upcoming Appointments */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Upcoming Appointments</CardTitle>
            <Link to="/appointments" className="text-sm text-emerald-600 hover:text-emerald-700 font-medium">
              View All
            </Link>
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
            ) : upcomingAppointments.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 mb-4">No upcoming appointments</p>
                <Link to="/book">
                  <Button variant="outline">Book a Session</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <Avatar
                      name={(appointment as any).advisor_profile?.user_profiles?.full_name || 'Advisor'}
                      src={(appointment as any).advisor_profile?.user_profiles?.avatar_url}
                      size="lg"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {(appointment.advisor as any)?.full_name || 'Financial Advisor'}
                      </div>
                      <div className="text-sm text-slate-500 flex items-center gap-2 mt-0.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDateLabel(appointment.scheduled_date)}
                        <span className="text-slate-300">|</span>
                        <Clock className="w-3.5 h-3.5" />
                        {appointment.start_time}
                      </div>
                    </div>
                    <Badge variant={appointment.status === 'confirmed' ? 'success' : 'warning'}>
                      {appointment.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                to="/book"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors group"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                  <Calendar className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <div className="font-medium text-slate-900">Book Session</div>
                  <div className="text-sm text-slate-500">Schedule with an advisor</div>
                </div>
              </Link>
              <Link
                to="/payments"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors group"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <div className="font-medium text-slate-900">Payment History</div>
                  <div className="text-sm text-slate-500">View your transactions</div>
                </div>
              </Link>
              <Link
                to="/settings"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors group"
              >
                <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center group-hover:bg-amber-200 transition-colors">
                  <Star className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <div className="font-medium text-slate-900">Leave Review</div>
                  <div className="text-sm text-slate-500">Rate your advisors</div>
                </div>
              </Link>
            </CardContent>
          </Card>

          {/* AI Recommendation */}
          <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white">
            <CardContent className="py-6">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <span className="text-sm font-medium text-emerald-400">AI Recommended</span>
              </div>
              <h3 className="font-semibold text-lg mb-2">Top-Rated Advisors</h3>
              <p className="text-slate-300 text-sm mb-4">
                Based on your goals, explore our best-rated financial advisors.
              </p>
              <Link to="/advisors">
                <Button className="bg-white text-slate-900 hover:bg-slate-100 w-full">
                  Explore Advisors
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}