-- Tìm kiếm không cần gõ dấu: "tuyen sinh" tìm ra "Tuyển sinh", "dao tao" tìm ra "Đào tạo".
-- Mỗi bảng có một "cột tính sẵn" tim_khong_dau (hàm nhận một dòng của bảng, PostgREST lọc được như cột).
-- Không thêm cột, không đổi dữ liệu; hàm chạy bằng quyền người gọi trên những dòng RLS đã cho xem.
-- Chạy lại được nhiều lần.

create or replace function public.bo_dau(t text) returns text
language sql immutable parallel safe as $$
  select lower(translate(normalize(t, NFC),
    'đàảãáạăằẳẵắặâầẩẫấậèẻẽéẹêềểễếệìỉĩíịòỏõóọôồổỗốộơờởỡớợùủũúụưừửữứựỳỷỹýỵĐÀẢÃÁẠĂẰẲẴẮẶÂẦẨẪẤẬÈẺẼÉẸÊỀỂỄẾỆÌỈĨÍỊÒỎÕÓỌÔỒỔỖỐỘƠỜỞỠỚỢÙỦŨÚỤƯỪỬỮỨỰỲỶỸÝỴ',
    'daaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyy'))
$$;
revoke all on function public.bo_dau(text) from public, anon;
grant execute on function public.bo_dau(text) to authenticated;

-- Cuộc họp trên lịch Google. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.calendar_events) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.title, r.description, r.location)) $$;
revoke all on function public.tim_khong_dau(public.calendar_events) from public, anon;
grant execute on function public.tim_khong_dau(public.calendar_events) to authenticated;

-- Hồ sơ cuộc họp. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.meeting_records) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.jira_key, r.meeting_title, r.follow_up)) $$;
revoke all on function public.tim_khong_dau(public.meeting_records) from public, anon;
grant execute on function public.tim_khong_dau(public.meeting_records) to authenticated;

-- Tài liệu họp. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.meeting_items) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.title, r.party, r.note, r.meeting_title, r.file_name)) $$;
revoke all on function public.tim_khong_dau(public.meeting_items) from public, anon;
grant execute on function public.tim_khong_dau(public.meeting_items) to authenticated;

-- Nhóm, dự án. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.groups) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.name, r.description)) $$;
revoke all on function public.tim_khong_dau(public.groups) from public, anon;
grant execute on function public.tim_khong_dau(public.groups) to authenticated;

-- Việc. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.tasks) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.title, r.description)) $$;
revoke all on function public.tim_khong_dau(public.tasks) from public, anon;
grant execute on function public.tim_khong_dau(public.tasks) to authenticated;

-- Lịch nhóm. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.events) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.title, r.description, r.location)) $$;
revoke all on function public.tim_khong_dau(public.events) from public, anon;
grant execute on function public.tim_khong_dau(public.events) to authenticated;

-- Người. Các cột cách nhau bằng xuống dòng để từ khóa không khớp vắt qua hai cột.
create or replace function public.tim_khong_dau(r public.profiles) returns text
language sql stable parallel safe as $$ select public.bo_dau(concat_ws(E'\n', r.full_name, r.email, r.position)) $$;
revoke all on function public.tim_khong_dau(public.profiles) from public, anon;
grant execute on function public.tim_khong_dau(public.profiles) to authenticated;

notify pgrst, 'reload schema';
