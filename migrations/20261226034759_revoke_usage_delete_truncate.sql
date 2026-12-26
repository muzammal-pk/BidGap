-- service_role received DELETE and TRUNCATE from amplify_admin default
-- privileges when this table was created. Reservation needs SELECT, INSERT,
-- and UPDATE only. This migration does not change default privileges, table
-- structure, row data, or unrelated grants. RLS stays enabled.

revoke delete, truncate on table public.agent_usage_daily from service_role;
grant select, insert, update on table public.agent_usage_daily to service_role;

revoke all on table public.agent_usage_daily from public, anon, authenticated;

alter table public.agent_usage_daily enable row level security;
