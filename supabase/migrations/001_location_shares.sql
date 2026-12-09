-- جدول مشاركات الموقع
-- كل مشاركة لها id (uuid عشوائي ما ينخمن) ينحط بالرابط

create table if not exists public.location_shares (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sender_name text,
  lat         double precision not null,
  lng         double precision not null,
  accuracy    double precision,
  heading     double precision,
  is_live     boolean not null default false,   -- false = موقع ثابت ، true = موقع مباشر يتحدث
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '1 hour',
  created_at  timestamptz not null default now()
);

alter table public.location_shares enable row level security;

-- أي أحد عنده الرابط يگدر يشوف المشاركة طالما ما انتهت
create policy "read unexpired shares"
  on public.location_shares for select
  using (expires_at > now());

-- بس صاحب المشاركة يسويها ويحدثها ويحذفها
create policy "owner inserts"
  on public.location_shares for insert
  with check (owner_id = auth.uid());

create policy "owner updates"
  on public.location_shares for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "owner deletes"
  on public.location_shares for delete
  using (owner_id = auth.uid());

-- تفعيل التحديث المباشر (Realtime) على الجدول
alter publication supabase_realtime add table public.location_shares;
