begin;
create table public.support_requests (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 kind text not null check (kind in ('help','privacy','correction','deletion')),
 email text not null check (length(email) between 3 and 254),
 message text not null check (length(message) <= 1500),
 resolved_at timestamptz
);
alter table public.support_requests enable row level security;
revoke all on public.support_requests from public, anon, authenticated;
grant insert, select on public.support_requests to service_role;
commit;
