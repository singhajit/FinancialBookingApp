# FinAdvisor Pro - Database Migrations

## How to Apply These Migrations

1. Create a new Supabase project at https://supabase.com
2. Go to SQL Editor in your Supabase dashboard
3. Run each migration file in order (001, 002, 003...)
4. Each migration creates tables, indexes, and RLS policies

## Migration Order
1. 001_core_user_profiles.sql - Core user system with roles
2. 002_advisor_profiles_and_availability.sql - Advisor profiles and schedules
3. 003_clients_and_appointments.sql - Client profiles and appointments
4. 004_payments_and_invoices.sql - Payments and invoicing
5. 005_notifications_and_calendar.sql - Notifications and calendar sync
6. 006_reviews_and_analytics.sql - Reviews and analytics tracking
7. 007_settings_and_support.sql - System settings and support
8. 008_seed_financial_topics.sql - Initial financial topic data
9. 009_user_role_handlers.sql - Database triggers for role management
