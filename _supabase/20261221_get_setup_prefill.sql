-- /setup/?for=<slug> prefill from a partial v5 intake row the DM bot wrote (filled_by 'bot', status 'partial').
-- The anon key can only insert into onboarding_intake, so the form calls this instead of reading the table.
-- Narrow on purpose: one slug, the newest partial row from the last 60 days, business facts only.
-- Never returned: legal (entity, legal name, EIN, address), owner cell, email and last name, the top-level
-- mobile column, upload paths, ad account and Business Manager ids, shop address, who controls the domain.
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
    'business', (coalesce(d->'business', '{}'::jsonb)) - 'shop_address',
    'services', d->'services',
    'sizes', d->'sizes',
    'addons', d->'addons',
    'quote_only', d->'quote_only',
    'hours', d->'hours',
    'booking', d->'booking',
    'brand', jsonb_build_object('use_instagram_photos', d#>'{brand,use_instagram_photos}', 'accent', d#>>'{brand,accent}', 'about', d#>>'{brand,about}'),
    'domain', jsonb_build_object('status', d#>>'{domain,status}', 'name', d#>>'{domain,name}', 'registrar', d#>>'{domain,registrar}', 'wants', d#>'{domain,wants}'),
    'texts', jsonb_build_object('mode', d#>>'{texts,mode}', 'has_iphone', d#>'{texts,has_iphone}', 'ios_version', d#>>'{texts,ios_version}', 'ios_major', d#>'{texts,ios_major}'),
    'ads', jsonb_build_object('fb_page_admin', d#>>'{ads,fb_page_admin}', 'ad_account', d#>>'{ads,ad_account}', 'card_on_meta', d#>>'{ads,card_on_meta}',
                              'daily_budget', d#>'{ads,daily_budget}', 'avg_ticket', d#>'{ads,avg_ticket}'),
    'dms', d->'dms',
    'past_customers', d->'past_customers'
  ))
  from pick;
$$;

revoke all on function public.get_setup_prefill(text) from public;
grant execute on function public.get_setup_prefill(text) to anon, authenticated;
