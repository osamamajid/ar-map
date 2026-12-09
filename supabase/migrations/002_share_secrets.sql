-- بدل تسجيل الدخول: كل مشاركة لها مفتاح سري (يحفظه المرسل بجهازه فقط)
-- التحديث والإيقاف يصير عن طريق دوال تتحقق من المفتاح

alter table public.location_shares alter column owner_id drop not null;
alter table public.location_shares alter column owner_id drop default;

create table if not exists public.location_share_secrets (
  share_id uuid primary key references public.location_shares (id) on delete cascade,
  secret   uuid not null default gen_random_uuid()
);
alter table public.location_share_secrets enable row level security;
revoke all on public.location_share_secrets from anon, authenticated;

create or replace function public.create_location_share(
  p_lat double precision, p_lng double precision, p_accuracy double precision,
  p_heading double precision, p_is_live boolean, p_sender_name text, p_minutes integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.location_shares; k uuid;
begin
  if p_minutes is null or p_minutes < 1 or p_minutes > 1440 then raise exception 'invalid duration'; end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'invalid location'; end if;
  insert into public.location_shares (lat, lng, accuracy, heading, is_live, sender_name, expires_at)
  values (p_lat, p_lng, p_accuracy, p_heading, coalesce(p_is_live, false),
          left(nullif(trim(p_sender_name), ''), 60), now() + make_interval(mins => p_minutes))
  returning * into s;
  insert into public.location_share_secrets (share_id) values (s.id) returning secret into k;
  return jsonb_build_object('share', to_jsonb(s) - 'owner_id', 'secret', k);
end $$;

create or replace function public.update_location_share(
  p_id uuid, p_secret uuid, p_lat double precision, p_lng double precision,
  p_accuracy double precision, p_heading double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'invalid location'; end if;
  update public.location_shares
     set lat = p_lat, lng = p_lng, accuracy = p_accuracy, heading = p_heading, updated_at = now()
   where id = p_id and expires_at > now()
     and exists (select 1 from public.location_share_secrets k where k.share_id = p_id and k.secret = p_secret);
  if not found then raise exception 'share not found or expired'; end if;
end $$;

create or replace function public.stop_location_share(p_id uuid, p_secret uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.location_shares set expires_at = now(), is_live = false
   where id = p_id
     and exists (select 1 from public.location_share_secrets k where k.share_id = p_id and k.secret = p_secret);
end $$;

grant execute on function public.create_location_share(double precision, double precision, double precision, double precision, boolean, text, integer) to anon, authenticated;
grant execute on function public.update_location_share(uuid, uuid, double precision, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.stop_location_share(uuid, uuid) to anon, authenticated;
