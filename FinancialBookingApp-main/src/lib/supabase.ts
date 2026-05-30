import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});

export type UserRole = 'client' | 'advisor' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  role: UserRole;
  timezone: string;
  email_notifications_enabled: boolean;
  sms_notifications_enabled: boolean;
  push_notifications_enabled: boolean;
  mfa_enabled: boolean;
  gdpr_consent: boolean;
  gdpr_consent_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AdvisorProfile {
  id: string;
  user_id: string;
  bio?: string;
  certifications: string[];
  expertise_areas: string[];
  hourly_rate: number;
  currency: string;
  rating: number;
  total_reviews: number;
  total_sessions: number;
  years_experience: number;
  languages: string[];
  education?: string;
  linkedin_url?: string;
  website_url?: string;
  is_verified: boolean;
  is_available: boolean;
  stripe_account_id?: string;
  stripe_onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdvisorAvailability {
  id: string;
  advisor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
  created_at: string;
}

export interface TimeOff {
  id: string;
  advisor_id: string;
  start_date: string;
  end_date: string;
  reason?: string;
  created_at: string;
}

export interface ClientProfile {
  id: string;
  user_id: string;
  investment_experience: string;
  investment_goals: string[];
  risk_tolerance: string;
  preferred_communication: string;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  advisor_id: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'rescheduled';
  meeting_type: 'video' | 'phone' | 'in_person';
  meeting_link?: string;
  notes?: string;
  cancellation_reason?: string;
  cancelled_by?: string;
  cancelled_at?: string;
  reminder_sent_24h: boolean;
  reminder_sent_1h: boolean;
  ai_summary?: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  appointment_id: string;
  client_id: string;
  advisor_id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded' | 'partial_refund';
  stripe_payment_intent_id?: string;
  stripe_charge_id?: string;
  refund_amount?: number;
  refund_reason?: string;
  refund_date?: string;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  payment_id: string;
  client_id: string;
  advisor_id: string;
  invoice_number: string;
  amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  status: 'draft' | 'sent' | 'paid' | 'void' | 'uncollectible';
  due_date: string;
  paid_at?: string;
  pdf_url?: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  channel: 'email' | 'sms' | 'push' | 'in_app';
  status: 'pending' | 'sent' | 'failed' | 'read';
  scheduled_for?: string;
  sent_at?: string;
  read_at?: string;
  reference_type?: string;
  reference_id?: string;
  created_at: string;
}

export interface Review {
  id: string;
  appointment_id: string;
  client_id: string;
  advisor_id: string;
  rating: number;
  comment?: string;
  is_public: boolean;
  ai_response?: string;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  appointment_id: string;
  user_id: string;
  provider: 'google' | 'outlook' | 'apple';
  external_event_id: string;
  calendar_id: string;
  sync_status: 'pending' | 'synced' | 'failed';
  last_sync_at?: string;
  created_at: string;
}

export interface FinancialTopic {
  id: string;
  name: string;
  category: string;
  description?: string;
  icon?: string;
  is_active: boolean;
  created_at: string;
}

export interface AdvisorAnalytics {
  id: string;
  advisor_id: string;
  date: string;
  total_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  total_earnings: number;
  average_rating: number;
  total_reviews: number;
  response_time_avg: number;
  created_at: string;
}

export interface SystemSettings {
  id: string;
  key: string;
  value: string;
  description?: string;
  updated_by?: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_values?: object;
  new_values?: object;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}
