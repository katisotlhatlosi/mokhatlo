// Mokhatlo 10-Tab Digital Record-Keeping Book Controller

const app = (function () {
  let activeTab = 1;

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatM(amount) {
    const num = Number(amount) || 0;
    const sign = num < 0 ? '-' : '';
    return `${sign}M ${Math.abs(num).toLocaleString('en-LS', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function addMonthsYYYYMMDD(dateStr, months) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const targetMonthIndex = (m - 1) + months;
    const targetYear = y + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
    const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(d, lastDay);
    return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
    toast.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 3600);
  }

  function setBannerError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.add('visible');
    } else {
      el.textContent = '';
      el.classList.remove('visible');
    }
  }

  // ==================== CHOICE TOGGLES (DEFAULT NOTHING) ====================

  const CHOICE_CONFIG = {
    sfMethod: {
      hiddenId: 'sfMethodValue',
      hintId: 'sfMethodHint',
      buttons: [
        { val: 'Cash', elId: 'sfBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'sfBtnAccount', cls: 'selected-account' },
      ],
    },
    savMethod: {
      hiddenId: 'savMethodValue',
      hintId: 'savMethodHint',
      buttons: [
        { val: 'Cash', elId: 'savBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'savBtnAccount', cls: 'selected-account' },
      ],
    },
    sfpType: {
      hiddenId: 'sfpTypeValue',
      hintId: 'sfpTypeHint',
      buttons: [
        { val: 'Gift', elId: 'sfpBtnGift', cls: 'selected-gift' },
        { val: 'Grant', elId: 'sfpBtnGrant', cls: 'selected-grant' },
      ],
    },
    sfpMethod: {
      hiddenId: 'sfpMethodValue',
      hintId: 'sfpMethodHint',
      buttons: [
        { val: 'Cash', elId: 'sfpBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'sfpBtnAccount', cls: 'selected-account' },
      ],
    },
    fineStatus: {
      hiddenId: 'fineStatusValue',
      hintId: 'fineStatusHint',
      buttons: [
        { val: 'Paid', elId: 'fineBtnPaid', cls: 'selected-paid' },
        { val: 'Not Paid', elId: 'fineBtnUnpaid', cls: 'selected-unpaid' },
      ],
    },
    fineMethod: {
      hiddenId: 'fineMethodValue',
      hintId: 'fineMethodHint',
      buttons: [
        { val: 'Cash', elId: 'fineBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'fineBtnAccount', cls: 'selected-account' },
      ],
    },
    loanMethod: {
      hiddenId: 'loanMethodValue',
      hintId: 'loanMethodHint',
      buttons: [
        { val: 'Cash', elId: 'loanBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'loanBtnAccount', cls: 'selected-account' },
      ],
    },
    repayMethod: {
      hiddenId: 'repayMethodValue',
      hintId: 'repayMethodHint',
      buttons: [
        { val: 'Cash', elId: 'repayBtnCash', cls: 'selected-cash' },
        { val: 'Account', elId: 'repayBtnAccount', cls: 'selected-account' },
      ],
    },
  };

  function setChoice(groupKey, value) {
    const cfg = CHOICE_CONFIG[groupKey];
    if (!cfg) return;
    const hidden = document.getElementById(cfg.hiddenId);
    if (hidden) hidden.value = value || '';

    cfg.buttons.forEach((b) => {
      const btn = document.getElementById(b.elId);
      if (!btn) return;
      btn.classList.remove('selected-cash', 'selected-account', 'selected-gift', 'selected-grant', 'selected-paid', 'selected-unpaid');
      if (value && b.val === value) {
        btn.classList.add(b.cls);
      }
    });

    const hint = document.getElementById(cfg.hintId);
    if (hint) {
      hint.classList.remove('error');
      if (value) {
        hint.textContent = `Selected: ${value}`;
      }
    }

    // Special toggle for Tab 5 Fine Paid/Not Paid
    if (groupKey === 'fineStatus') {
      const paidWrap = document.getElementById('finePaidFields');
      if (paidWrap) {
        if (value === 'Paid') {
          paidWrap.style.display = 'flex';
          const paidDateEl = document.getElementById('finePaidDateInput');
          if (paidDateEl && !paidDateEl.value) {
            paidDateEl.value = document.getElementById('fineDateInput').value || todayStr();
          }
        } else {
          paidWrap.style.display = 'none';
          setChoice('fineMethod', '');
        }
      }
    }
  }

  function resetChoice(groupKey, defaultHintText) {
    setChoice(groupKey, '');
    const cfg = CHOICE_CONFIG[groupKey];
    if (cfg && cfg.hintId) {
      const hint = document.getElementById(cfg.hintId);
      if (hint) {
        hint.classList.remove('error');
        hint.textContent = defaultHintText || 'Required — please select an option (no default).';
      }
    }
  }

  // ==================== INIT & REAL-TIME SYNC ====================

  async function init() {
    BookApi.connectRealtime({
      onState: (state, session) => {
        renderAll(state, session);
      },
      onSyncStatus: (online) => {
        const pill = document.getElementById('syncStatusPill');
        const txt = document.getElementById('syncStatusText');
        if (!pill || !txt) return;
        if (online) {
          pill.className = 'sync-pill live';
          txt.textContent = 'Live Sync On';
        } else {
          pill.className = 'sync-pill offline';
          txt.textContent = 'Reconnecting...';
        }
      },
    });

    try {
      await BookApi.refreshAll();
    } catch (e) {
      showToast(`Could not load book data: ${e.message}`, 'error');
    }
  }

  function switchTab(tabNum) {
    activeTab = tabNum;
    document.querySelectorAll('.book-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-tab')) === tabNum);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.remove('active');
    });
    const sec = document.getElementById(`tab${tabNum}`);
    if (sec) sec.classList.add('active');
    renderCurrentTab();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAll(state, session) {
    if (!state) return;
    renderHeader(state, session);
    renderMeeting(state, session);
    renderCurrentTab();
  }

  function renderHeader(state, session) {
    document.getElementById('headerGroupName').textContent = state.group?.name || 'Mokhatlo';
    document.getElementById('headerVillage').textContent = `📍 ${state.group?.village || 'Lesotho'}`;

    const isSec = Boolean(session && session.authenticated && session.role === 'secretary');
    const rolePill = document.getElementById('authRolePill');
    const btnAuth = document.getElementById('btnAuthAction');
    const btnPin = document.getElementById('btnChangePin');
    const globalBanner = document.getElementById('globalViewOnlyBanner');

    if (isSec) {
      rolePill.className = 'role-pill secretary';
      rolePill.textContent = `✍️ ${session.memberName} (Secretary • ${BookApi.isSecretary() ? 'Edit Mode' : 'Meeting Closed'})`;
      btnAuth.textContent = '🚪 Log Out';
      btnAuth.className = 'btn btn-outline btn-sm';
      btnAuth.onclick = handleLogout;
      btnPin.style.display = 'inline-flex';
      if (globalBanner) { globalBanner.style.display = BookApi.isSecretary() ? 'none' : 'flex'; }
    } else if (session && session.role === 'chairperson') {
      rolePill.className = 'role-pill secretary';
      rolePill.textContent = `${session.memberName} (Chairperson • Meeting Controls)`;
      btnAuth.textContent = 'Log Out'; btnAuth.className = 'btn btn-outline btn-sm';
      btnAuth.onclick = handleLogout; btnPin.style.display = 'none';
      if (globalBanner) globalBanner.style.display = 'flex';
    } else if (session && session.authenticated) {
      rolePill.className = 'role-pill view-only';
      rolePill.textContent = `👁️ ${session.memberName} — View Only - Secretary can edit`;
      btnAuth.textContent = '🚪 Log Out / Switch';
      btnAuth.className = 'btn btn-primary btn-sm';
      btnAuth.onclick = handleLogout;
      btnPin.style.display = 'none';
      if (globalBanner) globalBanner.style.display = 'flex';
    } else {
      rolePill.className = 'role-pill view-only';
      rolePill.textContent = '🔒 View Only - Secretary can edit';
      btnAuth.textContent = '🔐 Log In';
      btnAuth.className = 'btn btn-primary btn-sm';
      btnAuth.onclick = openLoginModal;
      btnPin.style.display = 'none';
      if (globalBanner) globalBanner.style.display = 'flex';
    }
  }

  function renderMeeting(state, session) {
    const active = Boolean(state.meeting?.active);
    const date = state.meeting?.date || '';
    document.getElementById('meetingStatusTitle').textContent = active ? `Meeting Open: ${date}` : 'Meeting Closed';
    document.getElementById('meetingStatusText').textContent = active
      ? 'Secretary editing is unlocked. Outstanding amounts update as payments are saved.'
      : 'Chairperson must start the meeting to unlock Secretary editing.';
    const banner = document.getElementById('globalViewOnlyBanner');
    if (banner) {
      const message = banner.querySelector('div');
      if (message) message.innerHTML = active
        ? '🔒 <strong>View Only</strong> — Only the Secretary can edit while the meeting is open.'
        : '🔒 <strong>MEETING LOCKED</strong> — Editing is disabled. The Chairperson must start a meeting before the Secretary can add, edit, or delete records.';
    }
    const panel = document.getElementById('meetingObligationsPanel');
    panel.style.display = active ? 'block' : 'none';
    if (active) {
      const obligations = state.meeting_obligations || [];
      document.getElementById('meetingObligationsBody').innerHTML = obligations.map(o => `<tr>
        <td>${escapeHtml(o.member_name)}</td><td>${formatM(o.sf_due)}</td>
        <td>${formatM(o.fines_due)}</td><td>${formatM(o.loans_due)}</td>
        <td class="money">${formatM(o.total_due)}</td></tr>`).join('') || '<tr><td colspan="5">No active members</td></tr>';
    }
  }
  function openChairModal() {
    const isChair = BookApi.getSession()?.role === 'chairperson';
    document.getElementById('chairLoginSection').style.display = isChair ? 'none' : 'block';
    document.getElementById('chairActionSection').style.display = isChair ? 'flex' : 'none';
    document.getElementById('chairPin').value = '';
    document.getElementById('chairMeetingDate').value = BookApi.getState()?.meeting?.date || todayStr();
    setBannerError('chairError', '');
    updateChairButtons();
    openModal('modalChair');
  }
  function updateChairButtons() {
    const active = Boolean(BookApi.getState()?.meeting?.active);
    document.getElementById('chairStartBtn').disabled = active;
    document.getElementById('chairEndBtn').disabled = !active;
  }
  async function handleChairLogin(e) {
    e.preventDefault();
    try {
      await BookApi.loginChairperson(document.getElementById('chairPin').value);
      document.getElementById('chairLoginSection').style.display = 'none';
      document.getElementById('chairActionSection').style.display = 'flex';
      updateChairButtons();
      showToast('Chairperson controls unlocked.', 'success');
    } catch (err) { setBannerError('chairError', err.message); }
  }
  async function handleStartMeeting() {
    try {
      await BookApi.startMeeting(document.getElementById('chairMeetingDate').value);
      closeModal('modalChair'); renderAll(BookApi.getState(), BookApi.getSession());
      showToast('Meeting started. Secretary editing is now unlocked.', 'success');
    } catch (err) { setBannerError('chairError', err.message); }
  }
  async function handleEndMeeting() {
    if (!confirm('End this meeting and lock Secretary editing?')) return;
    try {
      await BookApi.endMeeting();
      closeModal('modalChair'); renderAll(BookApi.getState(), BookApi.getSession());
      showToast('Meeting ended. Editing locked.', 'success');
    } catch (err) { setBannerError('chairError', err.message); }
  }
  async function handleChairPinChange() {
    try {
      await BookApi.changeChairpersonPin(document.getElementById('chairOldPin').value,
        document.getElementById('chairNewPin').value);
      document.getElementById('chairOldPin').value = '';
      document.getElementById('chairNewPin').value = '';
      setBannerError('chairError', '');
      showToast('Chairperson PIN changed.', 'success');
    } catch (err) { setBannerError('chairError', err.message); }
  }
  function showMeetingLocked() {
    showToast('MEETING LOCKED: The Chairperson must start a meeting before editing is allowed.', 'error');
  }
  function renderActionButton(containerId, label, onClickExpr) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (BookApi.isSecretary()) {
      el.innerHTML = `<button class="btn btn-primary" onclick="${onClickExpr}">${escapeHtml(label)}</button>`;
    } else {
      if (!BookApi.getState()?.meeting?.active) {
        el.innerHTML = `<button type="button" class="btn btn-outline" onclick="app.showMeetingLocked()" title="Meeting locked - Chairperson must start meeting">🔒 Meeting Locked</button>`;
      } else {
        el.innerHTML = `<button class="btn btn-view-only-locked" disabled title="View Only - Secretary can edit">🔒 View Only - Secretary can edit</button>`;
      }
    }
  }

  function renderCurrentTab() {
    const state = BookApi.getState();
    if (!state) return;
    switch (activeTab) {
      case 1: renderTab1Register(state); break;
      case 2: renderTab2SfLedger(state); break;
      case 3: renderTab3Savings(state); break;
      case 4: renderTab4SfPayouts(state); break;
      case 5: renderTab5Fines(state); break;
      case 6: renderTab6Loans(state); break;
      case 7: renderTab7SfCashbook(state); break;
      case 8: renderTab8MfCashbook(state); break;
      case 9: renderTab9GroupAccountCashbook(state); break;
      case 10: renderTab10Log(state); break;
    }
  }

  // ==================== TAB 1: REGISTER ====================

  function renderTab1Register(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab1ActionArea', '+ Add Member', 'app.openAddMemberModal()');

    const members = state.members || [];
    const activeCount = members.filter((m) => m.status === 'Active').length;
    const inactiveCount = members.length - activeCount;
    const secMember = members.find((m) => m.is_secretary);

    document.getElementById('tab1Stats').innerHTML = `
      <div class="stat-card blue"><div class="stat-label">Total Members</div><div class="stat-value">${members.length}</div></div>
      <div class="stat-card green"><div class="stat-label">Active Members</div><div class="stat-value">${activeCount}</div></div>
      <div class="stat-card amber"><div class="stat-label">Inactive Members</div><div class="stat-value">${inactiveCount}</div></div>
      <div class="stat-card purple"><div class="stat-label">Designated Secretary</div><div class="stat-value" style="font-size:16px;">${secMember ? escapeHtml(secMember.name) : 'None'}</div></div>
    `;

    const tbody = document.getElementById('tab1Tbody');
    if (members.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No members in Register yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = members.map((m, idx) => `
      <tr>
        <td><strong>${idx + 1}</strong></td>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td style="white-space:nowrap;">${escapeHtml(m.phone)}</td>
        <td style="white-space:nowrap;">${escapeHtml(m.join_date)}</td>
        <td><span class="badge ${m.status === 'Active' ? 'badge-active' : 'badge-inactive'}">${escapeHtml(m.status)}</span></td>
        <td>${m.is_secretary ? '<span class="badge badge-secretary">✍️ Secretary</span>' : '<span style="color:var(--text-subtle);">Member</span>'}</td>
        <td>
          ${isSec ? `
            <div class="action-cell">
              <button class="btn btn-outline btn-sm" onclick="app.openEditMemberModal('${escapeHtml(m.id)}')">✏️ Edit</button>
              ${!m.is_secretary ? `<button class="btn btn-danger btn-sm" onclick="app.deleteMember('${escapeHtml(m.id)}')">🗑️</button>` : ''}
            </div>
          ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
        </td>
      </tr>
    `).join('');
  }

  // ==================== TAB 2: SOCIAL FUND (SF) LEDGER ====================

  function clearSfFilter() {
    document.getElementById('sfShowMode').value = 'all';
    renderCurrentTab();
  }

  function renderTab2SfLedger(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab2ActionArea', '+ Record SF Contribution', 'app.openAddSfModal()');

    const entries = state.sf_ledger || [];
    const dateInput = document.getElementById('sfDateFilter');
    if (dateInput && !dateInput.value) {
      dateInput.value = entries[0]?.date || todayStr();
    }
    const selectedDate = dateInput ? dateInput.value : todayStr();
    const showMode = document.getElementById('sfShowMode')?.value || 'all';

    const memberRunningMap = new Map();
    const runningTotals = new Map();
    [...entries].sort((a, b) => a.date.localeCompare(b.date)).forEach((e) => {
      const next = (runningTotals.get(e.member_id) || 0) + (Number(e.amount) || 0);
      runningTotals.set(e.member_id, next);
      memberRunningMap.set(e.id, next);
    });
    let totalAll = 0;
    let totalCash = 0;
    let totalAccount = 0;
    entries.forEach((e) => {
      const amt = Number(e.amount) || 0;
      totalAll += amt;
      if (e.method === 'Cash') totalCash += amt;
      else totalAccount += amt;
    });

    const selectedDayEntries = entries.filter((e) => e.date === selectedDate);
    const selectedDayTotal = selectedDayEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const selectedDayCash = selectedDayEntries.filter((e) => e.method === 'Cash').reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const selectedDayAcct = selectedDayEntries.filter((e) => e.method === 'Account').reduce((s, e) => s + (Number(e.amount) || 0), 0);

    document.getElementById('tab2Stats').innerHTML = `
      <div class="stat-card blue">
        <div class="stat-label">Total SF Collected (${escapeHtml(selectedDate)})</div>
        <div class="stat-value">${formatM(selectedDayTotal)}</div>
        <div class="stat-subtext">Cash: ${formatM(selectedDayCash)} • Account: ${formatM(selectedDayAcct)}</div>
      </div>
      <div class="stat-card green"><div class="stat-label">All SF Collected</div><div class="stat-value">${formatM(totalAll)}</div></div>
      <div class="stat-card amber"><div class="stat-label">SF Cash Total</div><div class="stat-value">${formatM(totalCash)}</div></div>
      <div class="stat-card purple"><div class="stat-label">SF Account Total</div><div class="stat-value">${formatM(totalAccount)}</div></div>
    `;

    const visible = showMode === 'selected' ? selectedDayEntries : entries;
    const tbody = document.getElementById('tab2Tbody');
    if (visible.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No SF contributions found for this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = visible.map((e) => `
      <tr>
        <td>${escapeHtml(e.date)}</td>
        <td><strong>${escapeHtml(e.member_name)}</strong></td>
        <td class="money money-in">${formatM(e.amount)}</td>
        <td><span class="badge ${e.method === 'Cash' ? 'badge-cash' : 'badge-account'}">${e.method === 'Cash' ? '💵 Cash' : '🏦 Account'}</span></td>
                <td class="money">${formatM(memberRunningMap.get(e.id) || 0)}</td>
        <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(e.notes || '—')}</td>
        <td>
          ${isSec ? `
            <div class="action-cell">
              <button class="btn btn-outline btn-sm" onclick="app.openEditSfModal('${escapeHtml(e.id)}')">✏️ Edit</button>
              <button class="btn btn-danger btn-sm" onclick="app.deleteSfEntry('${escapeHtml(e.id)}')">🗑️</button>
            </div>
          ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
        </td>
      </tr>
    `).join('');
  }

  // ==================== TAB 3: SAVINGS ====================

  function clearSavFilter() {
    document.getElementById('savShowMode').value = 'all';
    renderCurrentTab();
  }

  function renderTab3Savings(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab3ActionArea', '+ Record Savings', 'app.openAddSavingsModal()');

    const entries = state.savings_ledger || [];
    const dateInput = document.getElementById('savDateFilter');
    if (dateInput && !dateInput.value) {
      dateInput.value = entries[0]?.date || todayStr();
    }
    const selectedDate = dateInput ? dateInput.value : todayStr();
    const showMode = document.getElementById('savShowMode')?.value || 'all';

    const memberTotalMap = new Map();
        const memberRunningMap = new Map();
    const runningTotals = new Map();
    [...entries].sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
      const next = (runningTotals.get(s.member_id) || 0) + (Number(s.amount) || 0);
      runningTotals.set(s.member_id, next);
      memberRunningMap.set(s.id, next);
    });
    let totalAll = 0;
    let totalCash = 0;
    let totalAccount = 0;

    entries.forEach((s) => {
      const amt = Number(s.amount) || 0;
      totalAll += amt;
      if (s.method === 'Cash') totalCash += amt;
      else totalAccount += amt;
      const cur = memberTotalMap.get(s.member_id) || { total: 0, cash: 0, account: 0 };
      cur.total += amt;
      if (s.method === 'Cash') cur.cash += amt;
      else cur.account += amt;
      memberTotalMap.set(s.member_id, cur);
    });

    const selectedDayEntries = entries.filter((s) => s.date === selectedDate);
    const selectedDayTotal = selectedDayEntries.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    document.getElementById('tab3Stats').innerHTML = `
      <div class="stat-card blue"><div class="stat-label">Total Savings (${escapeHtml(selectedDate)})</div><div class="stat-value">${formatM(selectedDayTotal)}</div></div>
      <div class="stat-card green"><div class="stat-label">Total Group Savings</div><div class="stat-value">${formatM(totalAll)}</div></div>
      <div class="stat-card amber"><div class="stat-label">Cash Savings</div><div class="stat-value">${formatM(totalCash)}</div></div>
      <div class="stat-card purple"><div class="stat-label">Account Savings</div><div class="stat-value">${formatM(totalAccount)}</div></div>
    `;

    // Member totals grid
    const members = state.members || [];
    document.getElementById('tab3MemberTotals').innerHTML = members.map((m) => {
      const mt = memberTotalMap.get(m.id) || { total: 0, cash: 0, account: 0 };
      return `
        <div class="member-summary-card">
          <div class="m-name">${escapeHtml(m.name)}</div>
          <div class="m-total">${formatM(mt.total)}</div>
          <div class="m-split">Cash: ${formatM(mt.cash)} • Acct: ${formatM(mt.account)}</div>
        </div>
      `;
    }).join('');

    const visible = showMode === 'selected' ? selectedDayEntries : entries;
    const tbody = document.getElementById('tab3Tbody');
    if (visible.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No savings entries found for this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = visible.map((s) => {
      const mt = memberTotalMap.get(s.member_id) || { total: 0 };
      return `
        <tr>
          <td>${escapeHtml(s.date)}</td>
          <td><strong>${escapeHtml(s.member_name)}</strong></td>
          <td class="money money-in">${formatM(s.amount)}</td>
          <td><span class="badge ${s.method === 'Cash' ? 'badge-cash' : 'badge-account'}">${s.method === 'Cash' ? '💵 Cash' : '🏦 Account'}</span></td>
          <td class="money">${formatM(memberRunningMap.get(s.id) || 0)}</td>
          <td class="money" style="color:var(--primary);">${formatM(mt.total)}</td>
          <td>
            ${isSec ? `
              <div class="action-cell">
                <button class="btn btn-outline btn-sm" onclick="app.openEditSavingsModal('${escapeHtml(s.id)}')">✏️ Edit</button>
                <button class="btn btn-danger btn-sm" onclick="app.deleteSavingsEntry('${escapeHtml(s.id)}')">🗑️</button>
              </div>
            ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
          </td>
        </tr>
      `;
    }).join('');
  }

  // ==================== TAB 4: SOCIAL FUND PAYOUT BOOK ====================

  function renderTab4SfPayouts(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab4ActionArea', '+ Record SF Payout', 'app.openAddSfPayoutModal()');

    const payouts = state.sf_payout_ledger || [];
    const totalPaidOut = payouts.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalCash = payouts.filter((p) => p.method === 'Cash').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalAcct = payouts.filter((p) => p.method === 'Account').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const giftCount = payouts.filter((p) => p.payout_type === 'Gift').length;
    const grantCount = payouts.filter((p) => p.payout_type === 'Grant').length;

    document.getElementById('tab4Stats').innerHTML = `
      <div class="stat-card red"><div class="stat-label">Total SF Paid Out</div><div class="stat-value">${formatM(totalPaidOut)}</div></div>
      <div class="stat-card green"><div class="stat-label">Paid in Cash</div><div class="stat-value">${formatM(totalCash)}</div></div>
      <div class="stat-card purple"><div class="stat-label">Paid via Account</div><div class="stat-value">${formatM(totalAcct)}</div></div>
      <div class="stat-card amber"><div class="stat-label">Gifts / Grants</div><div class="stat-value">${giftCount} Gifts / ${grantCount} Grants</div></div>
    `;

    const tbody = document.getElementById('tab4Tbody');
    if (payouts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No Social Fund payouts recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = payouts.map((p) => `
      <tr>
        <td>${escapeHtml(p.date)}</td>
        <td><strong>${escapeHtml(p.member_name)}</strong></td>
        <td>${escapeHtml(p.reason)}</td>
        <td><span class="badge ${p.payout_type === 'Gift' ? 'badge-gift' : 'badge-grant'}">${p.payout_type === 'Gift' ? '🎁 Gift' : '🤝 Grant'}</span></td>
        <td class="money money-out">${formatM(p.amount)}</td>
        <td><span class="badge ${p.method === 'Cash' ? 'badge-cash' : 'badge-account'}">${p.method === 'Cash' ? '💵 Cash' : '🏦 Account'}</span></td>
        <td>
          ${isSec ? `
            <div class="action-cell">
              <button class="btn btn-outline btn-sm" onclick="app.openEditSfPayoutModal('${escapeHtml(p.id)}')">✏️ Edit</button>
              <button class="btn btn-danger btn-sm" onclick="app.deleteSfPayout('${escapeHtml(p.id)}')">🗑️</button>
            </div>
          ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
        </td>
      </tr>
    `).join('');
  }

  // ==================== TAB 5: FINES DUE LEDGER ====================

  function renderTab5Fines(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab5ActionArea', '+ Record Fine', 'app.openAddFineModal()');

    const fines = state.fines_due_ledger || [];
    const totalDue = fines.reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const totalPaid = fines.filter((f) => f.status === 'Paid').reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const totalUnpaid = fines.filter((f) => f.status !== 'Paid').reduce((s, f) => s + (Number(f.amount) || 0), 0);

    document.getElementById('tab5Stats').innerHTML = `
      <div class="stat-card blue"><div class="stat-label">Total Fines Due</div><div class="stat-value">${formatM(totalDue)}</div></div>
      <div class="stat-card green"><div class="stat-label">Total Fines Paid</div><div class="stat-value">${formatM(totalPaid)}</div></div>
      <div class="stat-card red"><div class="stat-label">Total Unpaid</div><div class="stat-value">${formatM(totalUnpaid)}</div></div>
    `;

    const statusFilter = document.getElementById('finesStatusFilter')?.value || 'all';
    const visible = statusFilter === 'all' ? fines : fines.filter((f) => f.status === statusFilter);

    const tbody = document.getElementById('tab5Tbody');
    if (visible.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No fines matching filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = visible.map((f) => `
      <tr>
        <td>${escapeHtml(f.date)}</td>
        <td><strong>${escapeHtml(f.member_name)}</strong></td>
        <td>${escapeHtml(f.fine_type)}</td>
        <td class="money">${formatM(f.amount)}</td>
        <td><span class="badge ${f.status === 'Paid' ? 'badge-paid' : 'badge-unpaid'}">${f.status === 'Paid' ? '✅ Paid' : '⏳ Not Paid'}</span></td>
        <td>${f.status === 'Paid' && f.method ? `<span class="badge ${f.method === 'Cash' ? 'badge-cash' : 'badge-account'}">${f.method === 'Cash' ? '💵 Cash' : '🏦 Account'}</span>` : '—'}</td>
        <td>${f.paid_date ? escapeHtml(f.paid_date) : '—'}</td>
        <td>
          ${isSec ? `
            <div class="action-cell">
              <button class="btn btn-outline btn-sm" onclick="app.openEditFineModal('${escapeHtml(f.id)}')">${f.status === 'Paid' ? '✏️ Edit' : '✅ Pay / Edit'}</button>
              <button class="btn btn-danger btn-sm" onclick="app.deleteFine('${escapeHtml(f.id)}')">🗑️</button>
            </div>
          ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
        </td>
      </tr>
    `).join('');
  }

  // ==================== TAB 6: LOANS DISBURSEMENT LEDGER ====================

  function renderTab6Loans(state) {
    const isSec = BookApi.isSecretary();
    renderActionButton('tab6ActionArea', '+ Disburse New Loan', 'app.openAddLoanModal()');

    const loans = state.loans || [];
    const totalDisbursed = loans.reduce((s, l) => s + (Number(l.outstanding_amount) || 0), 0);
    const totalRepayable = loans.reduce((s, l) => s + (Number(l.total_outstanding) || 0), 0);
    const totalPaid = loans.reduce((s, l) => s + (Number(l.amount_paid) || 0), 0);
    const totalBalance = loans.reduce((s, l) => s + (Number(l.balance) || 0), 0);

    document.getElementById('tab6Stats').innerHTML = `
      <div class="stat-card blue"><div class="stat-label">Total Principal Disbursed</div><div class="stat-value">${formatM(totalDisbursed)}</div></div>
      <div class="stat-card amber"><div class="stat-label">Total Outstanding (+ Interest)</div><div class="stat-value">${formatM(totalRepayable)}</div></div>
      <div class="stat-card green"><div class="stat-label">Total Amount Paid</div><div class="stat-value">${formatM(totalPaid)}</div></div>
      <div class="stat-card red"><div class="stat-label">Total Balance Owed</div><div class="stat-value">${formatM(totalBalance)}</div></div>
    `;

    const tbody = document.getElementById('tab6Tbody');
    if (loans.length === 0) {
      tbody.innerHTML = `<tr><td colspan="12" class="empty-state">No loans recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = loans.map((l) => `
      <tr>
        <td><strong>${escapeHtml(l.member_name)}</strong></td>
        <td>${escapeHtml(l.reason)}</td>
        <td>${escapeHtml(l.date_disbursed)}</td>
        <td>${escapeHtml(l.due_date)}</td>
        <td class="money">${formatM(l.outstanding_amount)}</td>
        <td class="money">${formatM(l.interest_owed)}</td>
        <td class="money" style="color:var(--primary);">${formatM(l.total_outstanding)}</td>
        <td class="money money-in">${formatM(l.amount_paid)}</td>
        <td class="money ${Number(l.balance) > 0 ? 'money-out' : 'money-in'}">${formatM(l.balance)}</td>
        <td>${escapeHtml(l.transaction_date)}</td>
        <td><span class="badge ${l.method === 'Cash' ? 'badge-cash' : 'badge-account'}">${l.method === 'Cash' ? '💵 Cash' : '🏦 Account'}</span></td>
        <td>
          ${isSec ? `
            <div class="action-cell">
              ${Number(l.balance) > 0 ? `<button class="btn btn-secondary btn-sm" onclick="app.openRepayLoanModal('${escapeHtml(l.id)}')">💳 Repay</button>` : `<span class="badge badge-paid">Cleared</span>`}
              <button class="btn btn-outline btn-sm" onclick="app.openEditLoanModal('${escapeHtml(l.id)}')">✏️</button>
              <button class="btn btn-danger btn-sm" onclick="app.deleteLoan('${escapeHtml(l.id)}')">🗑️</button>
            </div>
          ` : `<span style="font-size:12px; color:var(--text-subtle);">View Only - Secretary can edit</span>`}
        </td>
      </tr>
    `).join('');
  }

  // ==================== TAB 7: SOCIAL FUND CASHBOOK (AUTO-FILLED) ====================

  function renderTab7SfCashbook(state) {
    renderActionButton('tab7ActionArea', '+ Add Manual Entry', 'app.openManualModal(7)');
    const cb = state.cashbooks || {};
    const rows = cb.sf_cashbook || [];
    const totals = cb.totals || {};

    document.getElementById('tab7Stats').innerHTML = `
      <div class="stat-card green"><div class="stat-label">SF Cash Balance (Box)</div><div class="stat-value ${totals.sf_cash_balance < 0 ? 'money-neg' : ''}">${formatM(totals.sf_cash_balance || 0)}</div><div class="stat-subtext">Cash-In: ${formatM(totals.sf_cash_in || 0)} • Cash-Out: ${formatM(totals.sf_cash_out || 0)}</div></div>
      <div class="stat-card purple"><div class="stat-label">SF Account Balance</div><div class="stat-value">${formatM(totals.sf_account_balance || 0)}</div><div class="stat-subtext">Acct In: ${formatM(totals.sf_account_in || 0)} • Acct Out: ${formatM(totals.sf_account_out || 0)}</div></div>
      <div class="stat-card blue"><div class="stat-label">Combined SF Pool</div><div class="stat-value">${formatM(totals.sf_total_pool || 0)}</div></div>
    `;

    const tbody = document.getElementById('tab7Tbody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No Social Fund entries yet. Add entries in Tab 2 or Tab 4 to auto-fill.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r) => {
      const isAcct = r.method === 'Account';
      const rowCls = isAcct ? 'cashbook-row-account' : 'cashbook-row-cash';
      const acctTag = isAcct
        ? ` <span class="badge badge-account">${r.direction === 'in' ? `Account +${formatM(r.account_in)}` : `Account -${formatM(r.account_out)}`}</span>`
        : '';

      return `
        <tr class="${rowCls}">
          <td>${escapeHtml(r.date)}</td>
          <td>${escapeHtml(r.description)}${acctTag}</td>
          <td><span class="badge ${isAcct ? 'badge-account' : 'badge-cash'}">${isAcct ? '🏦 Account' : '💵 Cash'}</span></td>
          <td class="money ${r.cash_in > 0 ? 'money-in' : ''}">${r.cash_in > 0 ? formatM(r.cash_in) : '—'}</td>
          <td class="money ${r.cash_out > 0 ? 'money-out' : ''}">${r.cash_out > 0 ? formatM(r.cash_out) : '—'}</td>
          <td class="money ${r.balance < 0 ? 'money-neg' : ''}">${formatM(r.balance)}</td>
        <td>${manualActions(7, r)}</td>
        </tr>
      `;
    }).join('');
  }

  // ==================== TAB 8: MAIN FUND CASHBOOK (AUTO-FILLED) ====================

  function renderTab8MfCashbook(state) {
    renderActionButton('tab8ActionArea', '+ Add Manual Entry', 'app.openManualModal(8)');
    const cb = state.cashbooks || {};
    const rows = cb.mf_cashbook || [];
    const totals = cb.totals || {};

    document.getElementById('tab8Stats').innerHTML = `
      <div class="stat-card green"><div class="stat-label">Total Main Fund Cash-In</div><div class="stat-value">${formatM(totals.mf_cash_in || 0)}</div></div>
      <div class="stat-card red"><div class="stat-label">Total Main Fund Cash-Out</div><div class="stat-value">${formatM(totals.mf_cash_out || 0)}</div></div>
      <div class="stat-card blue"><div class="stat-label">Main Fund Cash Balance</div><div class="stat-value ${totals.mf_cash_balance < 0 ? 'money-neg' : ''}">${formatM(totals.mf_cash_balance || 0)}</div></div>
    `;

    const tbody = document.getElementById('tab8Tbody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No Cash transactions in Savings, Fines, or Loans yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r) => `
      <tr>
        <td>${escapeHtml(r.date)}</td>
        <td><strong>${escapeHtml(r.description)}</strong></td>
        <td class="money ${r.cash_in > 0 ? 'money-in' : ''}">${r.cash_in > 0 ? formatM(r.cash_in) : '—'}</td>
        <td class="money ${r.cash_out > 0 ? 'money-out' : ''}">${r.cash_out > 0 ? formatM(r.cash_out) : '—'}</td>
        <td class="money ${r.balance < 0 ? 'money-neg' : ''}">${formatM(r.balance)}</td>
        <td>${manualActions(8, r)}</td>
      </tr>
    `).join('');
  }

  // ==================== TAB 9: GROUP ACCOUNT CASHBOOK (AUTO-FILLED) ====================

  function renderTab9GroupAccountCashbook(state) {
    renderActionButton('tab9ActionArea', '+ Add Manual Entry', 'app.openManualModal(9)');
    const cb = state.cashbooks || {};
    const rows = cb.group_account_cashbook || [];
    const totals = cb.totals || {};

    document.getElementById('tab9Stats').innerHTML = `
      <div class="stat-card green"><div class="stat-label">Total Account In</div><div class="stat-value">${formatM(totals.account_in || 0)}</div></div>
      <div class="stat-card red"><div class="stat-label">Total Account Out</div><div class="stat-value">${formatM(totals.account_out || 0)}</div></div>
      <div class="stat-card purple"><div class="stat-label">Group Account Balance</div><div class="stat-value ${totals.account_balance < 0 ? 'money-neg' : ''}">${formatM(totals.account_balance || 0)}</div></div>
    `;

    const tbody = document.getElementById('tab9Tbody');
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No Account (M-Pesa / Bank) transactions recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r) => `
      <tr>
        <td>${escapeHtml(r.date)}</td>
        <td><strong>${escapeHtml(r.description)}</strong></td>
        <td class="money ${r.cash_in > 0 ? 'money-in' : ''}">${r.cash_in > 0 ? formatM(r.cash_in) : '—'}</td>
        <td class="money ${r.cash_out > 0 ? 'money-out' : ''}">${r.cash_out > 0 ? formatM(r.cash_out) : '—'}</td>
        <td class="money ${r.balance < 0 ? 'money-neg' : ''}">${formatM(r.balance)}</td>
        <td>${manualActions(9, r)}</td>
      </tr>
    `).join('');
  }

  function manualActions(book, row) {
    if (!row.manual) return '<span class="badge badge-inactive" title="Auto-filled - edit in source tab">🔒 Auto-filled - edit in source tab</span>';
    if (!BookApi.isSecretary() || (book === 9 && String(row.id).startsWith('sf_account_'))) {
      return '<span class="badge badge-account">Manual entry</span>';
    }
    const id = escapeHtml(row.id);
    return `<div class="action-cell"><button type="button" class="btn btn-outline btn-sm" onclick="app.openManualModal(${book}, '${id}')">Edit</button><button type="button" class="btn btn-danger btn-sm" onclick="app.deleteManual(${book}, '${id}')">Delete</button></div>`;
  }
  function openManualModal(book, id = '') {
    if (!BookApi.isSecretary() || ![7, 8, 9].includes(Number(book))) return;
    const entry = id ? (BookApi.getState()?.manual_cashbook_entries || []).find(e => e.id === id && e.book === Number(book)) : null;
    if (id && !entry) return;
    document.getElementById('manualTitle').textContent = entry ? 'Edit Manual Entry' : 'Add Manual Entry';
    document.getElementById('manualBook').value = book;
    document.getElementById('manualId').value = entry?.id || '';
    document.getElementById('manualDate').value = entry?.date || todayStr();
    document.getElementById('manualDescription').value = entry?.description || '';
    document.getElementById('manualDirection').value = entry?.direction || 'in';
    document.getElementById('manualAmount').value = entry?.amount || '';
    const method = document.getElementById('manualMethod');
    method.value = book === 9 ? 'Account' : 'Cash';
    method.disabled = true;
    document.getElementById('manualNote').value = entry?.note || '';
    setBannerError('manualError', '');
    openModal('modalManualCashbook');
  }
  async function handleManualSubmit(e) {
    e.preventDefault();
    const book = Number(document.getElementById('manualBook').value);
    const id = document.getElementById('manualId').value;
    const payload = {
      date: document.getElementById('manualDate').value,
      description: document.getElementById('manualDescription').value.trim(),
      direction: document.getElementById('manualDirection').value,
      amount: Number(document.getElementById('manualAmount').value),
      method: document.getElementById('manualMethod').value,
      note: document.getElementById('manualNote').value.trim(),
    };
    try {
      if (id) await BookApi.updateManualEntry(book, id, payload);
      else await BookApi.addManualEntry(book, payload);
      closeModal('modalManualCashbook');
      renderCurrentTab();
      showToast(id ? 'Manual entry updated.' : 'Manual entry saved.', 'success');
    } catch (err) { setBannerError('manualError', err.message); }
  }
  async function deleteManual(book, id) {
    if (!BookApi.isSecretary() || !confirm('Delete this manual entry?')) return;
    try { await BookApi.deleteManualEntry(book, id); renderCurrentTab(); showToast('Manual entry deleted.', 'success'); }
    catch (err) { showToast(err.message, 'error'); }
  }
  // ==================== TAB 10: LOG OF ALL RECORDS ====================

      function openManualLogModal() {
      if (!BookApi.isSecretary()) return showMeetingLocked();
      document.getElementById('manualLogCategory').value='Attendance';
      document.getElementById('manualLogDescription').value='';
      document.getElementById('manualLogDue').value='';
      document.getElementById('manualLogResponsible').innerHTML='<option value="">Unassigned</option>' + (BookApi.getState()?.members || []).map(m => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`).join('');
      const activeMembers = (BookApi.getState()?.members || []).filter(m => m.status === 'Active');
      document.getElementById('manualLogAttendanceList').innerHTML = activeMembers.map(m => `<label style="display:flex;flex-direction:column;gap:5px;font-weight:600">${escapeHtml(m.name)}<select class="form-select" data-attendance-id="${escapeHtml(m.id)}"><option value="">Choose status</option><option>Present</option><option>Absent</option><option>Excused</option></select></label>`).join('');
      toggleManualLogFields(); setBannerError('manualLogError',''); openModal('modalManualLog');
    }
    function toggleManualLogFields() {
      const category = document.getElementById('manualLogCategory').value;
      document.getElementById('manualLogActionFields').style.display=category==='Action Item'?'flex':'none';
      document.getElementById('manualLogAttendanceFields').style.display=category==='Attendance'?'block':'none';
      document.getElementById('manualLogDescription').required=category!=='Attendance';
      document.getElementById('manualLogDescription').parentElement.style.display=category==='Attendance'?'none':'flex';
    }
    async function handleManualLogSubmit(e) {
      e.preventDefault();
      const category=document.getElementById('manualLogCategory').value;
      const payload={category,description:document.getElementById('manualLogDescription').value.trim(),
        responsible_member_id:category==='Action Item'?document.getElementById('manualLogResponsible').value:'',
        due_date:category==='Action Item'?document.getElementById('manualLogDue').value:''};
      if (category === 'Attendance') {
        payload.attendance = {};
        let missing = false;
        document.querySelectorAll('#manualLogAttendanceList [data-attendance-id]').forEach(el => {
          if (!el.value) missing = true;
          else payload.attendance[el.dataset.attendanceId] = el.value;
        });
        if (missing) { setBannerError('manualLogError','Mark every active member before saving.'); return; }
      }
      try {await BookApi.addManualLog(payload);closeModal('modalManualLog');renderCurrentTab();showToast('Log entry saved.','success');}
      catch(err){setBannerError('manualLogError',err.message);}
    }
function clearLogFilters() {
    document.getElementById('logSearchInput').value = '';
    document.getElementById('logDateFilter').value = '';
    document.getElementById('logTabFilter').value = 'all';
    renderCurrentTab();
  }

  function renderTab10Log(state) {
      renderActionButton('tab10ManualAction', '+ Manual Entry', 'app.openManualLogModal()');
    const logs = state.audit_log || [];
    const search = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();
    const dateFilter = document.getElementById('logDateFilter')?.value || '';
    const tabFilter = document.getElementById('logTabFilter')?.value || 'all';

    const filtered = logs.filter((l) => {
      if (dateFilter && l.date !== dateFilter) return false;
      if (tabFilter !== 'all' && l.tab !== tabFilter) return false;
      if (search) {
        const hay = `${l.tab} ${l.action} ${l.what_changed} ${l.old_value} ${l.new_value} ${l.who} ${l.date} ${l.time}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('tab10Tbody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No log entries match your filters.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((l) => `
      <tr>
        <td style="white-space:nowrap;"><strong>${escapeHtml(l.date)}</strong><br><span style="font-size:12px; color:var(--text-muted);">${escapeHtml(l.time)}</span></td>
        <td><span class="badge badge-secretary">${escapeHtml(l.tab)}</span></td>
        <td><strong>${escapeHtml(l.what_changed)}</strong></td>
        <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(l.old_value)}</td>
        <td style="font-size:13px; font-weight:600;">${escapeHtml(l.new_value)}</td>
        <td><strong>${escapeHtml(l.who)}</strong></td>
      </tr>
    `).join('');
  }

  // ==================== MODALS & AUTH ====================

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  }

  function populateMemberDropdown(selectId, selectedId = null) {
    const state = BookApi.getState();
    const sel = document.getElementById(selectId);
    if (!sel || !state) return;
    const members = state.members || [];
    sel.innerHTML = members.map((m) => `
      <option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.status)})</option>
    `).join('');
    if (selectedId) sel.value = selectedId;
  }

  function openLoginModal() {
    const state = BookApi.getState();
    setBannerError('loginErrorBanner', '');
    const sec = (state?.members || []).find((m) => m.is_secretary);
    document.getElementById('loginSecretaryNameDisplay').textContent = sec ? `${sec.name} (${sec.phone})` : 'None assigned';

    const memSel = document.getElementById('loginMemberSelect');
    if (memSel && state) {
      memSel.innerHTML = `<option value="">-- Pick your name --</option>` + (state.members || []).map((m) => `
        <option value="${escapeHtml(m.name)}">${escapeHtml(m.name)} (${escapeHtml(m.phone)})</option>
      `).join('');
    }
    document.getElementById('loginSecretaryPin').value = '';
    document.getElementById('loginMemberIdentifier').value = '';
    switchLoginMode('secretary');
    openModal('modalLogin');
  }

  function switchLoginMode(mode) {
    const secForm = document.getElementById('formLoginSecretary');
    const memForm = document.getElementById('formLoginMember');
    const secBtn = document.getElementById('loginTabSecretaryBtn');
    const memBtn = document.getElementById('loginTabMemberBtn');
    setBannerError('loginErrorBanner', '');

    if (mode === 'secretary') {
      secForm.style.display = 'flex';
      memForm.style.display = 'none';
      secBtn.classList.add('selected-cash');
      memBtn.classList.remove('selected-cash');
    } else {
      secForm.style.display = 'none';
      memForm.style.display = 'flex';
      memBtn.classList.add('selected-cash');
      secBtn.classList.remove('selected-cash');
    }
  }

  async function handleSecretaryLogin(e) {
    e.preventDefault();
    setBannerError('loginErrorBanner', '');
    const pin = document.getElementById('loginSecretaryPin').value;
    try {
      const sess = await BookApi.loginSecretary(pin);
      closeModal('modalLogin');
      showToast(`Logged in as Secretary: ${sess.memberName}`, 'success');
    } catch (err) {
      setBannerError('loginErrorBanner', err.message);
    }
  }

  async function handleMemberLogin(e) {
    e.preventDefault();
    setBannerError('loginErrorBanner', '');
    const identifier = document.getElementById('loginMemberIdentifier').value;
    try {
      const sess = await BookApi.loginMember(identifier);
      closeModal('modalLogin');
      showToast(`Joined as ${sess.memberName} (View Only)`, 'info');
    } catch (err) {
      setBannerError('loginErrorBanner', err.message);
    }
  }

  async function handleLogout() {
    await BookApi.logout();
    showToast('Logged out — now in View Only mode.', 'info');
  }

  async function handleChangePinSubmit(e) {
    e.preventDefault();
    setBannerError('changePinError', '');
    try {
      await BookApi.changePin(
        document.getElementById('currentPinInput').value,
        document.getElementById('newPinInput').value
      );
      closeModal('modalChangePin');
      document.getElementById('currentPinInput').value = '';
      document.getElementById('newPinInput').value = '';
      showToast('Secretary PIN updated.', 'success');
    } catch (err) {
      setBannerError('changePinError', err.message);
    }
  }

  // ==================== TAB 1 HANDLERS ====================

  function openAddMemberModal() {
    setBannerError('memberErrorBanner', '');
    document.getElementById('modalMemberTitle').textContent = '📋 Add New Member';
    document.getElementById('memberEditId').value = '';
    document.getElementById('memberNameInput').value = '';
    document.getElementById('memberPhoneInput').value = '';
    document.getElementById('memberJoinDateInput').value = todayStr();
    document.getElementById('memberStatusSelect').value = 'Active';
    document.getElementById('memberIsSecretaryInput').checked = false;
    openModal('modalMember');
  }

  function openEditMemberModal(id) {
    const member = (BookApi.getState()?.members || []).find((m) => m.id === id);
    if (!member) return;
    setBannerError('memberErrorBanner', '');
    document.getElementById('modalMemberTitle').textContent = '✏️ Edit Member';
    document.getElementById('memberEditId').value = member.id;
    document.getElementById('memberNameInput').value = member.name;
    document.getElementById('memberPhoneInput').value = member.phone;
    document.getElementById('memberJoinDateInput').value = member.join_date;
    document.getElementById('memberStatusSelect').value = member.status;
    document.getElementById('memberIsSecretaryInput').checked = Boolean(member.is_secretary);
    openModal('modalMember');
  }

  async function handleMemberSubmit(e) {
    e.preventDefault();
    setBannerError('memberErrorBanner', '');
    const id = document.getElementById('memberEditId').value;
    const payload = {
      name: document.getElementById('memberNameInput').value.trim(),
      phone: document.getElementById('memberPhoneInput').value.trim(),
      join_date: document.getElementById('memberJoinDateInput').value,
      status: document.getElementById('memberStatusSelect').value,
      is_secretary: document.getElementById('memberIsSecretaryInput').checked,
    };
    try {
      if (id) {
        await BookApi.updateMember(id, payload);
        showToast('Member updated in Register.', 'success');
      } else {
        await BookApi.addMember(payload);
        showToast('Member added to Register.', 'success');
      }
      closeModal('modalMember');
    } catch (err) {
      setBannerError('memberErrorBanner', err.message);
    }
  }

  async function deleteMember(id) {
    if (!confirm('Remove this member from the Register?')) return;
    try {
      await BookApi.deleteMember(id);
      showToast('Member removed from Register.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== TAB 2 HANDLERS (SF LEDGER) ====================

  function openAddSfModal() {
    setBannerError('sfErrorBanner', '');
    document.getElementById('modalSfTitle').textContent = '🛡️ Record SF Contribution';
    document.getElementById('sfEditId').value = '';
    populateMemberDropdown('sfMemberSelect');
    document.getElementById('sfDateInput').value = todayStr();
    document.getElementById('sfAmountInput').value = '';
    document.getElementById('sfNotesInput').value = '';
    resetChoice('sfMethod', 'Required — choose Cash or Account.');
    openModal('modalSfEntry');
  }

  function openEditSfModal(id) {
    const entry = (BookApi.getState()?.sf_ledger || []).find((e) => e.id === id);
    if (!entry) return;
    setBannerError('sfErrorBanner', '');
    document.getElementById('modalSfTitle').textContent = '✏️ Edit SF Contribution';
    document.getElementById('sfEditId').value = entry.id;
    populateMemberDropdown('sfMemberSelect', entry.member_id);
    document.getElementById('sfDateInput').value = entry.date;
    document.getElementById('sfAmountInput').value = entry.amount;
    document.getElementById('sfNotesInput').value = entry.notes || '';
    setChoice('sfMethod', entry.method);
    openModal('modalSfEntry');
  }

  async function handleSfSubmit(e) {
    e.preventDefault();
    setBannerError('sfErrorBanner', '');
    const method = document.getElementById('sfMethodValue').value;
    if (method !== 'Cash' && method !== 'Account') {
      document.getElementById('sfMethodHint').classList.add('error');
      setBannerError('sfErrorBanner', 'Please choose Cash OR Account before saving.');
      return;
    }
    const id = document.getElementById('sfEditId').value;
    const payload = {
      member_id: document.getElementById('sfMemberSelect').value,
      date: document.getElementById('sfDateInput').value,
      amount: Number(document.getElementById('sfAmountInput').value),
      method,
      notes: document.getElementById('sfNotesInput').value.trim(),
    };
    try {
      if (id) {
        await BookApi.updateSfEntry(id, payload);
        showToast('SF entry updated.', 'success');
      } else {
        await BookApi.addSfEntry(payload);
        showToast('SF contribution recorded.', 'success');
      }
      closeModal('modalSfEntry');
    } catch (err) {
      setBannerError('sfErrorBanner', err.message);
    }
  }

  async function deleteSfEntry(id) {
    if (!confirm('Delete this SF Ledger entry?')) return;
    try {
      await BookApi.deleteSfEntry(id);
      showToast('SF entry deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== TAB 3 HANDLERS (SAVINGS) ====================

  function openAddSavingsModal() {
    setBannerError('savErrorBanner', '');
    document.getElementById('modalSavingsTitle').textContent = '💰 Record Savings';
    document.getElementById('savEditId').value = '';
    populateMemberDropdown('savMemberSelect');
    document.getElementById('savDateInput').value = todayStr();
    document.getElementById('savAmountInput').value = '';
    resetChoice('savMethod', 'Required — choose Cash or Account.');
    openModal('modalSavingsEntry');
  }

  function openEditSavingsModal(id) {
    const entry = (BookApi.getState()?.savings_ledger || []).find((e) => e.id === id);
    if (!entry) return;
    setBannerError('savErrorBanner', '');
    document.getElementById('modalSavingsTitle').textContent = '✏️ Edit Savings';
    document.getElementById('savEditId').value = entry.id;
    populateMemberDropdown('savMemberSelect', entry.member_id);
    document.getElementById('savDateInput').value = entry.date;
    document.getElementById('savAmountInput').value = entry.amount;
    setChoice('savMethod', entry.method);
    openModal('modalSavingsEntry');
  }

  async function handleSavingsSubmit(e) {
    e.preventDefault();
    setBannerError('savErrorBanner', '');
    const method = document.getElementById('savMethodValue').value;
    if (method !== 'Cash' && method !== 'Account') {
      document.getElementById('savMethodHint').classList.add('error');
      setBannerError('savErrorBanner', 'Please choose Cash OR Account before saving.');
      return;
    }
    const id = document.getElementById('savEditId').value;
    const payload = {
      member_id: document.getElementById('savMemberSelect').value,
      date: document.getElementById('savDateInput').value,
      amount: Number(document.getElementById('savAmountInput').value),
      method,
    };
    try {
      if (id) {
        await BookApi.updateSavings(id, payload);
        showToast('Savings entry updated.', 'success');
      } else {
        await BookApi.addSavings(payload);
        showToast('Savings recorded.', 'success');
      }
      closeModal('modalSavingsEntry');
    } catch (err) {
      setBannerError('savErrorBanner', err.message);
    }
  }

  async function deleteSavingsEntry(id) {
    if (!confirm('Delete this Savings entry?')) return;
    try {
      await BookApi.deleteSavings(id);
      showToast('Savings entry deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== TAB 4 HANDLERS (SF PAYOUT BOOK) ====================

  function openAddSfPayoutModal() {
    setBannerError('sfpErrorBanner', '');
    document.getElementById('modalSfPayoutTitle').textContent = '🎁 Record Social Fund Payout';
    document.getElementById('sfpEditId').value = '';
    populateMemberDropdown('sfpMemberSelect');
    document.getElementById('sfpDateInput').value = todayStr();
    document.getElementById('sfpAmountInput').value = '';
    document.getElementById('sfpReasonInput').value = '';
    resetChoice('sfpType', 'Required — choose Gift or Grant.');
    resetChoice('sfpMethod', 'Required — choose Cash or Account.');
    openModal('modalSfPayout');
  }

  function openEditSfPayoutModal(id) {
    const entry = (BookApi.getState()?.sf_payout_ledger || []).find((e) => e.id === id);
    if (!entry) return;
    setBannerError('sfpErrorBanner', '');
    document.getElementById('modalSfPayoutTitle').textContent = '✏️ Edit Social Fund Payout';
    document.getElementById('sfpEditId').value = entry.id;
    populateMemberDropdown('sfpMemberSelect', entry.member_id);
    document.getElementById('sfpDateInput').value = entry.date;
    document.getElementById('sfpAmountInput').value = entry.amount;
    document.getElementById('sfpReasonInput').value = entry.reason || '';
    setChoice('sfpType', entry.payout_type);
    setChoice('sfpMethod', entry.method);
    openModal('modalSfPayout');
  }

  async function handleSfPayoutSubmit(e) {
    e.preventDefault();
    setBannerError('sfpErrorBanner', '');
    const payout_type = document.getElementById('sfpTypeValue').value;
    const method = document.getElementById('sfpMethodValue').value;
    if (payout_type !== 'Gift' && payout_type !== 'Grant') {
      document.getElementById('sfpTypeHint').classList.add('error');
      setBannerError('sfpErrorBanner', 'Please choose Gift OR Grant.');
      return;
    }
    if (method !== 'Cash' && method !== 'Account') {
      document.getElementById('sfpMethodHint').classList.add('error');
      setBannerError('sfpErrorBanner', 'Please choose Cash OR Account.');
      return;
    }
    const id = document.getElementById('sfpEditId').value;
    const payload = {
      member_id: document.getElementById('sfpMemberSelect').value,
      date: document.getElementById('sfpDateInput').value,
      reason: document.getElementById('sfpReasonInput').value.trim(),
      amount: Number(document.getElementById('sfpAmountInput').value),
      payout_type,
      method,
    };
    try {
      if (id) {
        await BookApi.updateSfPayout(id, payload);
        showToast('SF payout updated.', 'success');
      } else {
        await BookApi.addSfPayout(payload);
        showToast('SF payout recorded.', 'success');
      }
      closeModal('modalSfPayout');
      renderCurrentTab();
    } catch (err) {
      setBannerError('sfpErrorBanner', err.message);
    }
  }

  async function deleteSfPayout(id) {
    if (!confirm('Delete this SF Payout entry?')) return;
    try {
      await BookApi.deleteSfPayout(id);
      showToast('SF payout deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== TAB 5 HANDLERS (FINES DUE LEDGER) ====================

  function openAddFineModal() {
    setBannerError('fineErrorBanner', '');
    document.getElementById('modalFineTitle').textContent = '⚠️ Record Fine';
    document.getElementById('fineEditId').value = '';
    populateMemberDropdown('fineMemberSelect');
    document.getElementById('fineDateInput').value = todayStr();
    document.getElementById('fineAmountInput').value = '';
    document.getElementById('fineTypeInput').value = '';
    document.getElementById('finePaidDateInput').value = '';
    resetChoice('fineStatus', 'Required — choose Paid or Not Paid.');
    resetChoice('fineMethod', 'Required when Paid — choose Cash or Account.');
    openModal('modalFine');
  }

  function openEditFineModal(id) {
    const fine = (BookApi.getState()?.fines_due_ledger || []).find((f) => f.id === id);
    if (!fine) return;
    setBannerError('fineErrorBanner', '');
    document.getElementById('modalFineTitle').textContent = '✏️ Update Fine';
    document.getElementById('fineEditId').value = fine.id;
    populateMemberDropdown('fineMemberSelect', fine.member_id);
    document.getElementById('fineDateInput').value = fine.date;
    document.getElementById('fineAmountInput').value = fine.amount;
    document.getElementById('fineTypeInput').value = fine.fine_type;
    document.getElementById('finePaidDateInput').value = fine.paid_date || todayStr();
    setChoice('fineStatus', fine.status);
    if (fine.status === 'Paid' && fine.method) {
      setChoice('fineMethod', fine.method);
    } else {
      resetChoice('fineMethod', 'Required when Paid — choose Cash or Account.');
    }
    openModal('modalFine');
  }

  async function handleFineSubmit(e) {
    e.preventDefault();
    setBannerError('fineErrorBanner', '');
    const status = document.getElementById('fineStatusValue').value;
    const method = document.getElementById('fineMethodValue').value;
    if (status !== 'Paid' && status !== 'Not Paid') {
      document.getElementById('fineStatusHint').classList.add('error');
      setBannerError('fineErrorBanner', 'Please choose Paid OR Not Paid.');
      return;
    }
    if (status === 'Paid' && method !== 'Cash' && method !== 'Account') {
      document.getElementById('fineMethodHint').classList.add('error');
      setBannerError('fineErrorBanner', 'When Paid, you MUST choose Cash OR Account.');
      return;
    }

    const id = document.getElementById('fineEditId').value;
    const payload = {
      member_id: document.getElementById('fineMemberSelect').value,
      date: document.getElementById('fineDateInput').value,
      fine_type: document.getElementById('fineTypeInput').value.trim(),
      amount: Number(document.getElementById('fineAmountInput').value),
      status,
      method: status === 'Paid' ? method : null,
      paid_date: status === 'Paid' ? document.getElementById('finePaidDateInput').value : null,
    };

    try {
      if (id) {
        await BookApi.updateFine(id, payload);
        showToast('Fine updated.', 'success');
      } else {
        await BookApi.addFine(payload);
        showToast('Fine recorded.', 'success');
      }
      closeModal('modalFine');
    } catch (err) {
      setBannerError('fineErrorBanner', err.message);
    }
  }

  async function deleteFine(id) {
    if (!confirm('Delete this Fine record?')) return;
    try {
      await BookApi.deleteFine(id);
      showToast('Fine deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== TAB 6 HANDLERS (LOANS LEDGER) ====================

  function updateLoanDueLimitAndCalc() {
    const disbDate = document.getElementById('loanDateDisbursedInput').value;
    const dueInput = document.getElementById('loanDueDateInput');
    const dueHint = document.getElementById('loanDueLimitHint');

    if (disbDate) {
      const maxDue = addMonthsYYYYMMDD(disbDate, 3);
      dueInput.min = disbDate;
      dueInput.max = maxDue;
      if (dueInput.value && dueInput.value > maxDue) {
        dueHint.classList.add('error');
        dueHint.textContent = `BLOCKED: Exceeds 3-month max (${maxDue}).`;
      } else if (dueInput.value && dueInput.value < disbDate) {
        dueHint.classList.add('error');
        dueHint.textContent = `BLOCKED: Due date cannot be before ${disbDate}.`;
      } else {
        dueHint.classList.remove('error');
        dueHint.textContent = `Max allowed due date (3 months): ${maxDue}`;
      }
    }

    const outstanding = Number(document.getElementById('loanOutstandingInput').value) || 0;
    const interest = Number(document.getElementById('loanInterestInput').value) || 0;
    const paid = Number(document.getElementById('loanAmountPaidInput').value) || 0;
    const total = outstanding + interest;
    const balance = total - paid;

    document.getElementById('loanCalcTotalOutstanding').textContent = formatM(total);
    document.getElementById('loanCalcBalance').textContent = formatM(balance);
  }

  function fillTenPercentInterest() {
    const outstanding = Number(document.getElementById('loanOutstandingInput').value) || 0;
    document.getElementById('loanInterestInput').value = (Math.round(outstanding * 0.1 * 100) / 100).toFixed(2);
    updateLoanDueLimitAndCalc();
  }

  function openAddLoanModal() {
    setBannerError('loanErrorBanner', '');
    document.getElementById('modalLoanTitle').textContent = '🤝 Disburse New Loan';
    document.getElementById('loanEditId').value = '';
    populateMemberDropdown('loanMemberSelect');
    const today = todayStr();
    document.getElementById('loanReasonInput').value = '';
    document.getElementById('loanDateDisbursedInput').value = today;
    document.getElementById('loanDueDateInput').value = addMonthsYYYYMMDD(today, 3);
    document.getElementById('loanOutstandingInput').value = '';
    document.getElementById('loanInterestInput').value = '0';
    document.getElementById('loanAmountPaidInput').value = '0';
    document.getElementById('loanAmountPaidInput').disabled = false;
    document.getElementById('loanTxDateInput').value = today;
    resetChoice('loanMethod', 'Required — choose Cash or Account.');
    updateLoanDueLimitAndCalc();
    openModal('modalLoan');
  }

  function openEditLoanModal(id) {
    const loan = (BookApi.getState()?.loans || []).find((l) => l.id === id);
    if (!loan) return;
    setBannerError('loanErrorBanner', '');
    document.getElementById('modalLoanTitle').textContent = '✏️ Edit Loan Record';
    document.getElementById('loanEditId').value = loan.id;
    populateMemberDropdown('loanMemberSelect', loan.member_id);
    document.getElementById('loanReasonInput').value = loan.reason;
    document.getElementById('loanDateDisbursedInput').value = loan.date_disbursed;
    document.getElementById('loanDueDateInput').value = loan.due_date;
    document.getElementById('loanOutstandingInput').value = loan.outstanding_amount;
    document.getElementById('loanInterestInput').value = loan.interest_owed;
    document.getElementById('loanAmountPaidInput').value = loan.amount_paid;
    document.getElementById('loanAmountPaidInput').disabled = true; // Use Repay button for repayments
    document.getElementById('loanTxDateInput').value = loan.transaction_date;
    setChoice('loanMethod', loan.method);
    updateLoanDueLimitAndCalc();
    openModal('modalLoan');
  }

  async function handleLoanSubmit(e) {
    e.preventDefault();
    setBannerError('loanErrorBanner', '');
    const disbDate = document.getElementById('loanDateDisbursedInput').value;
    const dueDate = document.getElementById('loanDueDateInput').value;
    const maxDue = addMonthsYYYYMMDD(disbDate, 3);
    if (dueDate < disbDate) {
      setBannerError('loanErrorBanner', 'Blocked: Due date cannot be before date disbursed.');
      return;
    }
    if (dueDate > maxDue) {
      setBannerError('loanErrorBanner', `Blocked: Due date cannot be more than 3 months from disbursed date (max ${maxDue}).`);
      return;
    }

    const method = document.getElementById('loanMethodValue').value;
    if (method !== 'Cash' && method !== 'Account') {
      document.getElementById('loanMethodHint').classList.add('error');
      setBannerError('loanErrorBanner', 'Please choose Cash OR Account before saving.');
      return;
    }

    const id = document.getElementById('loanEditId').value;
    const payload = {
      member_id: document.getElementById('loanMemberSelect').value,
      reason: document.getElementById('loanReasonInput').value.trim(),
      date_disbursed: disbDate,
      due_date: dueDate,
      outstanding_amount: Number(document.getElementById('loanOutstandingInput').value),
      interest_owed: Number(document.getElementById('loanInterestInput').value),
      amount_paid: Number(document.getElementById('loanAmountPaidInput').value) || 0,
      transaction_date: document.getElementById('loanTxDateInput').value,
      method,
    };

    try {
      if (id) {
        await BookApi.updateLoan(id, payload);
        showToast('Loan updated.', 'success');
      } else {
        await BookApi.addLoan(payload);
        showToast('Loan disbursed and recorded.', 'success');
      }
      closeModal('modalLoan');
      renderCurrentTab();
    } catch (err) {
      setBannerError('loanErrorBanner', err.message);
    }
  }

  function openRepayLoanModal(id) {
    const loan = (BookApi.getState()?.loans || []).find((l) => l.id === id);
    if (!loan) return;
    setBannerError('repayErrorBanner', '');
    document.getElementById('repayLoanId').value = loan.id;
    document.getElementById('repayMemberDisplay').textContent = loan.member_name;
    document.getElementById('repayTotalDisplay').textContent = formatM(loan.total_outstanding);
    document.getElementById('repayBalanceDisplay').textContent = formatM(loan.balance);
    document.getElementById('repayAmountInput').value = '';
    document.getElementById('repayAmountInput').max = loan.balance;
    document.getElementById('repayDateInput').value = todayStr();
    resetChoice('repayMethod', 'Required — choose Cash or Account.');
    openModal('modalLoanRepay');
  }

  async function handleLoanRepaySubmit(e) {
    e.preventDefault();
    setBannerError('repayErrorBanner', '');
    const method = document.getElementById('repayMethodValue').value;
    if (method !== 'Cash' && method !== 'Account') {
      document.getElementById('repayMethodHint').classList.add('error');
      setBannerError('repayErrorBanner', 'Please choose Cash OR Account before saving.');
      return;
    }

    const loanId = document.getElementById('repayLoanId').value;
    const payload = {
      amount: Number(document.getElementById('repayAmountInput').value),
      date: document.getElementById('repayDateInput').value,
      method,
    };
    try {
      await BookApi.repayLoan(loanId, payload);
      closeModal('modalLoanRepay');
      showToast('Loan repayment recorded.', 'success');
    } catch (err) {
      setBannerError('repayErrorBanner', err.message);
    }
  }

  async function deleteLoan(id) {
    if (!confirm('Delete this loan record?')) return;
    try {
      await BookApi.deleteLoan(id);
      showToast('Loan deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    switchTab,
    renderCurrentTab,
    setChoice,
    openModal,
    closeModal,
    openLoginModal,
    switchLoginMode,
    handleSecretaryLogin,
    handleMemberLogin,
    handleLogout,
    handleChangePinSubmit,
    openAddMemberModal,
    openEditMemberModal,
    handleMemberSubmit,
    deleteMember,
    clearSfFilter,
    openAddSfModal,
    openEditSfModal,
    handleSfSubmit,
    deleteSfEntry,
    clearSavFilter,
    openAddSavingsModal,
    openEditSavingsModal,
    handleSavingsSubmit,
    deleteSavingsEntry,
    openAddSfPayoutModal,
    openEditSfPayoutModal,
    handleSfPayoutSubmit,
    deleteSfPayout,
    openAddFineModal,
    openEditFineModal,
    handleFineSubmit,
    deleteFine,
    updateLoanDueLimitAndCalc,
    fillTenPercentInterest,
    openAddLoanModal,
    openEditLoanModal,
    handleLoanSubmit,
    openRepayLoanModal,
    handleLoanRepaySubmit,
    deleteLoan,
    clearLogFilters,
    showMeetingLocked,
    openChairModal, handleChairLogin, handleStartMeeting, handleEndMeeting, handleChairPinChange,
    openManualModal, handleManualSubmit, deleteManual,
  };
})();
