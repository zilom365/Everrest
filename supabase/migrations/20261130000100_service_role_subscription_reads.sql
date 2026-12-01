-- The admin-subscriptions Edge Function uses the server-only service_role key
-- for these read-only dashboard queries. Keep browser roles unchanged.
grant usage on schema public to service_role;

grant select on
  public.platform_admins,
  public.user_profiles,
  public.subscription_plans,
  public.user_subscriptions,
  public.subscription_requests
to service_role;
