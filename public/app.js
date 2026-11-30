  let currentYear, currentMonth;
  let selectedDates = {};
  let siteByDay = {}; // { 'YYYY-MM': { day: '現場名' } }
  const today = new Date();

  (function init() {
    currentYear = today.getFullYear();
    currentMonth = today.getMonth();

    const savedKey = localStorage.getItem('demenchou_v3') !== null ? 'demenchou_v3' : 'demenchou_v2';
    const saved = localStorage.getItem(savedKey);
    if (saved) {
      try {
        applyData(JSON.parse(saved));
      } catch (e) {
        // 壊れたデータを次の保存で上書きしないよう、別名で残してから空の状態で起動する
        localStorage.setItem(`demenchou_broken_${Date.now()}`, saved);
        localStorage.removeItem(savedKey);
        applyData({});
        showNotice('保存データが壊れていて読み込めませんでした。元のデータは別名で残してあります。書き出した控えがあれば「読み込む」から戻せます。');
      }
    }

    // toISOString() は UTC なので、日本時間の 0〜9 時に前日になる。端末の日付で作る
    document.getElementById('print-date').value = localDateStr(today);
    refreshAll();
  })();

  // 保存形式のデータを画面と変数に反映する。形が合わなければ例外を投げる
  function applyData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('データの形式が違います');
    if (data.dates != null && typeof data.dates !== 'object') throw new Error('作業日の形式が違います');
    if (data.sites != null && typeof data.sites !== 'object') throw new Error('現場名の形式が違います');

    const nextDates = {};
    for (const k in (data.dates || {})) {
      const m = new Map();
      const entry = data.dates[k];
      if (Array.isArray(entry)) {
        entry.forEach(item => {
          if (Array.isArray(item)) m.set(Number(item[0]), item[1] === 'half' ? 'half' : 'full'); // [day, type]
          else m.set(Number(item), 'full'); // 旧形式（数値のみ）は全て一日扱い
        });
      }
      nextDates[k] = m;
    }
    const nextSites = {};
    for (const k in (data.sites || {})) {
      nextSites[k] = {};
      for (const d in data.sites[k]) nextSites[k][Number(d)] = String(data.sites[k][d]);
    }

    selectedDates = nextDates;
    siteByDay = nextSites;
    const str = v => (v == null ? '' : String(v));
    document.getElementById('worker-name').value = str(data.workerName);
    document.getElementById('site-name').value = str(data.siteName);
    document.getElementById('work-content').value = str(data.workContent);
    document.getElementById('daily-rate').value = str(data.dailyRate);
    document.getElementById('memo-text').value = str(data.memo);
  }

  function refreshAll() {
    renderCalendar();
    updateSummary();
    renderChips();
  }

  function showNotice(msg, ok) {
    const el = document.getElementById('notice');
    el.textContent = msg;
    el.className = 'notice show' + (ok ? ' ok' : '');
    window.scrollTo(0, 0);
  }

  // データの控えを JSON ファイルで書き出す
  function exportData() {
    const json = JSON.stringify({ app: 'demenchou', version: 3, exportedAt: new Date().toISOString(), ...buildData() }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `demenchou-${localDateStr(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // 書き出した控えを読み込む（今のデータは置き換わる）
  function importData(input) {
    const file = input.files && input.files[0];
    input.value = ''; // 同じファイルを続けて選べるように
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try {
        data = JSON.parse(reader.result);
        if (data.app !== 'demenchou') throw new Error('出面帳の控えではありません');
      } catch (e) {
        showNotice(`読み込めませんでした（${e.message}）。「書き出す」で作ったファイルを選んでください。`);
        return;
      }
      if (!confirm('今のデータを、選んだ控えの内容で置き換えます。よろしいですか？')) return;
      const before = buildData();
      try {
        applyData(data);
      } catch (e) {
        applyData(before);
        showNotice(`読み込めませんでした（${e.message}）。`);
        return;
      }
      saveData();
      refreshAll();
      showNotice('控えを読み込みました。', true);
    };
    reader.onerror = () => showNotice('ファイルを読めませんでした。');
    reader.readAsText(file);
  }

  // 日当は円単位（小数は切り捨て）。半日は日当の半分を円未満切り捨て
  function getRate() {
    return Math.max(0, Math.floor(parseFloat(document.getElementById('daily-rate').value) || 0));
  }
  function amountOf(type, rate) {
    return type === 'half' ? Math.floor(rate / 2) : rate;
  }

  function localDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function buildData() {
    const datesObj = {};
    for (const k in selectedDates) datesObj[k] = [...selectedDates[k].entries()];
    return {
      dates: datesObj,
      sites: siteByDay,
      workerName: document.getElementById('worker-name').value,
      siteName: document.getElementById('site-name').value,
      workContent: document.getElementById('work-content').value,
      dailyRate: document.getElementById('daily-rate').value,
      memo: document.getElementById('memo-text').value
    };
  }
  function saveData() {
    localStorage.setItem('demenchou_v3', JSON.stringify(buildData()));
  }
  function saveSettings() { saveData(); }

  function getKey() { return `${currentYear}-${String(currentMonth+1).padStart(2,'0')}`; }

  function renderCalendar() {
    document.getElementById('month-label').textContent = `${currentYear}年 ${currentMonth+1}月`;
    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth+1, 0).getDate();
    const key = getKey();
    const sel = selectedDates[key] || new Map();

    for (let i = 0; i < firstDay; i++) {
      const el = document.createElement('div');
      el.className = 'cal-day empty';
      grid.appendChild(el);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(currentYear, currentMonth, d).getDay();
      const el = document.createElement('div');
      let cls = 'cal-day';
      if (dow === 0) cls += ' sun';
      if (dow === 6) cls += ' sat';
      const type = sel.get(d);
      if (type) cls += ' selected';
      if (type === 'half') cls += ' half';
      if (currentYear === today.getFullYear() && currentMonth === today.getMonth() && d === today.getDate()) cls += ' today';
      el.className = cls;
      el.innerHTML = type === 'half' ? `${d}<span class="half-badge">半</span>` : `${d}`;
      el.addEventListener('click', () => toggleDay(d));
      grid.appendChild(el);
    }
  }

  function toggleDay(d) {
    const key = getKey();
    if (!selectedDates[key]) selectedDates[key] = new Map();
    const map = selectedDates[key];
    if (!map.has(d)) map.set(d, 'full');
    else if (map.get(d) === 'full') map.set(d, 'half');
    else { map.delete(d); clearSite(key, d); }
    saveData();
    renderCalendar();
    updateSummary();
    renderChips();
  }

  function removeDay(d) {
    const key = getKey();
    if (selectedDates[key]) selectedDates[key].delete(d);
    clearSite(key, d);
    saveData();
    renderCalendar();
    updateSummary();
    renderChips();
  }

  function changeMonth(delta) {
    currentMonth += delta;
    if (currentMonth > 11) { currentMonth = 0; currentYear++; }
    if (currentMonth < 0) { currentMonth = 11; currentYear--; }
    renderCalendar();
    updateSummary();
    renderChips();
  }

  function updateSummary() {
    const key = getKey();
    const map = selectedDates[key] || new Map();
    const rate = getRate();
    let fullCount = 0, halfCount = 0, total = 0;
    for (const type of map.values()) {
      if (type === 'half') halfCount++; else fullCount++;
      total += amountOf(type, rate);
    }
    const totalDays = fullCount + halfCount * 0.5;
    const daysStr = Number.isInteger(totalDays) ? totalDays : totalDays.toFixed(1);
    document.getElementById('sum-days').innerHTML = `${daysStr}<span>日</span>`;
    document.getElementById('sum-amount').textContent = total > 0 ? `¥ ${total.toLocaleString()}` : '¥ 0';
  }

  function renderChips() {
    const key = getKey();
    const sel = selectedDates[key] ? [...selectedDates[key].entries()].sort((a,b)=>a[0]-b[0]) : [];
    const wrap = document.getElementById('selected-chips');
    if (sel.length === 0) {
      wrap.innerHTML = '<span class="empty-chips">カレンダーの日付をタップしてください</span>';
      return;
    }
    const sites = siteByDay[key] || {};
    const def = document.getElementById('site-name').value.trim();
    wrap.innerHTML = '<div class="day-list">' + sel.map(([d, type]) => {
      const dow = ['日','月','火','水','木','金','土'][new Date(currentYear, currentMonth, d).getDay()];
      const tag = type === 'half' ? '<span class="day-type">半</span>' : '';
      return `<div class="day-row">
        <span class="day-label">${currentMonth+1}/${d}（${dow}）${tag}</span>
        <input class="day-site" list="site-list" value="${esc(sites[d] || '')}"
          placeholder="${esc(def)}" data-day="${d}" aria-label="${d}日の現場名">
        <button class="day-del" data-day="${d}" aria-label="${d}日を解除">×</button>
      </div>`;
    }).join('') + '</div>';
    updateSiteList();
  }

  function setSite(d, value) {
    const key = getKey();
    if (!siteByDay[key]) siteByDay[key] = {};
    if (value.trim()) siteByDay[key][d] = value;
    else delete siteByDay[key][d];
    saveData();
  }

  function clearSite(key, d) {
    if (siteByDay[key]) delete siteByDay[key][d];
  }

  // 過去に入力した現場名を候補として出す
  function updateSiteList() {
    const names = new Set();
    const def = document.getElementById('site-name').value.trim();
    if (def) names.add(def);
    for (const k in siteByDay) for (const d in siteByDay[k]) {
      const v = (siteByDay[k][d] || '').trim();
      if (v) names.add(v);
    }
    document.getElementById('site-list').innerHTML =
      [...names].map(n => `<option value="${esc(n)}"></option>`).join('');
  }

  function esc(str) {
    return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function openPrintModal() {
    // 出面帳は表示中の月の分だけ作るので、どの月が対象かを見せる
    document.getElementById('modal-target').textContent = `対象：${currentYear}年${currentMonth+1}月の分`;
    document.getElementById('modal').classList.add('open');
  }
  function closeModal() {
    document.getElementById('modal').classList.remove('open');
  }
  function closeModalOutside(e) {
    if (e.target === document.getElementById('modal')) closeModal();
  }

  function showPrintScreen() {
    const key = getKey();
    const sel = selectedDates[key] ? [...selectedDates[key].entries()].sort((a,b)=>a[0]-b[0]) : [];
    const workerName = document.getElementById('worker-name').value.trim() || '　　　　';
    const defaultSite = document.getElementById('site-name').value.trim();
    const monthSites = siteByDay[key] || {};
    const workContent = document.getElementById('work-content').value.trim() || '農作業';
    const rate = getRate();
    const memo = document.getElementById('memo-text').value.trim();
    const printToRaw = document.getElementById('print-to').value.trim();
    // 入力に敬称が付いていれば「様」を足さない（「〇〇 様 様」を防ぐ）
    const printTo = printToRaw
      ? printToRaw + (/(様|殿|御中)$/.test(printToRaw) ? '' : ' 様')
      : '　　　　 様';
    const printDate = document.getElementById('print-date').value;

    let fullCount = 0, halfCount = 0, total = 0;
    sel.forEach(([, type]) => {
      if (type === 'half') halfCount++; else fullCount++;
      total += amountOf(type, rate);
    });
    const totalDays = fullCount + halfCount * 0.5;
    const totalDaysStr = Number.isInteger(totalDays) ? totalDays : totalDays.toFixed(1);

    const issueDateStr = (() => {
      const d = new Date(printDate + 'T00:00:00');
      return isNaN(d) ? '' : `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
    })();

    const rows = sel.length === 0
      ? '<tr><td colspan="6" style="color:#999;padding:16px;">作業日が選択されていません</td></tr>'
      : sel.map(([d, type], i) => {
          const dow = ['日','月','火','水','木','金','土'][new Date(currentYear, currentMonth, d).getDay()];
          const amount = amountOf(type, rate);
          return `<tr>
            <td>${i+1}</td>
            <td>${currentYear}年${currentMonth+1}月${d}日（${dow}）</td>
            <td>${esc((monthSites[d] || '').trim() || defaultSite || '—')}</td>
            <td>${esc(workContent)}</td>
            <td>${type === 'half' ? '半日' : '一日'}</td>
            <td>${rate > 0 ? '¥' + amount.toLocaleString() : '—'}</td>
          </tr>`;
        }).join('');

    document.getElementById('demenchou-doc').innerHTML = `
      <div class="doc-title">出　面　帳</div>
      <div class="doc-meta">
        <span>依頼主：${esc(printTo)}　／　作業者：${esc(workerName)}</span>
        <span>発行日：${issueDateStr}</span>
      </div>
      <div class="doc-period">
        対象期間：${currentYear}年${currentMonth+1}月　　出勤日数：${totalDaysStr}日${(fullCount>0||halfCount>0) ? '（一日×'+fullCount+'・半日×'+halfCount+'）' : ''}
        ${memo ? '　　備考：' + esc(memo) : ''}
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:32px;">No</th>
            <th>作業日</th>
            <th>現場名</th>
            <th>作業内容</th>
            <th style="width:50px;">区分</th>
            <th style="width:90px;">金額</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="doc-total">合計支払額　¥${total.toLocaleString()}</div>
      <div class="doc-sign">
        <div class="doc-sign-box"><div class="doc-sign-line"></div>依頼主 確認印</div>
        <div class="doc-sign-box"><div class="doc-sign-line"></div>作業者 署名</div>
      </div>
    `;

    closeModal();
    document.getElementById('print-screen').classList.add('show');
    document.body.classList.add('ps-open');
    window.scrollTo(0, 0);
  }

  function closePrintScreen() {
    document.getElementById('print-screen').classList.remove('show');
    document.body.classList.remove('ps-open');
  }

  // ---- 画面の操作をつなぐ（CSP でページ内の onclick 等は動かないため、ここでまとめて登録する） ----
  const $ = id => document.getElementById(id);
  $('open-print').addEventListener('click', openPrintModal);
  document.querySelectorAll('.nav-btn[data-month]').forEach(btn =>
    btn.addEventListener('click', () => changeMonth(Number(btn.dataset.month))));
  ['worker-name', 'work-content', 'memo-text'].forEach(id => $(id).addEventListener('input', saveSettings));
  $('daily-rate').addEventListener('input', () => { updateSummary(); saveSettings(); });
  $('site-name').addEventListener('input', () => { saveSettings(); renderChips(); });
  $('export-btn').addEventListener('click', exportData);
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', e => importData(e.target));
  $('modal').addEventListener('click', closeModalOutside);
  $('modal-cancel').addEventListener('click', closeModal);
  $('modal-create').addEventListener('click', showPrintScreen);
  $('ps-back').addEventListener('click', closePrintScreen);
  $('ps-print').addEventListener('click', () => window.print());

  // 作業日の一覧は描き直すので、親要素で受ける
  const chips = $('selected-chips');
  chips.addEventListener('input', e => {
    if (e.target.matches('.day-site')) setSite(Number(e.target.dataset.day), e.target.value);
  });
  chips.addEventListener('change', e => {
    if (e.target.matches('.day-site')) updateSiteList();
  });
  chips.addEventListener('click', e => {
    const btn = e.target.closest('.day-del');
    if (btn) removeDay(Number(btn.dataset.day));
  });

  // オフラインでも起動できるように Service Worker を登録する（sw.js）。
  // localhost 以外の http では使えないので、対応していなければ何もしない
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
