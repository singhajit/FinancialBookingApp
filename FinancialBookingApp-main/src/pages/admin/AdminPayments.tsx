import React, { useEffect, useState } from 'react';
import { Search, Filter, Download, DollarSign, Clock, CheckCircle, XCircle, RefreshCw, Calendar, TrendingUp } from 'lucide-react';
import { Card, CardContent, Badge, Button, Modal, Alert } from '../../components/ui';
import { supabase, Payment } from '../../lib/supabase';
import { format } from 'date-fns';

interface PaymentWithDetails extends Payment {
  client?: any;
  advisor?: any;
  appointment?: any;
}

export function AdminPayments() {
  const [payments, setPayments] = useState<PaymentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    pending: 0,
    failed: 0,
    refunded: 0,
    totalAmount: 0
  });
  const [refundModal, setRefundModal] = useState<PaymentWithDetails | null>(null);
  const [processingRefund, setProcessingRefund] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchPayments();
  }, [searchQuery, statusFilter]);

  async function fetchPayments() {
    setLoading(true);
    try {
      let query = supabase
        .from('payments')
        .select(`
          *,
          client:client_id (
            id,
            full_name,
            email
          ),
          advisor:advisor_id (
            id,
            user_profile:user_id (
              full_name
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query.limit(100);

      if (!error && data) {
        let filteredData = data as PaymentWithDetails[];
        if (searchQuery) {
          filteredData = filteredData.filter(p =>
            p.client?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.client?.email?.toLowerCase().includes(searchQuery.toLowerCase())
          );
        }
        setPayments(filteredData);

        // Calculate stats
        setStats({
          total: data.length,
          completed: data.filter(p => p.status === 'completed').length,
          pending: data.filter(p => p.status === 'pending').length,
          failed: data.filter(p => p.status === 'failed').length,
          refunded: data.filter(p => p.status === 'refunded' || p.status === 'partial_refund').length,
          totalAmount: data.filter(p => p.status === 'completed').reduce((sum, p) => sum + p.amount, 0)
        });
      }
    } catch (error) {
      console.error('Error fetching payments:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRefund(refundAmount: number, reason: string) {
    if (!refundModal) return;

    setProcessingRefund(true);
    try {
      const { error } = await supabase
        .from('payments')
        .update({
          status: refundAmount === refundModal.amount ? 'refunded' : 'partial_refund',
          refund_amount: refundAmount,
          refund_reason: reason,
          refund_date: new Date().toISOString()
        })
        .eq('id', refundModal.id);

      if (error) throw error;

      setMessage({ type: 'success', text: 'Refund processed successfully!' });
      fetchPayments();
      setRefundModal(null);
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setProcessingRefund(false);
    }
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'default'; icon: any }> = {
      completed: { variant: 'success', icon: CheckCircle },
      pending: { variant: 'warning', icon: Clock },
      failed: { variant: 'error', icon: XCircle },
      refunded: { variant: 'info', icon: RefreshCw },
      partial_refund: { variant: 'info', icon: RefreshCw }
    };
    const { variant } = config[status] || { variant: 'default' };
    return <Badge variant={variant}>{status.replace('_', ' ')}</Badge>;
  };

  const statCards = [
    { label: 'Total Payments', value: stats.total, icon: DollarSign, color: 'bg-slate-100 text-slate-600' },
    { label: 'Completed', value: stats.completed, icon: CheckCircle, color: 'bg-emerald-100 text-emerald-600' },
    { label: 'Pending', value: stats.pending, icon: Clock, color: 'bg-amber-100 text-amber-600' },
    { label: 'Total Revenue', value: `$${stats.totalAmount.toLocaleString()}`, icon: TrendingUp, color: 'bg-blue-100 text-blue-600' }
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payment Management</h1>
          <p className="text-slate-500 mt-1">Monitor and manage all payment transactions.</p>
        </div>
        <Button variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Export
        </Button>
      </div>

      {message && (
        <Alert variant={message.type === 'success' ? 'success' : 'error'} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}

      {/* Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardContent className="flex items-center gap-4 py-5">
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

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by client name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all"
                />
              </div>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all text-sm"
            >
              <option value="">All Status</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse flex items-center gap-4 p-4">
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-200 rounded w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-12">
              <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No payments found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Client</th>
                    <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Advisor</th>
                    <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Amount</th>
                    <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Status</th>
                    <th className="text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Date</th>
                    <th className="text-right text-xs font-medium text-slate-500 uppercase tracking-wider px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map(payment => (
                    <tr key={payment.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">{payment.client?.full_name}</div>
                        <div className="text-sm text-slate-500">{payment.client?.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-700">
                          {(payment.advisor as any)?.user_profile?.full_name || 'Advisor'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">
                          ${payment.amount.toFixed(2)}
                        </div>
                        <div className="text-sm text-slate-500">{payment.currency}</div>
                      </td>
                      <td className="px-6 py-4">
                        {getStatusBadge(payment.status)}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {format(new Date(payment.created_at), 'MMM d, yyyy')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {payment.status === 'completed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRefundModal(payment)}
                            >
                              Refund
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Refund Modal */}
      <Modal
        isOpen={!!refundModal}
        onClose={() => setRefundModal(null)}
        title="Process Refund"
        size="md"
      >
        {refundModal && (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-lg p-4">
              <div className="text-sm text-slate-500 mb-1">Original Payment</div>
              <div className="text-2xl font-bold text-slate-900">
                ${refundModal.amount.toFixed(2)}
              </div>
              <div className="text-sm text-slate-500 mt-1">
                {refundModal.client?.full_name} - {format(new Date(refundModal.created_at), 'MMM d, yyyy')}
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setRefundModal(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={processingRefund}
                onClick={() => handleRefund(refundModal.amount, 'Admin initiated refund')}
              >
                Process Full Refund
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
