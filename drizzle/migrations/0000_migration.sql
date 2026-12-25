create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users see own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount integer not null check (discount > 0),
  course text not null default 'uiux' check (course in ('uiux','comm')),
  active boolean not null default true,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;
create policy "Admins manage coupons" on public.coupons for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.coupon_redemptions to authenticated;
grant all on public.coupon_redemptions to service_role;
alter table public.coupon_redemptions enable row level security;
create policy "Admins manage redemptions" on public.coupon_redemptions for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- Public check: returns discount only when the code is active, unexpired and under its cap. Never lists codes.
create or replace function public.check_coupon(_code text, _course text)
returns table (discount integer, reason text)
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons; used integer;
begin
  select * into c from public.coupons where upper(code) = upper(trim(_code)) and course = _course;
  if not found or not c.active then return query select 0, 'invalid'; return; end if;
  if c.expires_at is not null and c.expires_at < now() then return query select 0, 'expired'; return; end if;
  select count(*) into used from public.coupon_redemptions where coupon_id = c.id;
  if c.max_uses is not null and used >= c.max_uses then return query select 0, 'full'; return; end if;
  return query select c.discount, 'ok';
end $$;
revoke all on function public.check_coupon(text, text) from public;
grant execute on function public.check_coupon(text, text) to anon, authenticated;

insert into public.coupons (code, discount, course, max_uses, expires_at) values
  ('DESIGNCTC01', 1000, 'uiux', 10, now() + interval '48 hours'),
  ('DESIGNCTC02', 2000, 'uiux', 10, now() + interval '48 hours');