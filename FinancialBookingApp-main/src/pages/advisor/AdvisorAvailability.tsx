import React, { useEffect, useState } from 'react';
import { Clock, Plus, Trash2, Edit2, Save, X, Calendar as CalendarIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Button, Select, Alert } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface AvailabilitySlot {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => ({
  value: `${i.toString().padStart(2, '0')}:00`,
  label: `${i === 0 ? '12 AM' : i < 12 ? `${i} AM` : i === 12 ? '12 PM' : `${i - 12} PM`}`
}));

export function AdvisorAvailability() {
  const { profile } = useAuth();
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newSlot, setNewSlot] = useState({ day: 1, start: '09:00', end: '17:00' });
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      fetchAvailability();
    }
  }, [profile]);

  async function fetchAvailability() {
    try {
      const advisorProfile = await supabase
        .from('advisor_profiles')
        .select('id')
        .eq('user_id', profile!.id)
        .single();

      if (!advisorProfile.data) return;

      const { data, error } = await supabase
        .from('advisor_availability')
        .select('*')
        .eq('advisor_id', advisorProfile.data.id)
        .order('day_of_week')
        .order('start_time');

      if (!error && data) {
        setAvailability(data);
      }
    } catch (error) {
      console.error('Error fetching availability:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddSlot() {
    setSaving(true);
    setMessage(null);

    try {
      const advisorProfile = await supabase
        .from('advisor_profiles')
        .select('id')
        .eq('user_id', profile!.id)
        .single();

      if (!advisorProfile.data) return;

      const { error } = await supabase
        .from('advisor_availability')
        .insert({
          advisor_id: advisorProfile.data.id,
          day_of_week: newSlot.day,
          start_time: newSlot.start,
          end_time: newSlot.end,
          is_available: true
        });

      if (error) throw error;

      setMessage({ type: 'success', text: 'Availability slot added successfully!' });
      fetchAvailability();
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Failed to add slot' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlot(id: string) {
    try {
      const { error } = await supabase
        .from('advisor_availability')
        .delete()
        .eq('id', id);

      if (!error) {
        setAvailability(prev => prev.filter(s => s.id !== id));
        setMessage({ type: 'success', text: 'Slot removed' });
      }
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    }
  }

  async function handleToggleAvailability(id: string, currentValue: boolean) {
    try {
      const { error } = await supabase
        .from('advisor_availability')
        .update({ is_available: !currentValue })
        .eq('id', id);

      if (!error) {
        setAvailability(prev =>
          prev.map(s => s.id === id ? { ...s, is_available: !currentValue } : s)
        );
      }
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    }
  }

  const groupedAvailability = availability.reduce((acc, slot) => {
    const day = slot.day_of_week;
    if (!acc[day]) acc[day] = [];
    acc[day].push(slot);
    return acc;
  }, {} as Record<number, AvailabilitySlot[]>);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manage Availability</h1>
        <p className="text-slate-500 mt-1">Set your available hours for client bookings.</p>
      </div>

      {message && (
        <Alert
          variant={message.type === 'success' ? 'success' : 'error'}
          onClose={() => setMessage(null)}
        >
          {message.text}
        </Alert>
      )}

      {/* Add New Slot */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Add Availability Slot
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <Select
              label="Day"
              value={newSlot.day.toString()}
              onChange={(e) => setNewSlot(prev => ({ ...prev, day: parseInt(e.target.value) }))}
              options={DAYS.map((day, idx) => ({ value: idx.toString(), label: day }))}
            />
            <Select
              label="Start Time"
              value={newSlot.start}
              onChange={(e) => setNewSlot(prev => ({ ...prev, start: e.target.value }))}
              options={TIME_SLOTS}
            />
            <Select
              label="End Time"
              value={newSlot.end}
              onChange={(e) => setNewSlot(prev => ({ ...prev, end: e.target.value }))}
              options={TIME_SLOTS}
            />
          </div>
          <div className="mt-4">
            <Button onClick={handleAddSlot} loading={saving}>
              <Plus className="w-4 h-4 mr-2" />
              Add Slot
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Current Availability */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarIcon className="w-5 h-5" />
            Your Weekly Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse h-12 bg-slate-100 rounded-lg" />
              ))}
            </div>
          ) : availability.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p>No availability slots set. Add your first slot above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {DAYS.map((day, dayIndex) => {
                const slots = groupedAvailability[dayIndex] || [];
                if (slots.length === 0) return null;

                return (
                  <div key={dayIndex}>
                    <div className="text-sm font-medium text-slate-700 mb-2">{day}</div>
                    <div className="space-y-2">
                      {slots.map(slot => (
                        <div
                          key={slot.id}
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            slot.is_available
                              ? 'bg-emerald-50 border-emerald-200'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Clock className="w-4 h-4 text-slate-400" />
                            <span className="font-medium text-slate-900">
                              {slot.start_time} - {slot.end_time}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              slot.is_available
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-600'
                            }`}>
                              {slot.is_available ? 'Available' : 'Unavailable'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleAvailability(slot.id, slot.is_available)}
                              className="text-sm text-emerald-600 hover:text-emerald-700"
                            >
                              {slot.is_available ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              onClick={() => handleDeleteSlot(slot.id)}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
