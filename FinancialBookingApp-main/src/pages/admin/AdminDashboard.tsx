import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  DollarSign,
  Calendar,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Clock,
  Shield,
  Activity,
  BarChart2,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Badge, Avatar } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { format, subDays } from 'date-fns';

export function AdminDashboard() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalAdvisors: 0,
    verifiedAdvisors: 0,
    totalClients: 0,
    totalAppointments: 0,
    completedAppointments: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    pendingVerifications: 0,
    activeUsersToday: 0
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [revenueChart, setRevenueChart] = useState<{ date: string; amount: number }[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    try {
      const [
        usersRes,
        advisorsRes,
        appointmentsRes,
        paymentsRes
      ] = await Promise.all([
        supabase.from('user_profiles').select('role, created_at'),
        supabase.from('advisor_profiles').select('is_verified, created_at'),
        supabase.from('appointments').select('status, created_at'),
        supabase.from('payments').select('amount, status, created_at')
      ]);

      const users = usersRes.data || [];
      const advisors = advisorsRes.data || [];
      const appointments = appointmentsRes.data || [];
      const payments = paymentsRes.data || [];

      const totalRevenue = payments
        .filter(p => p.status === 'completed')
        .reduce((sum, p) => sum + p.amount, 0);

      const thirtyDaysAgo = subDays(new Date(), 30);
      const monthlyRevenue = payments
        .filter(p => p.status === 'completed' && new Date(p.created_at) >= thirtyDaysAgo)
        .reduce((sum, p) => sum + p.amount, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const activeUsersToday = users.filter(u => new Date(u.created_at) >= today).length;

      setStats({
        totalUsers: users.length,
        totalAdvisors: advisors.length,
        verifiedAdvisors: advisors.filter(a => a.is_verified).length,
        totalClients: users.filter(u => u.role === 'client').length,
        totalAppointments: appointments.length,
        completedAppointments: appointments.filter(a => a.status === 'completed').length,
        totalRevenue,
        monthlyRevenue,
        pendingVerifications: advisors.filter(a => !a.is_verified).length,
        activeUsersToday
      });

      // Mock recent activity
      setRecentActivity([
        { type: 'user', message: 'New client registered', time: '5 min ago' },
        { type: 'appointment', message: 'Appointment booked with Dr. Smith', time: '15 min ago' },
        { type: 'payment', message: 'Payment of $150 received', time: '30 min ago' },
        { type: 'advisor', message: 'New advisor application submitted', time: '1 hour ago' }
      ]);

      // Mock revenue chart data
      const chartData = [];
      for (let i = 6; i >= 0; i--) {
        const date = subDays(new Date(), i);
        chartData.push({
          date: format(date, 'MMM d'),
          amount: Math.floor(Math.random() * 5000) + 1000
        });
      }
      setRevenueChart(chartData);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    {
      label: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-blue-100 text-blue-600',
      trend: '+12%',
      trendUp: true
    },
    {
      label: 'Total Advisors',
      value: stats.totalAdvisors,
      icon: Shield,
      color: 'bg-emerald-100 text-emerald-600',
      subtext: `${stats.verifiedAdvisors} verified`
    },
    {
      label: 'Total Clients',
      value: stats.totalClients,
      icon: UserCheck,
      color: 'bg-slate-100 text-slate-600'
    },
    {
      label: 'Monthly Revenue',
      value: `$${stats.monthlyRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: 'bg-amber-100 text-amber-600',
      trend: '+8%',
      trendUp: true
    },
    {
      label: 'Total Appointments',
      value: stats.totalAppointments,
      icon: Calendar,
      color: 'bg-blue-100 text-blue-600',
      subtext: `${stats.completedAppointments} completed`
    },
    {
      label: 'Pending Verifications',
      value: stats.pendingVerifications,
      icon: Clock,
      color: 'bg-red-100 text-red-600'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-slate-500 mt-1">Overview of platform metrics and recent activity.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardContent className="py-5">
                <div className="flex items-start justify-between">
                  <div className={`w-12 h-12 rounded-xl ${stat.color} flex items-center justify-center`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  {stat.trend && (
                    <div className={`flex items-center gap-1 text-sm ${stat.trendUp ? 'text-emerald-600' : 'text-red-600'}`}>
                      {stat.trendUp ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                      {stat.trend}
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                  <div className="text-sm text-slate-500">{stat.label}</div>
                  {stat.subtext && (
                    <div className="text-xs text-slate-400 mt-1">{stat.subtext}</div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts and Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart2 className="w-5 h-5" />
              Revenue Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-end justify-between gap-4 px-4">
              {revenueChart.map((day, index) => {
                const maxAmount = Math.max(...revenueChart.map(d => d.amount));
                const height = (day.amount / maxAmount) * 100;
                return (
                  <div key={index} className="flex-1 flex flex-col items-center">
                    <div
                      className="w-full bg-gradient-to-t from-emerald-500 to-emerald-400 rounded-t-lg transition-all"
                      style={{ height: `${height}%`, minHeight: '20px' }}
                    />
                    <div className="text-xs text-slate-500 mt-2">{day.date}</div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    activity.type === 'user' ? 'bg-blue-100 text-blue-600' :
                    activity.type === 'appointment' ? 'bg-emerald-100 text-emerald-600' :
                    activity.type === 'payment' ? 'bg-amber-100 text-amber-600' :
                    'bg-slate-100 text-slate-600'
                  }`}>
                    {activity.type === 'user' && <Users className="w-4 h-4" />}
                    {activity.type === 'appointment' && <Calendar className="w-4 h-4" />}
                    {activity.type === 'payment' && <DollarSign className="w-4 h-4" />}
                    {activity.type === 'advisor' && <Shield className="w-4 h-4" />}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-slate-700">{activity.message}</div>
                    <div className="text-xs text-slate-400">{activity.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Platform Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                  <span className="text-sm text-slate-700">System Status</span>
                </div>
                <Badge variant="success">Operational</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-500" />
                  <span className="text-sm text-slate-700">Active Users Today</span>
                </div>
                <span className="font-medium text-slate-900">{stats.activeUsersToday}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-500" />
                  <span className="text-sm text-slate-700">Total Revenue</span>
                </div>
                <span className="font-medium text-slate-900">${stats.totalRevenue.toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                  <span className="text-sm text-slate-700">Advisor Verifications</span>
                </div>
                <Badge variant="warning">{stats.pendingVerifications} pending</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-500" />
                  <span className="text-sm text-slate-700">Support Tickets</span>
                </div>
                <Badge variant="info">3 open</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-500" />
                  <span className="text-sm text-slate-700">Refund Requests</span>
                </div>
                <Badge variant="error">2 pending</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
