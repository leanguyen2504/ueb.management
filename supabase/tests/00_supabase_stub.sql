-- Giả lập phần tối thiểu của Supabase (vai trò, schema auth, auth.uid())
-- để chạy migration và kiểm thử RLS trên Postgres thường. Không dùng trên Supabase thật.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Giả lập phần tối thiểu của Common Workspace (schema cw, cw_private, nằm chung dự án Supabase nhưng không
-- thuộc repo này) mà migration 20261219000001 dùng tới. Mặc định chưa ai khai Gmail gửi thư.
create schema if not exists cw;
create schema if not exists cw_private;
create table if not exists cw.member_profiles (user_id uuid primary key, personal_email text);
create table if not exists cw_private.mail_senders (user_id uuid primary key);
create table if not exists cw_private.notification_email_outbox (
  id bigint generated always as identity primary key,
  recipient_id uuid,
  to_email text,
  kind text,
  subject text,
  body text,
  link text
);
create or replace function cw_private.person_user_ids(p_user uuid) returns uuid[] language sql stable as $$
  select array[p_user]
$$;
