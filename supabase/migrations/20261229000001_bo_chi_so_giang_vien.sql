-- Trang Bộ chỉ số giảng viên (/chi-so): tự theo dõi điểm tuần và điều kiện chuyển giai đoạn.
-- Nội dung bộ chỉ số (tên, trọng số, cách tính) là tài liệu nội bộ: chỉ nhập vào bảng gv_khung bằng SQL, không để trong repo.
-- Dữ liệu cá nhân (4 bảng còn lại): chỉ chủ xem và sửa được.

create table if not exists public.gv_khung (
  key text primary key check (key ~ '^[a-z0-9_.-]{1,40}$'),
  kind text not null check (kind in ('khung', 'chi_so', 'dieu_kien', 'nang_luc')),
  nhom text,                       -- nhóm chỉ số ('1'…'6') hoặc bước chuyển giai đoạn / trục năng lực
  code text,
  title text not null,
  weights jsonb,                   -- {"ttsgv":n,"tro_giang":n,"gvts":n}
  method text,
  source text,
  auto_rule text check (auto_rule in ('bao_cao', 'gio_log', 'dung_han', 'chat_luong', 'khoi_luong', 'cham_cong')),
  meta jsonb not null default '{}'::jsonb,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);
comment on table public.gv_khung is 'Bộ chỉ số và lộ trình giảng viên (nội dung nội bộ, nhập bằng SQL).';

-- Vị trí theo thời gian: mỗi tuần dùng cột trọng số của vị trí có hiệu lực ở ngày cuối tuần.
create table if not exists public.gv_vi_tri (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tu_ngay date not null,
  vi_tri text not null check (vi_tri in ('ttsgv', 'tro_giang', 'gvts')),
  primary key (user_id, tu_ngay)
);

-- Ngày phải cập nhật và ngày đã báo cáo kết quả. Không có dòng: thứ 2–6 là ngày phải cập nhật, chưa báo cáo.
create table if not exists public.gv_ngay (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  ngay date not null,
  yeu_cau boolean not null default true,
  da_bao_cao boolean not null default false,
  ghi_chu text check (char_length(ghi_chu) <= 300),
  primary key (user_id, ngay)
);

-- Điểm tự nhập theo tuần (thứ 7 đến thứ 6); có dòng thì thay cho điểm tự tính.
create table if not exists public.gv_diem (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tuan date not null check (extract(isodow from tuan) = 6),
  chi_so text not null references public.gv_khung (key) on delete cascade,
  khong_ap_dung boolean not null default false,
  diem numeric(5, 2) check (diem between 0 and 100),
  nguoi_xac_nhan text check (char_length(nguoi_xac_nhan) <= 200),
  minh_chung text check (minh_chung ~* '^https?://' and char_length(minh_chung) <= 1000),
  ghi_chu text check (char_length(ghi_chu) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, tuan, chi_so),
  check (khong_ap_dung or diem is not null or ghi_chu is not null or minh_chung is not null or nguoi_xac_nhan is not null)
);

-- Mỗi mã Jira thuộc đúng một nhóm chỉ số (tránh tính trùng). Skill tạo mã Jira ghi vào đây khi tạo mã.
create table if not exists public.gv_ma_jira (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  issue_key text not null check (issue_key ~ '^[A-Z][A-Z0-9_]*-[0-9]+$'),
  nhom text not null check (nhom in ('1', '2', '3', '6', 'khong')),
  chat_luong smallint check (chat_luong in (0, 50, 75, 100)),
  nguoi_nghiem_thu text check (char_length(nguoi_nghiem_thu) <= 200),
  ghi_chu text check (char_length(ghi_chu) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, issue_key)
);

create table if not exists public.gv_tien_do (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  muc text not null references public.gv_khung (key) on delete cascade,
  trang_thai text not null default 'chua' check (trang_thai in ('chua', 'dang_lam', 'da_co')),
  muc_do smallint check (muc_do between 0 and 4),
  han date,
  minh_chung text check (minh_chung ~* '^https?://' and char_length(minh_chung) <= 1000),
  ghi_chu text check (char_length(ghi_chu) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, muc)
);

alter table public.gv_khung enable row level security;
revoke all on public.gv_khung from public, anon, authenticated;
grant select, insert, update, delete on public.gv_khung to authenticated;
drop policy if exists gv_khung_doc on public.gv_khung;
create policy gv_khung_doc on public.gv_khung for select to authenticated using ((select private.is_active_user()));
drop policy if exists gv_khung_them on public.gv_khung;
create policy gv_khung_them on public.gv_khung for insert to authenticated with check ((select private.is_admin()));
drop policy if exists gv_khung_sua on public.gv_khung;
create policy gv_khung_sua on public.gv_khung for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists gv_khung_xoa on public.gv_khung;
create policy gv_khung_xoa on public.gv_khung for delete to authenticated using ((select private.is_admin()));

do $$
declare t text;
begin
  foreach t in array array['gv_vi_tri', 'gv_ngay', 'gv_diem', 'gv_ma_jira', 'gv_tien_do'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = (select auth.uid()) and (select private.is_active_user())) with check (user_id = (select auth.uid()) and (select private.is_active_user()))', t || '_own', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
