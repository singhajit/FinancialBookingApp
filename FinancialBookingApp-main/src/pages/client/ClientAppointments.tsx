import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  Phone,
  MapPin,
  X,
  MoreVertical,
  Star,
  MessageSquare,
  Info
} from 'lucide-react';
import { Card, CardContent, Badge, Avatar, Button, Modal, Textarea } from '../../components/ui';
import { supabase, Appointment } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { format, isPast, isFuture } from 'date-fns';

interface AppointmentWithDetails extends Appointment {
  advisor?: any;
}

export function ClientAppointments() {
  const { profile } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'upcoming' | 'past' | 'all'>('all');
  const [cancelModal, setCancelModal] = useState<string | null>(null);
  const [reviewModal, setReviewModal] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      fetchAppointments();
    }
  }, [profile]);

  async function fetchAppointments() {
    try {
      const { data, error } = await supabase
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
        .order('scheduled_date', { ascending: false });

      if (!error && data) {
        setAppointments(data as AppointmentWithDetails[]);
      }
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel(id: string) {
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('appointments')
        .update({
          status: 'cancelled',
          cancelled_by: profile!.id,
          cancelled_at: new Date().toISOString()
        })
        .eq('id', id);

      if (!error) {
        setAppointments(prev =>
          prev.map(a => a.id === id ? { ...a, status: 'cancelled' } : a)
        );
        setCancelModal(null);
      }
    } catch (error) {
      console.error('Error cancelling appointment:', error);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReview(appointmentId: string) {
    setSubmitting(true);
    const appointment = appointments.find(a => a.id === appointmentId);
    if (!appointment) return;

    try {
      const { error } = await supabase
        .from('reviews')
        .insert({
          appointment_id: appointmentId,
          client_id: profile!.id,
          advisor_id: appointment.advisor_id,
          rating: reviewRating,
          comment: reviewComment,
          is_public: true
        });

      if (!error) {
        setReviewModal(null);
        setReviewRating(5);
        setReviewComment('');
      }
    } catch (error) {
      console.error('Error submitting review:', error);
    } finally {
      setSubmitting(false);
    }
  }

  const filteredAppointments = appointments.filter(a => {
    const appointmentDate = new Date(`${a.scheduled_date}T${a.start_time}`);
    if (filter === 'upcoming') return isFuture(appointmentDate) && a.status !== 'cancelled';
    if (filter === 'past') return isPast(appointmentDate) || a.status === 'completed';
    return true;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
      confirmed: 'success',
      pending: 'warning',
      completed: 'info',
      cancelled: 'error',
      no_show: 'error',
      rescheduled: 'warning'
    };
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>;
  };

  const getMeetingIcon = (type: string) => {
    switch (type) {
      case 'video': return Video;
      case 'phone': return Phone;
      case 'in_person': return MapPin;
      default: return Video;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Appointments</h1>
          <p className="text-slate-500 mt-1">View and manage your scheduled sessions.</p>
        </div>
        <div className="flex items-center gap-2">
          {['all', 'upcoming', 'past'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <div className="flex items-center gap-4 animate-pulse">
                  <div className="w-12 h-12 bg-slate-200 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-200 rounded w-1/2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredAppointments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-slate-900 mb-1">No appointments found</h3>
            <p className="text-slate-500">
              {filter === 'upcoming'
                ? "You don't have any upcoming sessions."
                : filter === 'past'
                  ? "You don't have any past sessions yet."
                  : "Book your first session to get started."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAppointments.map(appointment => {
            const MeetingIcon = getMeetingIcon(appointment.meeting_type);
            const isPastAppointment = isPast(new Date(`${appointment.scheduled_date}T${appointment.start_time}`));
            const canCancel = appointment.status !== 'cancelled' && appointment.status !== 'completed' && !isPastAppointment;
            const canReview = appointment.status === 'completed' && isPastAppointment;

            return (
              <Card key={appointment.id}>
                <CardContent className="py-5">
                  <div className="flex items-start gap-4">
                    <Avatar
                      name={(appointment as any).advisor_profile?.user_profiles?.full_name || 'Advisor'}
                      src={(appointment as any).advisor_profile?.user_profiles?.avatar_url}
                      size="lg"
                    />
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-slate-900">
                            {appointment.advisor?.full_name || 'Financial Advisor'}
                          </h3>
                          <div className="flex items-center gap-3 text-sm text-slate-500 mt-1">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              {format(new Date(appointment.scheduled_date), 'MMM d, yyyy')}
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {appointment.start_time}
                            </div>
                            <div className="flex items-center gap-1">
                              <MeetingIcon className="w-4 h-4" />
                              {appointment.meeting_type.replace('_', ' ')}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(appointment.status)}
                          <button className="p-2 hover:bg-slate-100 rounded-lg">
                            <MoreVertical className="w-4 h-4 text-slate-400" />
                          </button>
                        </div>
                      </div>

                      {appointment.notes && (
                        <p className="text-sm text-slate-600 mt-3 bg-slate-50 p-3 rounded-lg">
                          <Info className="w-4 h-4 inline mr-2" />
                          {appointment.notes}
                        </p>
                      )}

                      <div className="flex items-center gap-2 mt-4">
                        {canCancel && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCancelModal(appointment.id)}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Cancel
                          </Button>
                        )}
                        {canReview && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setReviewModal(appointment.id)}
                          >
                            <Star className="w-4 h-4 mr-1" />
                            Leave Review
                          </Button>
                        )}
                        {appointment.meeting_link && appointment.status === 'confirmed' && (
                          <Button
                            size="sm"
                            onClick={() => window.open(appointment.meeting_link, '_blank')}
                          >
                            <Video className="w-4 h-4 mr-1" />
                            Join Meeting
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Cancel Modal */}
      <Modal
        isOpen={!!cancelModal}
        onClose={() => setCancelModal(null)}
        title="Cancel Appointment"
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            Are you sure you want to cancel this appointment? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setCancelModal(null)}>
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              loading={submitting}
              onClick={() => handleCancel(cancelModal!)}
            >
              Cancel Appointment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Review Modal */}
      <Modal
        isOpen={!!reviewModal}
        onClose={() => setReviewModal(null)}
        title="Leave a Review"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => setReviewRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-8 h-8 ${star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                  />
                </button>
              ))}
            </div>
          </div>
          <Textarea
            label="Your Review (Optional)"
            placeholder="Share your experience with this advisor..."
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReviewModal(null)}>
              Cancel
            </Button>
            <Button
              loading={submitting}
              onClick={() => handleSubmitReview(reviewModal!)}
            >
              Submit Review
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}