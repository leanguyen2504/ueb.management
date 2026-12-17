-- Đổi loại lịch: chuyển một mục giữa Lịch nhóm (events), Lịch gặp (bookings) và
-- Lịch cá nhân (personal_items) trong một giao dịch: thêm vào bảng đích, xóa ở bảng nguồn,
-- ghi một dòng 'move' vào activity_log rồi trả về id mới.
-- Giữ nguyên tiêu đề, giờ, địa điểm, ghi chú (bookings.topic <-> title, bookings.note <-> description).
-- Lịch tuần BGH (calendar_events) chỉ đọc nên không nhận làm nguồn hay đích.
--
-- Quyền (kiểm tra trong hàm vì hàm chạy SECURITY DEFINER, bỏ qua RLS):
--   * Người gọi phải đang hoạt động và là chủ mục nguồn: events.created_by,
--     bookings.host_id, personal_items.owner_id (việc người khác giao thì không chuyển được).
--   * Đích là Lịch nhóm: phải là thành viên nhóm (group_members) và có quyền tạo lịch trong
--     nhóm (giống quy tắc events_insert), nhóm chưa lưu trữ.
--   * Đích là Lịch gặp: bảng bookings bắt buộc có người xin gặp hoặc thông tin khách
--     (tên + email). Lịch nhóm và lịch cá nhân không có thông tin khách nên không chuyển
--     sang Lịch gặp được; hàm từ chối rõ ràng thay vì tạo lịch gặp thiếu khách.
--   * Đổi nhóm con trong Lịch cá nhân (Giảng dạy / Sự kiện / Công việc / Khác): chỉ cập nhật
--     cột kind, không chuyển bảng.
-- Xóa lịch gặp không kích hoạt thông báo hủy (trigger thông báo chỉ chạy khi thêm / đổi
-- trạng thái), nên khách không nhận thêm thông báo nào: chuyển im lặng.
-- Không đổi RLS hiện có.
create or replace function public.move_calendar_item(
  src_table text, src_id uuid, dst_table text, opts jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  o jsonb := coalesce(opts, '{}'::jsonb);
  v_title text;
  v_desc text;
  v_loc text;
  v_start timestamptz;
  v_end timestamptz;
  v_all_day boolean := false;
  v_src_group uuid;
  v_src_info jsonb;
  v_group uuid;
  v_kind text;
  v_role text;
  v_place text;
  v_new uuid;
  ev public.events%rowtype;
  bk public.bookings%rowtype;
  pit public.personal_items%rowtype;
begin
  if uid is null or not private.is_active_user() then
    raise exception 'Bạn cần đăng nhập bằng tài khoản đang hoạt động' using errcode = '42501';
  end if;
  if src_table not in ('events', 'bookings', 'personal_items') then
    raise exception 'Không đổi được loại lịch này' using errcode = '22023';
  end if;
  if dst_table not in ('events', 'bookings', 'personal_items') then
    raise exception 'Không chuyển được sang loại lịch này' using errcode = '22023';
  end if;
  if src_table = dst_table and src_table <> 'personal_items' then
    raise exception 'Lịch đã thuộc loại này' using errcode = '22023';
  end if;

  -- 1. Đọc và khóa mục nguồn, kiểm tra chủ sở hữu.
  if src_table = 'events' then
    select * into ev from public.events where id = src_id for update;
    if not found or ev.created_by is distinct from uid then
      raise exception 'Bạn không có quyền đổi loại lịch này' using errcode = '42501';
    end if;
    v_title := ev.title; v_desc := ev.description; v_loc := ev.location;
    v_start := ev.starts_at; v_end := ev.ends_at; v_src_group := ev.group_id;
    v_src_info := jsonb_build_object('table', 'events', 'id', ev.id, 'group_id', ev.group_id, 'kind', ev.kind);
  elsif src_table = 'bookings' then
    select * into bk from public.bookings where id = src_id for update;
    if not found or bk.host_id is distinct from uid then
      raise exception 'Bạn không có quyền đổi loại lịch này' using errcode = '42501';
    end if;
    if bk.status not in ('pending', 'accepted') then
      raise exception 'Lịch gặp đã hủy hoặc từ chối thì không đổi loại được' using errcode = '22023';
    end if;
    v_title := bk.topic; v_desc := bk.note; v_loc := null;
    v_start := bk.starts_at; v_end := bk.ends_at;
    -- Không ghi tên / email / mã khách vào nhật ký (nhật ký nhóm có thể xem được).
    v_src_info := jsonb_build_object('table', 'bookings', 'id', bk.id, 'status', bk.status);
  else
    select * into pit from public.personal_items where id = src_id for update;
    if not found or pit.owner_id is distinct from uid then
      raise exception 'Bạn không có quyền đổi loại lịch này' using errcode = '42501';
    end if;
    if pit.assigned_by is not null then
      raise exception 'Việc do người khác giao thì không đổi loại được' using errcode = '42501';
    end if;
    v_title := pit.title; v_desc := pit.description; v_loc := pit.location;
    v_start := pit.starts_at; v_end := pit.ends_at; v_all_day := pit.all_day;
    v_src_info := jsonb_build_object('table', 'personal_items', 'id', pit.id, 'kind', pit.kind);
  end if;

  -- 2. Thêm vào bảng đích (hoặc chỉ đổi nhóm con trong Lịch cá nhân).
  if dst_table = 'personal_items' then
    v_kind := coalesce(nullif(o ->> 'kind', ''), 'cong_viec');
    v_role := nullif(o ->> 'role', '');
    v_place := nullif(o ->> 'place', '');
    if v_kind not in ('giang_day', 'su_kien', 'cong_viec', 'khac') then
      raise exception 'Nhóm lịch cá nhân không hợp lệ' using errcode = '22023';
    end if;

    if src_table = 'personal_items' then
      if v_kind = pit.kind then
        raise exception 'Lịch đã thuộc nhóm này' using errcode = '22023';
      end if;
      update public.personal_items set kind = v_kind where id = pit.id;
      v_new := pit.id;
    else
      if v_role is not null and v_role not in ('giang_vien_chinh', 'tro_giang', 'bao_cao_vien', 'to_chuc', 'tham_du', 'thuc_hien') then
        raise exception 'Vai trò không hợp lệ' using errcode = '22023';
      end if;
      if v_place is not null and v_place not in ('truong', 'khoa', 'ngoai_truong', 'truc_tuyen') then
        raise exception 'Nơi làm việc không hợp lệ' using errcode = '22023';
      end if;
      if char_length(v_title) > 300 then
        raise exception 'Tiêu đề dài quá 300 ký tự, lịch cá nhân không nhận' using errcode = '22023';
      end if;
      if char_length(v_loc) > 300 then
        raise exception 'Địa điểm dài quá 300 ký tự, lịch cá nhân không nhận' using errcode = '22023';
      end if;
      if char_length(v_desc) > 4000 then
        raise exception 'Ghi chú dài quá 4000 ký tự, lịch cá nhân không nhận' using errcode = '22023';
      end if;
      insert into public.personal_items (owner_id, kind, role, place, title, starts_at, ends_at, all_day, location, description)
      values (uid, v_kind, v_role, v_place, v_title, v_start, v_end, v_all_day, v_loc, v_desc)
      returning id into v_new;
    end if;

  elsif dst_table = 'events' then
    begin
      v_group := nullif(o ->> 'group_id', '')::uuid;
    exception when invalid_text_representation then
      v_group := null;
    end;
    if v_group is null then
      raise exception 'Hãy chọn nhóm' using errcode = '22023';
    end if;
    if not exists (select 1 from public.groups g where g.id = v_group and g.archived_at is null)
       or not exists (select 1 from public.group_members m where m.group_id = v_group and m.user_id = uid)
       or not private.has_group_perm(v_group, 'create') then
      raise exception 'Bạn không phải thành viên có quyền tạo lịch trong nhóm này' using errcode = '42501';
    end if;
    v_kind := coalesce(nullif(o ->> 'kind', ''), 'meeting');
    if v_kind not in ('meeting', 'event', 'deadline', 'other') then
      raise exception 'Loại lịch nhóm không hợp lệ' using errcode = '22023';
    end if;
    insert into public.events (group_id, title, description, location, kind, starts_at, ends_at, created_by, updated_by)
    values (v_group, v_title, v_desc, v_loc, v_kind::public.event_kind, v_start, v_end, uid, uid)
    returning id into v_new;

  else
    raise exception 'Lịch gặp cần thông tin khách (tên, email); lịch này không có nên không chuyển sang Lịch gặp được'
      using errcode = '22023';
  end if;

  -- 3. Xóa mục nguồn (trừ khi chỉ đổi nhóm con trong Lịch cá nhân).
  if src_table <> dst_table then
    if src_table = 'events' then
      delete from public.events where id = ev.id;
    elsif src_table = 'bookings' then
      delete from public.bookings where id = bk.id;
    else
      delete from public.personal_items where id = pit.id;
    end if;
  end if;

  -- 4. Nhật ký.
  insert into public.activity_log (actor_id, action, entity_type, entity_id, group_id, old_data, new_data)
  values (
    uid, 'move', dst_table, v_new::text,
    case when dst_table = 'events' then v_group else v_src_group end,
    v_src_info,
    jsonb_build_object('table', dst_table, 'id', v_new, 'title', v_title, 'kind', v_kind,
      'group_id', v_group, 'starts_at', v_start, 'ends_at', v_end)
  );

  return jsonb_build_object('id', v_new, 'table', dst_table, 'kind', v_kind, 'group_id', v_group);
end;
$$;

revoke execute on function public.move_calendar_item(text, uuid, text, jsonb) from public, anon;
grant execute on function public.move_calendar_item(text, uuid, text, jsonb) to authenticated;
