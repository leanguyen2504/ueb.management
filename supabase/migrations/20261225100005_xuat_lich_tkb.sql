-- Xuất bảng xếp lịch nháp theo kỳ (core_tkb) lên Lịch: mỗi buổi thành một lịch cá nhân dự kiến (planned).
-- Buổi xuất từ bảng nháp được kéo sang Common Workspace với chữ "Dự kiến:"; bấm "Đã diễn ra" bên đó thì ở đây
-- thôi dự kiến và bắt đầu tính giờ. Lịch dự kiến tự nhập tay vẫn như cũ (không kéo sang).
-- File chạy lại nhiều lần được.

alter table public.personal_items
  add column if not exists tkb_term text,
  add column if not exists tkb_id uuid,
  add column if not exists tkb_day date;
comment on column public.personal_items.tkb_term is 'Học kỳ của bảng nháp core_tkb mà buổi này được xuất ra (null: lịch tự nhập).';
comment on column public.personal_items.tkb_id is 'Dòng core_tkb gốc. Không ràng buộc khoá ngoại: xoá dòng nháp thì lần xuất sau mới gỡ buổi.';
comment on column public.personal_items.tkb_day is 'Ngày gốc theo thời khóa biểu, giữ nguyên khi buổi được dời, để xuất lại không tạo trùng.';
create unique index if not exists personal_items_tkb_key on public.personal_items (owner_id, tkb_id, tkb_day) where tkb_id is not null;

-- Đặt các buổi sắp tới của kỳ đúng theo p_items (mảng rỗng: gỡ hết). Chỉ động tới buổi còn dự kiến, chưa diễn ra
-- và chưa bị sửa tay; buổi đã sửa, đã qua hoặc đã xác nhận được giữ nguyên.
create or replace function public.export_tkb(p_term text, p_items jsonb)
 returns jsonb language plpgsql security invoker set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  removed int;
  added int;
begin
  if uid is null then raise exception 'Bạn cần đăng nhập' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 3000 then
    raise exception 'Danh sách buổi không hợp lệ' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('export_tkb:' || uid, 0));

  delete from public.personal_items p
   where p.owner_id = uid and p.tkb_term = p_term and p.planned and p.starts_at > now() and p.updated_at = p.created_at
     and not exists (
       select 1 from jsonb_to_recordset(p_items) as d(tkb_id uuid, tkb_day date, kind text, teach_kind text, role text, title text,
         starts_at timestamptz, ends_at timestamptz, location text, description text, core_course text)
        where d.tkb_id = p.tkb_id and d.tkb_day = p.tkb_day
          and (d.kind, d.teach_kind, d.role, d.title, d.starts_at, d.ends_at, d.location, d.description, d.core_course)
              is not distinct from (p.kind, p.teach_kind, p.role, p.title, p.starts_at, p.ends_at, p.location, p.description, p.core_course));
  get diagnostics removed = row_count;

  insert into public.personal_items (owner_id, kind, teach_kind, role, title, starts_at, ends_at, location, description, core_course, planned, tkb_term, tkb_id, tkb_day)
  select uid, d.kind, d.teach_kind, d.role, d.title, d.starts_at, d.ends_at, d.location, d.description, d.core_course, true, p_term, d.tkb_id, d.tkb_day
    from jsonb_to_recordset(p_items) as d(tkb_id uuid, tkb_day date, kind text, teach_kind text, role text, title text,
      starts_at timestamptz, ends_at timestamptz, location text, description text, core_course text)
    join public.core_tkb t on t.id = d.tkb_id and t.user_id = uid and t.term = p_term and t.kind is not null
   where d.starts_at > now()
  on conflict (owner_id, tkb_id, tkb_day) where tkb_id is not null do nothing;
  get diagnostics added = row_count;

  return jsonb_build_object('added', added, 'removed', removed,
    'total', (select count(*) from public.personal_items p where p.owner_id = uid and p.tkb_term = p_term));
end $$;
revoke all on function public.export_tkb(text, jsonb) from public, anon;
grant execute on function public.export_tkb(text, jsonb) to authenticated;

-- Dấu "đã diễn ra" bấm ở Common Workspace (cw.attended_events) cập nhật lại lịch dự kiến ở đây.
create or replace function private.tkb_mark_sync()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Bản lưu cố định không còn chữ "Dự kiến:".
    if new.event_key like 'ueb:personal:%' and new.title like 'Dự kiến: %' then
      new.title := substr(new.title, char_length('Dự kiến: ') + 1);
    end if;
    if new.outcome = 'attended' then
      update public.personal_items p set planned = false
       where 'ueb:personal:' || p.id = new.event_key and p.tkb_term is not null and p.planned
         and p.owner_id = any (cw_private.person_user_ids(new.user_id));
    end if;
    return new;
  end if;
  -- Bỏ dấu, hoặc đổi sang "không tham gia": trở lại dự kiến, thôi tính giờ.
  if old.outcome = 'attended' then
    update public.personal_items p set planned = true
     where 'ueb:personal:' || p.id = old.event_key and p.tkb_term is not null and not p.planned
       and p.owner_id = any (cw_private.person_user_ids(old.user_id));
  end if;
  return old;
end $$;
revoke all on function private.tkb_mark_sync() from public, anon, authenticated;

-- Phần nằm trong schema cw (repo klea_workspace). CSDL không có Common Workspace thì bỏ qua.
do $do$
declare
  def text;
  a constant text := 'and cw_private.ueb_item_syncable(pi.id)';
  b constant text := 'case pi.teach_kind when ''dai_hoc''';
begin
  if to_regclass('cw.attended_events') is not null then
    drop trigger if exists tkb_mark_sync on cw.attended_events;
    create trigger tkb_mark_sync before insert or delete on cw.attended_events
      for each row execute function private.tkb_mark_sync();
  end if;
  if to_regprocedure('cw.sync_ueb_work()') is not null then
    def := pg_get_functiondef(to_regprocedure('cw.sync_ueb_work()'));
    if strpos(def, 'pi.tkb_term') = 0 then
      if strpos(def, a) = 0 or strpos(def, b) = 0 then
        raise exception 'cw.sync_ueb_work đã khác bản 44_cw_ueb_sync_cutoff.sql, cần sửa tay phần lịch dự kiến';
      end if;
      def := replace(def, a, 'and (cw_private.ueb_item_syncable(pi.id) or (pi.planned and pi.tkb_term is not null and pi.status <> ''declined''))');
      def := replace(def, b, 'case when pi.planned then ''Dự kiến: '' else '''' end || ' || b);
      execute def;
    end if;
  end if;
end $do$;

notify pgrst, 'reload schema';
