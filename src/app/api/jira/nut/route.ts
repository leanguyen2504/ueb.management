import { collectMyJira } from '@/lib/jira/collect';
import { collectNckh } from '@/lib/nckh/collect';
import { NCKH_ORIGIN } from '@/lib/nckh/parse';
import { serverEnv } from '@/lib/env';

// Mã JavaScript mà nút "Đồng bộ Jira" (bookmarklet) nạp vào trang Jira.
// Chạy trong trình duyệt của chính người dùng, trên trang Jira đã đăng nhập: đọc dữ liệu của chính họ
// qua Jira REST API (cookie đăng nhập Jira không rời khỏi trình duyệt), rồi gửi về /api/jira/nhap kèm mã đồng bộ.
export const dynamic = 'force-dynamic';

export function GET() {
  const app = JSON.stringify(serverEnv.appUrl().replace(/\/+$/, ''));
  const js = `(function () {
  var cs = document.currentScript;
  var KEY = cs && cs.getAttribute('data-k');
  var APP = ${app};
  var box = document.getElementById('ueb-jira-sync') || document.createElement('div');
  box.id = 'ueb-jira-sync';
  box.setAttribute('style', 'position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:360px;padding:12px 14px;border-radius:12px;background:#8b1c24;color:#fff;font:14px/1.45 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)');
  document.body.appendChild(box);
  function say(m, html) { if (html) box.innerHTML = m; else box.textContent = 'UEB · ' + m; }
  if (!KEY) { say('Thiếu mã đồng bộ. Hãy tạo lại nút trên trang Jira của tôi ở web UEB.'); return; }
  if (/chamcong/i.test(location.hostname + location.pathname)) { syncPunches(); return; }
  if (/(^|\\.)core\\.tradavn\\.com$/i.test(location.hostname)) { syncCore(); return; }
  if (location.origin === ${JSON.stringify(NCKH_ORIGIN)}) { syncNckh(); return; }
  var collect = (${collectMyJira.toString()});
  var ctx = (window.AJS && typeof window.AJS.contextPath === 'function' && window.AJS.contextPath()) || '';
  // Bấm một lần: đọc ngay, rồi tự đọc lại mỗi 30 phút khi tab Jira còn mở (và đang hiện trên màn hình).
  var busy = false;
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function runJira(auto) {
    if (busy) return;
    busy = true;
    collect(location.origin + ctx, { onProgress: auto ? function () {} : say })
    .then(function (snap) {
      if (!auto) say('Đang gửi về web UEB…');
      return fetch(APP + '/api/jira/nhap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
        body: JSON.stringify(snap)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
          var at = new Date();
          say('UEB · Đã cập nhật ' + j.issues + ' mã việc, ' + j.worklogs + ' worklog, ' + j.mentions + ' comment nhắc tên bạn. Lúc ' + pad2(at.getHours()) + ':' + pad2(at.getMinutes()) +
            ', tự cập nhật mỗi 30 phút khi tab này còn mở. <a href="' + APP + '/jira" target="_blank" style="color:#fde68a;text-decoration:underline">Mở trang Jira của tôi</a>' +
            ' <a href="#" onclick="this.parentNode.style.display=&quot;none&quot;;return false" style="color:#fff;opacity:.7;margin-left:6px">Ẩn</a>', true);
          if (!auto) box.style.display = '';
        });
      });
    })
    .catch(function (e) {
      box.style.display = '';
      say('Lỗi: ' + (e && e.message ? e.message : e) + ' (Hãy mở trang Jira của trường, đăng nhập rồi bấm lại.)');
    })
    .then(function () { busy = false; });
  }
  runJira(false);
  if (window.__uebJiraTimer) clearInterval(window.__uebJiraTimer);
  window.__uebJiraTimer = setInterval(function () { if (!document.hidden) runJira(true); }, 1800000);

  // Trang chấm công của trường: đọc báo cáo bằng phiên đăng nhập của chính bạn, chỉ giữ dòng của bạn, gửi về web.
  function syncPunches() {
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function fold(s) { return String(s || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[\\u0111\\u0110]/g, 'd').toLowerCase().replace(/\\s+/g, ' ').trim(); }
    function email() {
      var el = document.querySelector('#userEmailDisplay [data-cfemail]');
      if (el) {
        var h = el.getAttribute('data-cfemail'), k = parseInt(h.substr(0, 2), 16), out = '';
        for (var i = 2; i < h.length; i += 2) out += String.fromCharCode(parseInt(h.substr(i, 2), 16) ^ k);
        return out;
      }
      var t = document.getElementById('userEmailDisplay');
      return t ? t.textContent.trim() : '';
    }
    var nameEl = document.getElementById('userNameDisplay');
    var me = { name: nameEl ? nameEl.textContent.trim() : '', email: email() };
    if (!me.name && !me.email) { say('Không thấy tên người đăng nhập trên trang. Hãy đăng nhập trang chấm công rồi bấm lại.'); return; }
    var local = me.email.split('@')[0].toLowerCase();
    function run(months) {
      var now = new Date();
      var start = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
      var chunks = [];
      for (var d = new Date(start); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        var end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        chunks.push([ymd(d), ymd(end > now ? now : end)]);
      }
      var rows = [], synced = null, excuseError = false;
      var p = Promise.resolve();
      chunks.forEach(function (c, i) {
        p = p.then(function () {
          say('Đang đọc chấm công ' + c[0].slice(5, 7) + '/' + c[0].slice(0, 4) + ' (' + (i + 1) + '/' + chunks.length + ')…');
          return fetch('/api/chamcong/bao-cao?tu=' + c[0] + '&den=' + c[1], { credentials: 'same-origin' }).then(function (r) {
            if (!r.ok) throw new Error('Trang chấm công trả lỗi HTTP ' + r.status + '. Hãy đăng nhập lại trang chấm công.');
            return r.json();
          }).then(function (j) {
            (j.danhSach || []).forEach(function (x) {
              var u = String(x.username || '').toLowerCase();
              if ((local && u === local) || (me.name && fold(x.hoTen) === fold(me.name))) rows.push(x);
            });
            if (j.dongBoLanCuoi) { var t = new Date(j.dongBoLanCuoi); if (!isNaN(t)) synced = t.toISOString(); }
            if (j.giaiTrinhLoi) excuseError = true;
          });
        });
      });
      return p.then(function () {
        if (!rows.length) throw new Error('Không thấy dòng chấm công nào của ' + (me.name || me.email) + '.');
        say('Đang gửi ' + rows.length + ' ngày chấm công về web UEB…');
        return fetch(APP + '/api/jira/cham-cong', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
          body: JSON.stringify({ from: chunks[0][0], to: chunks[chunks.length - 1][1], sourceSyncedAt: synced, excuseError: excuseError, me: me, rows: rows })
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
          var at = new Date();
          say('UEB · Đã cập nhật ' + j.days + ' ngày chấm công' + (j.errorDays ? ', <b>' + j.errorDays + ' ngày có lỗi</b>' : ', không có lỗi') +
            (j.excuseError ? '. <b>Chú ý:</b> hệ thống chấm công đang không đọc được đơn nghỉ phép, số lỗi có thể chưa trừ nghỉ phép' : '') +
            '. Lúc ' + pad(at.getHours()) + ':' + pad(at.getMinutes()) + ', tự cập nhật mỗi 10 phút khi tab này còn mở. ' +
            '<a href="' + APP + '/lich/cham-cong" target="_blank" style="color:#fde68a;text-decoration:underline">Mở trang Chấm công</a>', true);
        });
      }).catch(function (e) {
        say('Lỗi: ' + (e && e.message ? e.message : e));
      });
    }
    run(3);
    if (window.__uebPunchTimer) clearInterval(window.__uebPunchTimer);
    window.__uebPunchTimer = setInterval(function () { if (!document.hidden) run(1); }, 600000);
  }

  // Trang đăng ký CORE giảng dạy (core.tradavn.com): đọc "Đăng ký của tôi" bằng phiên đăng nhập CORE của chính bạn
  // (mã đăng nhập nằm trong trình duyệt, không gửi về web UEB), rồi gửi danh sách đăng ký về web. Không ghi gì lên CORE.
  function syncCore() {
    var API = 'https://api-core.tradavn.com';
    var busyCore = false;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function me() {
      try { var u = JSON.parse(localStorage.getItem('user') || 'null') || {}; return { email: u.email || '', name: u.fullName || u.name || '' }; }
      catch (e) { return { email: '', name: '' }; }
    }
    function page(token, n) {
      return fetch(API + '/registrations/my?page=' + n + '&pageSize=100', { headers: { Authorization: 'Bearer ' + token } }).then(function (r) {
        if (r.status === 401) throw new Error('Phiên đăng nhập CORE đã hết. Hãy tải lại trang CORE (F5) rồi bấm lại.');
        if (!r.ok) throw new Error('CORE trả lỗi HTTP ' + r.status + '.');
        return r.json();
      });
    }
    function run(auto) {
      if (busyCore) return;
      var token = localStorage.getItem('accessToken');
      var who = me();
      if (!token || !who.email) { say('Hãy đăng nhập trang đăng ký CORE rồi bấm lại.'); return; }
      busyCore = true;
      if (!auto) say('Đang đọc đăng ký CORE của ' + (who.name || who.email) + '…');
      var items = [];
      function next(n) {
        return page(token, n).then(function (j) {
          var got = (j && j.items) || [];
          items = items.concat(got);
          var total = (j && typeof j.total === 'number') ? j.total : items.length;
          if (got.length && items.length < total && n < 20) return next(n + 1);
        });
      }
      // Thêm người phê duyệt của học phần (Trưởng bộ môn) và danh sách tệp minh chứng của từng đăng ký.
      // Chỉ đọc tên, dung lượng, loại tệp; không tải nội dung tệp. Lỗi ở bước này không chặn đồng bộ.
      function enrich() {
        var H = { headers: { Authorization: 'Bearer ' + token } };
        var appr = {};
        var i = 0;
        function json(r) { return r.ok ? r.json() : null; }
        function one() {
          if (i >= items.length) return Promise.resolve();
          var it = items[i++];
          var cid = it && it.course && it.course.id;
          var p1 = fetch(API + '/registrations/' + it.id + '/documents', H).then(json).then(function (d) {
            // CORE báo lỗi thì để trống: web UEB giữ danh sách của lần trước.
            var arr = Array.isArray(d) ? d : d && d.items;
            if (!Array.isArray(arr)) return;
            it._documents = arr.map(function (x) { return { name: x.originalName || x.name || '', size: Number(x.fileSize) || 0, category: x.category || '', uploadedAt: x.uploadedAt || null }; });
          }).catch(function () {});
          var p2 = !cid ? Promise.resolve() : (appr[cid] || (appr[cid] = fetch(API + '/registrations/courses/' + cid + '/approver', H).then(json).catch(function () { return null; })))
            .then(function (a) { if (a && a.approver) it._approver = { name: a.approver.fullName || '', email: a.approver.email || '' }; });
          return Promise.all([p1, p2]).then(one);
        }
        return Promise.all([one(), one(), one(), one()]);
      }
      next(1).then(function () {
        if (!auto) say('Đang đọc người phê duyệt và minh chứng của ' + items.length + ' đăng ký…');
        return enrich();
      }).then(function () {
        if (!auto) say('Đang gửi ' + items.length + ' đăng ký CORE về web UEB…');
        return fetch(APP + '/api/jira/core', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
          body: JSON.stringify({ me: who, items: items })
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
          var at = new Date();
          say('UEB · Đã cập nhật ' + j.registrations + ' đăng ký CORE' + (j.changed ? ', <b>' + j.changed + ' đăng ký đổi trạng thái</b>' : '') +
            '. Lúc ' + pad(at.getHours()) + ':' + pad(at.getMinutes()) + ', tự cập nhật mỗi 10 phút khi tab này còn mở. ' +
            '<a href="' + APP + '/core" target="_blank" style="color:#fde68a;text-decoration:underline">Mở Thông tin CORE</a>' +
            ' <a href="#" onclick="this.parentNode.style.display=&quot;none&quot;;return false" style="color:#fff;opacity:.7;margin-left:6px">Ẩn</a>', true);
          if (!auto || j.changed) box.style.display = '';
        });
      }).catch(function (e) {
        box.style.display = '';
        say('Lỗi: ' + (e && e.message ? e.message : e));
      }).then(function () { busyCore = false; });
    }
    run(false);
    if (window.__uebCoreTimer) clearInterval(window.__uebCoreTimer);
    window.__uebCoreTimer = setInterval(function () { if (!document.hidden) run(true); }, 600000);
  }

  // Cổng NCKH: đọc các bảng chung và trang đang mở bằng phiên đăng nhập của người bấm. Cổng không cho gửi dữ liệu sang web khác,
  // nên mở trang /nckh/nhan của web UEB và chuyển dữ liệu qua cửa sổ đó. Không ghi gì lên Cổng.
  function syncNckh() {
    if (window.__uebNckhBusy) return;
    window.__uebNckhBusy = true;
    var read = (${collectNckh.toString()});
    function link(label, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('style', 'display:inline-block;margin:8px 8px 0 0;padding:6px 10px;border:0;border-radius:8px;background:#fde68a;color:#3b0a0e;font:600 13px system-ui,sans-serif;cursor:pointer');
      b.addEventListener('click', fn);
      box.appendChild(b);
    }
    var hide = function () { box.style.display = 'none'; };
    box.style.display = '';
    say('Đang đọc Cổng NCKH…');
    read(say).then(function (d) {
      var all = [];
      d.pages.forEach(function (p) { p.tables.forEach(function (t) { all.push((t.title || p.title) + ': ' + t.rows.length + ' dòng' + (p.truncated ? ' (mới đọc 100 trang đầu, hãy lọc theo từng khoa)' : '')); }); });
      function copyOutline() { navigator.clipboard.writeText(d.outline).then(function () { alert('Đã chép khung trang (chỉ tên cột, tên ô, không có dữ liệu). Dán gửi cho người làm web để chỉnh nút.'); }); }
      if (!all.length) {
        say('Không thấy bảng dữ liệu nào. ' + d.notes.join(' '));
        if (d.outline) link('Chép khung trang', copyOutline);
        link('Ẩn', hide);
        return;
      }
      var target = new URL(APP).origin, win = null;
      if (window.__uebNckhListener) window.removeEventListener('message', window.__uebNckhListener);
      window.__uebNckhListener = function (e) {
        if (e.origin !== target || !win || e.source !== win || !e.data) return;
        if (e.data.type === 'ueb-nckh-ready') win.postMessage({ type: 'ueb-nckh-data', data: { pages: d.pages } }, target);
        if (e.data.type === 'ueb-nckh-done') {
          say(e.data.ok ? 'Đã cập nhật ' + e.data.rows + ' dòng cho cả website, ' + e.data.added + ' dòng mới.' : 'Lỗi: ' + e.data.error);
          if (!e.data.ok) link('Gửi lại', send);
          link('Ẩn', hide);
        }
      };
      window.addEventListener('message', window.__uebNckhListener);
      function send() {
        win = window.open(APP + '/nckh/nhan', 'ueb-nckh');
        if (!win) alert('Trình duyệt đang chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên cho trang này rồi bấm lại.');
      }
      say('Đã đọc ' + all.join('; ') + '. ' + d.notes.join(' ') + ' Khi gửi, mọi tài khoản web UEB đều xem được. Nếu web UEB hỏi đăng nhập, đăng nhập xong bấm gửi lại.');
      link('Gửi về web UEB', send);
      if (d.outline) link('Chép khung trang thiếu bảng', copyOutline);
      link('Ẩn', hide);
    }).catch(function (e) {
      say('Lỗi: ' + (e && e.message ? e.message : e));
      link('Ẩn', hide);
    }).then(function () { window.__uebNckhBusy = false; });
  }
})();
`;
  return new Response(js, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}
