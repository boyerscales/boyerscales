-- /setup/?for=<slug> prefill from a partial v5 intake row the DM bot wrote (filled_by 'bot', status 'partial').
-- The anon key can only insert into onboarding_intake, so the form calls this instead of reading the table.
-- Narrow on purpose: one slug, the newest partial row from the last 60 days, and only the keys listed below.
-- Every object is rebuilt from an allowlist, so a key a builder adds later is never exposed by accident.
-- Never returned: legal (entity, legal name, EIN, address), owner cell, email and last name, the top-level
-- mobile column, upload paths, everything about ads (budget, ticket, card, account ids), shop address,
-- who controls the domain, notes.
-- Anyone who knows a shop's slug (its Instagram handle) can read these business facts: name, city, services
-- and prices, hours, booking rules, first name, texts choice. All of that ends up on the shop's public site anyway.
-- Not applied yet. Run once in the SQL editor of project ouyymntxbwamvuzfdnkc ("new dash"). Safe to re-run.

create index if not exists onboarding_intake_partial_slug_idx
  on public.onboarding_intake (lower(coalesce(details->>'slug', details->>'lead_handle')), created_at desc)
  where status = 'partial';

create or replace function public.get_setup_prefill(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with pick as (
    select i.details d, i.created_at
    from public.onboarding_intake i
    where p_slug ~ '^[a-z0-9][a-z0-9._-]{1,60}$'
      and i.status = 'partial'
      and i.created_at > now() - interval '60 days'
      and lower(coalesce(i.details->>'slug', i.details->>'lead_handle')) = lower(p_slug)
    order by i.created_at desc
    limit 1
  )
  select jsonb_strip_nulls(jsonb_build_object(
    'v', 5,
    'source', 'bot',
    'saved_at', created_at,
    'slug', d->>'slug',
    'lead_handle', d->>'lead_handle',
    'owner', jsonb_build_object('first', d#>>'{owner,first}', 'title', d#>>'{owner,title}'),
    'business', jsonb_build_object(
      'name', d#>>'{business,name}', 'instagram', d#>>'{business,instagram}', 'website', d#>>'{business,website}',
      'facebook_page', d#>>'{business,facebook_page}', 'google_name', d#>>'{business,google_name}',
      'city', d#>>'{business,city}', 'state', d#>>'{business,state}', 'timezone', d#>>'{business,timezone}',
      'service_mode', d#>>'{business,service_mode}', 'travel_miles', d#>'{business,travel_miles}',
      'areas', case when jsonb_typeof(d#>'{business,areas}') = 'array' then d#>'{business,areas}' end),
    'services', (select jsonb_agg(jsonb_build_object(
        'name', e->>'name', 'price', e->'price', 'from', e->'from', 'minutes', e->'minutes',
        'includes', e->>'includes', 'size_prices', e->'size_prices', 'book', e->'book'))
      from jsonb_array_elements(case when jsonb_typeof(d->'services') = 'array' then d->'services' else '[]'::jsonb end) e),
    'sizes', (select jsonb_agg(jsonb_build_object('name', e->>'name', 'add', e->'add'))
      from jsonb_array_elements(case when jsonb_typeof(d->'sizes') = 'array' then d->'sizes' else '[]'::jsonb end) e),
    'addons', (select jsonb_agg(jsonb_build_object('name', e->>'name', 'price', e->'price', 'minutes', e->'minutes', 'note', e->>'note'))
      from jsonb_array_elements(case when jsonb_typeof(d->'addons') = 'array' then d->'addons' else '[]'::jsonb end) e),
    'quote_only', case when jsonb_typeof(d->'quote_only') = 'array' then d->'quote_only' end,
    'hours', case when jsonb_typeof(d->'hours') = 'object' then jsonb_build_object(
      'mon', d#>'{hours,mon}', 'tue', d#>'{hours,tue}', 'wed', d#>'{hours,wed}', 'thu', d#>'{hours,thu}',
      'fri', d#>'{hours,fri}', 'sat', d#>'{hours,sat}', 'sun', d#>'{hours,sun}') end,
    'booking', jsonb_build_object(
      'max_jobs_day', d#>'{booking,max_jobs_day}', 'lead_hours', d#>'{booking,lead_hours}', 'horizon_days', d#>'{booking,horizon_days}',
      'deposit', d#>'{booking,deposit}', 'payments', d#>'{booking,payments}', 'cancel_policy', d#>>'{booking,cancel_policy}'),
    'brand', jsonb_build_object('use_instagram_photos', d#>'{brand,use_instagram_photos}', 'accent', d#>>'{brand,accent}', 'about', d#>>'{brand,about}'),
    'domain', jsonb_build_object('status', d#>>'{domain,status}', 'name', d#>>'{domain,name}', 'registrar', d#>>'{domain,registrar}', 'wants', d#>'{domain,wants}'),
    'texts', jsonb_build_object('mode', d#>>'{texts,mode}', 'has_iphone', d#>'{texts,has_iphone}', 'ios_version', d#>>'{texts,ios_version}', 'ios_major', d#>'{texts,ios_major}'),
    'dms', jsonb_build_object('ig_professional', d#>>'{dms,ig_professional}', 'fb_admin', d#>>'{dms,fb_admin}'),
    'past_customers', d->>'past_customers'
  ))
  from pick;
$$;

revoke all on function public.get_setup_prefill(text) from public;
grant execute on function public.get_setup_prefill(text) to anon, authenticated;
