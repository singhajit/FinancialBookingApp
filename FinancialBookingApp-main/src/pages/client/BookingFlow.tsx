import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Video,
  Phone,
  MapPin,
  ArrowLeft,
  ArrowRight,
  CreditCard,
  CheckCircle,
  Star,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Shield
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Avatar, Alert } from '../../components/ui';
import { supabase, AdvisorProfile, UserProfile, Appointment } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { format, startOfMonth, addDays, addMonths, isSameMonth, isSameDay, isBefore, startOfDay } from 'date-fns';

interface AdvisorWithProfile extends AdvisorProfile {
  user_profile?: UserProfile;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

type Step = 'datetime' | 'details' | 'payment' | 'confirmation';

export function BookingFlow() {
  const { advisorId } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [advisor, setAdvisor] = useState<AdvisorWithProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentStep, setCurrentStep] = useState<Step>('datetime');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [meetingType, setMeetingType] = useState<'video' | 'phone' | 'in_person'>('video');
  const [notes, setNotes] = useState('');
  const [duration, setDuration] = useState(60);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookedAppointment, setBookedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    if (advisorId) {
      fetchAdvisor();
    }
  }, [advisorId]);

  useEffect(() => {
    if (selectedDate && advisor) {
      generateTimeSlots();
    }
  }, [selectedDate, advisor]);

  async function fetchAdvisor() {
    try {
      const { data, error } = await supabase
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
        .eq('id', advisorId)
        .single();

      if (!error && data) {
        setAdvisor(data as AdvisorWithProfile);
      }
    } catch (error) {
      console.error('Error fetching advisor:', error);
    } finally {
      setLoading(false);
    }
  }

  function generateTimeSlots() {
    const slots: TimeSlot[] = [];
    for (let hour = 8; hour < 18; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push({ time, available: Math.random() > 0.3 });
      }
    }
    setTimeSlots(slots);
  }

  function generateCalendarDays() {
    const start = startOfMonth(calendarDate);
    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      days.push(addDays(start, i - start.getDay()));
    }
    return days;
  }

  const calendarDays = generateCalendarDays();
  const totalAmount = (advisor?.hourly_rate || 0) * (duration / 60);

  const handleDateSelect = (date: Date) => {
    if (isBefore(startOfDay(date), startOfDay(new Date()))) return;
    setSelectedDate(date);
    setSelectedTime(null);
  };

  const handleContinue = () => {
    if (currentStep === 'datetime' && selectedDate && selectedTime) {
      setCurrentStep('details');
    } else if (currentStep === 'details') {
      setCurrentStep('payment');
    }
  };

  const handleBack = () => {
    if (currentStep === 'details') setCurrentStep('datetime');
    else if (currentStep === 'payment') setCurrentStep('details');
  };

  const handleSubmitBooking = async () => {
    if (!profile || !advisor || !selectedDate || !selectedTime) return;

    setSubmitting(true);
    setError(null);

    try {
      const appointmentData = {
        client_id: profile.id,
        advisor_id: advisor.id,
        scheduled_date: format(selectedDate, 'yyyy-MM-dd'),
        start_time: selectedTime,
        // ✅ FIXED: correctly calculate end time handling minute overflow
        end_time: (() => {
          const [startHour, startMin] = selectedTime.split(':').map(Number);
          const totalMinutes = startHour * 60 + startMin + duration;
          const endHour = Math.floor(totalMinutes / 60) % 24;
          const endMin = totalMinutes % 60;
          return `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;
        })(),
        duration_minutes: duration,
        meeting_type: meetingType,
        notes: notes || null,
        status: 'pending'
      };

      const { data: appointment, error: appointmentError } = await supabase
        .from('appointments')
        .insert(appointmentData)
        .select()
        .single();

      if (appointmentError) throw appointmentError;

      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          appointment_id: appointment.id,
          client_id: profile.id,
          advisor_id: advisor.id,
          amount: totalAmount,
          currency: advisor.currency || 'USD',
          status: 'pending'
        });

      if (paymentError) throw paymentError;

      setBookedAppointment(appointment);
      setCurrentStep('confirmation');
    } catch (err: any) {
      setError(err.message || 'Failed to create appointment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-12 bg-slate-200 rounded w-1/3" />
          <div className="h-64 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }

  if (!advisor) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-xl font-semibold text-slate-900 mb-2">Advisor not found</h2>
        <Button variant="outline" onClick={() => navigate('/book')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Search
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between relative">
          {['datetime', 'details', 'payment', 'confirmation'].map((step, idx) => (
            <React.Fragment key={step}>
              <div className="flex flex-col items-center relative z-10">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  currentStep === step
                    ? 'bg-emerald-500 text-white'
                    : ['datetime', 'details', 'payment', 'confirmation'].indexOf(currentStep) > idx
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-slate-100 text-slate-400'
                }`}>
                  {['datetime', 'details', 'payment', 'confirmation'].indexOf(currentStep) > idx ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    idx + 1
                  )}
                </div>
                <span className={`text-xs mt-2 ${
                  currentStep === step ? 'text-slate-900 font-medium' : 'text-slate-500'
                }`}>
                  {step === 'datetime' ? 'Date & Time' : step.charAt(0).toUpperCase() + step.slice(1)}
                </span>
              </div>
              {idx < 3 && (
                <div className={`flex-1 h-0.5 mx-4 ${
                  ['datetime', 'details', 'payment', 'confirmation'].indexOf(currentStep) > idx
                    ? 'bg-emerald-500'
                    : 'bg-slate-200'
                }`} />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Advisor Info */}
      <Card className="mb-6">
        <CardContent className="py-4 flex items-center gap-4">
          <Avatar
            name={(advisor.user_profile as any)?.full_name || 'Advisor'}
            src={(advisor.user_profile as any)?.avatar_url}
            size="lg"
          />
          <div>
            <h2 className="font-semibold text-slate-900">
              {(advisor.user_profile as any)?.full_name || 'Financial Advisor'}
            </h2>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <div className="flex items-center gap-1 text-amber-500">
                <Star className="w-4 h-4 fill-current" />
                {advisor.rating?.toFixed(1)}
              </div>
              <span>|</span>
              <span>${advisor.hourly_rate}/hour</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {currentStep === 'datetime' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Calendar */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Select Date</CardTitle>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCalendarDate(addMonths(calendarDate, -1))}
                    className="p-1.5 rounded hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-sm font-medium min-w-[120px] text-center">
                    {format(calendarDate, 'MMMM yyyy')}
                  </span>
                  <button
                    onClick={() => setCalendarDate(addMonths(calendarDate, 1))}
                    className="p-1.5 rounded hover:bg-slate-100"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="text-center text-xs font-medium text-slate-500 py-2">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((date, idx) => {
                  const isPast = isBefore(startOfDay(date), startOfDay(new Date()));
                  const isSelected = selectedDate && isSameDay(date, selectedDate);
                  const isCurrentMonth = isSameMonth(date, calendarDate);
                  return (
                    <button
                      key={idx}
                      disabled={!isCurrentMonth || isPast}
                      onClick={() => handleDateSelect(date)}
                      className={`p-2 rounded-lg text-sm transition-colors ${
                        isSelected
                          ? 'bg-emerald-500 text-white'
                          : isPast
                            ? 'text-slate-300 cursor-not-allowed'
                            : isCurrentMonth
                              ? 'hover:bg-slate-100 text-slate-700'
                              : 'text-slate-300'
                      }`}
                    >
                      {format(date, 'd')}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Time Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Select Time</CardTitle>
            </CardHeader>
            <CardContent>
              {selectedDate ? (
                <div className="grid grid-cols-3 gap-2">
                  {timeSlots.map((slot, idx) => (
                    <button
                      key={idx}
                      onClick={() => slot.available && setSelectedTime(slot.time)}
                      disabled={!slot.available}
                      className={`py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
                        selectedTime === slot.time
                          ? 'bg-emerald-500 text-white'
                          : slot.available
                            ? 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                            : 'bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p>Select a date first</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {currentStep === 'details' && (
        <Card>
          <CardHeader>
            <CardTitle>Appointment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Meeting Type</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: 'video', icon: Video, label: 'Video Call' },
                  { value: 'phone', icon: Phone, label: 'Phone Call' },
                  { value: 'in_person', icon: MapPin, label: 'In Person' }
                ].map(option => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      onClick={() => setMeetingType(option.value as any)}
                      className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-colors ${
                        meetingType === option.value
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                      <span className="text-sm font-medium">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Session Duration</label>
              <div className="grid grid-cols-4 gap-3">
                {[30, 45, 60, 90].map(dur => (
                  <button
                    key={dur}
                    onClick={() => setDuration(dur)}
                    className={`py-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                      duration === dur
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {dur} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Notes for Advisor (Optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Describe what you'd like to discuss..."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 transition-all resize-none"
              />
            </div>

            <div className="bg-slate-50 rounded-lg p-4">
              <div className="text-sm text-slate-600 mb-2">Selected Schedule</div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-900">
                    {selectedDate && format(selectedDate, 'EEEE, MMMM d, yyyy')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-900">{selectedTime}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === 'payment' && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert variant="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            <div className="bg-slate-50 rounded-lg p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Session with {((advisor.user_profile as any)?.full_name)}</span>
                <span className="text-slate-900">${advisor.hourly_rate}/hr</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Duration</span>
                <span className="text-slate-900">{duration} minutes</span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex justify-between">
                <span className="font-medium text-slate-900">Total</span>
                <span className="font-bold text-xl text-slate-900">${totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <Alert variant="info">
              <div className="flex items-start gap-2">
                <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-blue-800">Secure Payment</p>
                  <p className="text-sm text-blue-700">Your payment information is encrypted and processed securely via Stripe.</p>
                </div>
              </div>
            </Alert>

            <div className="bg-slate-900 rounded-lg p-4 text-white">
              <div className="text-sm text-slate-400 mb-3">Card Details</div>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Card number"
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="MM/YY"
                    className="px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="CVC"
                    className="px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 text-sm"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === 'confirmation' && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Booking Confirmed!</h2>
            <p className="text-slate-600 mb-6">
              Your appointment has been scheduled. You will receive a confirmation email shortly.
            </p>
            <div className="bg-slate-50 rounded-lg p-4 max-w-sm mx-auto mb-6">
              <div className="text-sm text-slate-600 mb-2">Appointment Details</div>
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-900">
                    {selectedDate && format(selectedDate, 'EEEE, MMMM d, yyyy')}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-900">{selectedTime} ({duration} min)</span>
                </div>
              </div>
            </div>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => navigate('/dashboard')}>
                View Dashboard
              </Button>
              <Button onClick={() => navigate('/appointments')}>
                View Appointments
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation */}
      {currentStep !== 'confirmation' && (
        <div className="mt-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={currentStep === 'datetime' ? () => navigate('/book') : handleBack}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {currentStep === 'datetime' ? 'Back to Search' : 'Back'}
          </Button>
          <Button
            onClick={currentStep === 'payment' ? handleSubmitBooking : handleContinue}
            loading={submitting}
            disabled={
              (currentStep === 'datetime' && (!selectedDate || !selectedTime))
            }
          >
            {currentStep === 'payment' ? 'Confirm Booking' : 'Continue'}
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      )}
    </div>
  );
}