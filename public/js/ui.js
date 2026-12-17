// UI Rendering & Interaction Module for Mokhatlo SILC
// Implements 14 Steps in Order, Secretary-Only entry locks, 3-Way Checks,
// 50% Approval Voting Meters, All Ledgers, Cashbooks, and Uneditable Auto-Log.

const UI = (function () {
  let activeLoanTab = 'active';

  function showToast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'warning') icon = '⚠️';

    toast.innerHTML = `
      <div style="font-size: 16px;">${icon}</div>
      <div style="flex: 1;">
        <div style="font-weight: 600; line-height: 1.3;">${message}</div>
      </div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  function showReceipt(data) {
    document.getElementById('receiptAmount').textContent = PayHub.formatM(data.amount);
    document.getElementById('receiptDescription').textContent = data.description || 'SILC Transaction';
    document.getElementById('receiptTxnId').textContent = data.id || 'N/A';
    document.getElementById('receiptType').textContent = data.type || 'PayHub Transaction';
    document.getElementById('receiptMemberName').textContent = data.memberName || 'N/A';
    document.getElementById('receiptMpesaNumber').textContent = data.mpesaNumber || 'N/A';
    document.getElementById('receiptDate').textContent = data.date || new Date().toLocaleString();
    
    const state = Storage.load();
    document.getElementById('receiptGroupName').textContent = state.group.name;

    app.openModal('modalReceipt');
  }

  function renderHeader(group, payhubStatus, userRole, currentUserId) {
    document.getElementById('headerGroupName').textContent = group.name;
    document.getElementById('headerVillage').textContent = `📍 ${group.village}`;
    document.getElementById('headerMeetingDay').textContent = `📅 ${group.meeting_day}`;

    // PayHub Status Pill
    const badge = document.getElementById('payhubStatusBadge');
    const badgeText = document.getElementById('payhubStatusText');
    if (badge && badgeText) {
      if (payhubStatus.online) {
        badge.className = 'payhub-status-pill online';
        badgeText.textContent = `PayHub Online (${payhubStatus.ping || 5}ms)`;
      } else {
        badge.className = 'payhub-status-pill offline';
        badgeText.textContent = 'PayHub Offline (Click to connect)';
      }
    }

    // Role Switcher Badge
    const roleBadgeEl = document.getElementById('activeRoleBadge');
    if (roleBadgeEl) {
      if (userRole === 'Secretary') {
        roleBadgeEl.innerHTML = `<span class="secretary-active-badge">✍️ Secretary Mode</span>`;
      } else if (userRole === 'Chairperson') {
        roleBadgeEl.innerHTML = `<span class="viewer-active-badge" style="background:#fef3c7; color:#92400e; border-color:#fde68a;">👑 Chairperson</span>`;
      } else if (userRole === 'Treasurer') {
        roleBadgeEl.innerHTML = `<span class="viewer-active-badge" style="background:#eef2ff; color:#1e3a8a;">💼 Treasurer</span>`;
      } else {
        roleBadgeEl.innerHTML = `<span class="viewer-active-badge">👤 Member (View & Vote)</span>`;
      }
    }

    // Translate all [data-i18n] elements
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && TRANSLATIONS[key]) {
        el.textContent = t(key);
      }
    });

    // Update active lang button
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === currentLanguage);
    });
  }

  // 1. Top Real-time Progress Bar: "Step 5 of 14 - SF Payouts"
  function renderTopProgressBar(meeting, steps) {
    const bar = document.getElementById('topMeetingProgressBar');
    if (!bar) return;

    const stepNum = meeting.current_step || 1;
    const stepObj = (steps && steps.find(s => s.step === stepNum)) || { nameEn: `Step ${stepNum}`, nameSt: `Mohato ${stepNum}` };

    const badgeEl = document.getElementById('topStepNumberBadge');
    const titleEl = document.getElementById('topStepTitleText');
    const fillEl = document.getElementById('topMeetingTrackFill');
    const statusChipEl = document.getElementById('topMeetingStatusChip');

    if (badgeEl) badgeEl.textContent = `Step ${stepNum} of 14`;
    if (titleEl) {
      titleEl.textContent = `${stepObj.nameEn} • ${stepObj.nameSt}`;
    }

    const pct = Math.round((stepNum / 14) * 100);
    if (fillEl) fillEl.style.width = `${pct}%`;

    if (statusChipEl) {
      if (meeting.status === 'live') {
        statusChipEl.className = 'meeting-status-chip live';
        statusChipEl.textContent = '● LIVE MEETING';
      } else if (meeting.status === 'closed') {
        statusChipEl.className = 'meeting-status-chip closed';
        statusChipEl.textContent = '🔒 CLOSED & SEALED';
      } else {
        statusChipEl.className = 'meeting-status-chip';
        statusChipEl.textContent = '⏸ NOT STARTED';
      }
    }
  }

  // 2. Render Live Meeting View (14 Steps)
  function renderMeetingView(state, userRole, currentUserId, steps) {
    const { meeting, members } = state;
    const currentStep = meeting.current_step || 1;
    const stepObj = (steps && steps.find(s => s.step === currentStep)) || { step: currentStep, nameEn: `Step ${currentStep}`, nameSt: '' };
    const isSecretary = userRole === 'Secretary';
    const isChairperson = userRole === 'Chairperson';
    const isLive = meeting.status === 'live';

    // 1. Role Permission Banner
    const noticeEl = document.getElementById('rolePermissionNotice');
    if (noticeEl) {
      if (!isLive) {
        noticeEl.innerHTML = `
          <div class="role-lock-callout" style="background:#fef2f2; border-color:#fecaca; color:#991b1b;">
            <span>🔒</span>
            <div>
              <strong>Outside a meeting, no entries allowed at all • Ha ho kopano, ha ho likenyelletso tse lumelloang.</strong>
              <div style="font-size:12px; margin-top:2px;">Meeting is closed/locked. Chairperson must start the meeting to record entries.</div>
            </div>
          </div>
        `;
      } else if (!isSecretary) {
        noticeEl.innerHTML = `
          <div class="role-lock-callout">
            <span>🔒</span>
            <div>
              <strong>Only Secretary can enter • Mongoli feela a ka kenyang lintlha kopanong.</strong>
              <div style="font-size:12px; margin-top:2px;">You are currently logged in as <strong>${userRole}</strong>. You can view live updates and vote on approvals, but entry forms are locked.</div>
            </div>
          </div>
        `;
      } else {
        noticeEl.innerHTML = `
          <div class="role-lock-callout" style="background:#ecfdf5; border-color:#a7f3d0; color:#065f46;">
            <span>✍️</span>
            <div>
              <strong>Secretary Mode Active • Mongoli o Maemong a ho Sebetsa.</strong>
              <div style="font-size:12px; margin-top:2px;">During this live meeting, you are the ONLY one who can record entries for each of the 14 steps.</div>
            </div>
          </div>
        `;
      }
    }

    // 2. Header Titles
    document.getElementById('meetingHeaderTag').textContent = `KOPANO EA BEKE #${meeting.meeting_number} • LIVE MEETING`;
    document.getElementById('meetingCurrentStepTitle').textContent = `Step ${currentStep} of 14: ${stepObj.nameEn}`;
    document.getElementById('meetingCurrentStepSub').textContent = stepObj.nameSt;

    // 3. Chairperson Controls (Advance Step, Cannot Skip)
    const ctrlArea = document.getElementById('chairpersonControlArea');
    if (ctrlArea) {
      if (meeting.status === 'not_started') {
        if (isChairperson) {
          ctrlArea.innerHTML = `
            <button class="btn btn-primary btn-sm" onclick="app.startMeeting()">
              <span>▶</span> <span>Bula Kopano (Start Meeting)</span>
            </button>
          `;
        } else {
          ctrlArea.innerHTML = `
            <button class="btn btn-outline btn-sm btn-locked" disabled>
              <span>🔒</span> <span>Only Chairperson can start meeting</span>
            </button>
          `;
        }
      } else if (meeting.status === 'live') {
        if (isChairperson) {
          if (currentStep < 14) {
            // Check verification requirements
            let isBlockedByVerify = false;
            let blockReason = '';
            if (currentStep === 2 && (!meeting.verifications.step2 || !meeting.verifications.step2.is_verified)) {
              isBlockedByVerify = true;
              blockReason = 'Verify SF Opening 3-Way Match before advancing';
            } else if (currentStep === 6 && (!meeting.verifications.step6 || !meeting.verifications.step6.is_verified)) {
              isBlockedByVerify = true;
              blockReason = 'Verify SF Closing 3-Way Match before advancing';
            } else if (currentStep === 7 && (!meeting.verifications.step7 || !meeting.verifications.step7.is_verified)) {
              isBlockedByVerify = true;
              blockReason = 'Verify MF Opening 3-Way Match before advancing';
            } else if (currentStep === 13 && (!meeting.verifications.step13 || !meeting.verifications.step13.is_verified)) {
              isBlockedByVerify = true;
              blockReason = 'Verify MF Closing 3-Way Match before advancing';
            }

            ctrlArea.innerHTML = `
              <button class="btn btn-primary btn-sm ${isBlockedByVerify ? 'btn-locked' : ''}" ${isBlockedByVerify ? 'disabled title="' + blockReason + '"' : ''} onclick="app.advanceMeetingStep()">
                <span>Mohato ${currentStep + 1} →</span> <span>Next Step</span>
              </button>
            `;
          } else {
            ctrlArea.innerHTML = `
              <button class="btn btn-danger btn-sm" onclick="app.closeMeeting()">
                <span>🔒</span> <span>Notlela le ho Koala Kopano (Lock & Close)</span>
              </button>
            `;
          }
        } else {
          ctrlArea.innerHTML = `
            <div style="font-size:11px; color:var(--text-muted); text-align:right;">
              <span style="font-weight:700;">👑 Chairperson advances steps</span><br>
              <span>Cannot skip steps (1 ho 14 ka tatellano)</span>
            </div>
          `;
        }
      } else {
        ctrlArea.innerHTML = `
          <span class="meeting-status-chip closed">🔒 MEETING CLOSED</span>
        `;
      }
    }

    // 4. Horizontal Stepper Chips
    const stepperEl = document.getElementById('meetingStepsStepper');
    if (stepperEl && steps) {
      stepperEl.innerHTML = steps.map(s => {
        const isCurrent = s.step === currentStep;
        const isPassed = s.step < currentStep;
        const cls = isCurrent ? 'step-chip-btn current' : isPassed ? 'step-chip-btn passed' : 'step-chip-btn';
        const icon = isPassed ? '✓' : s.step;
        return `
          <button class="${cls}" onclick="app.viewStepWorkspace(${s.step})" title="${s.nameEn}">
            <span>${icon}.</span>
            <span>${s.nameEn.split('|')[0].trim()}</span>
          </button>
        `;
      }).join('');
    }

    // 5. Active Step Workspace Render
    renderActiveStepWorkspace(state, currentStep, isSecretary, isChairperson, isLive, currentUserId);
  }

  // Render the specific workspace for Step 1 to Step 14
  function renderActiveStepWorkspace(state, stepNum, isSecretary, isChairperson, isLive, currentUserId) {
    const container = document.getElementById('activeStepWorkspace');
    if (!container) return;

    const canEdit = isSecretary && isLive;
    const lockAttr = canEdit ? '' : 'disabled';
    const lockClass = canEdit ? '' : 'btn-locked';
    const lockTooltip = canEdit ? '' : 'title="Only Secretary can enter during a live meeting"';

    switch (stepNum) {
      case 1:
        // Step 1: Meeting Opening | Attendance
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>📋</span> <span>Mohato 1: Boithuto ba Litho • Attendance Checklist</span>
              </div>
              <span class="badge-approved-50">Step 1 of 14</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Chairperson formally opens the meeting. Secretary calls the register and marks who is present or absent.
            </p>
            <form onsubmit="app.handleSaveAttendance(event)">
              <div style="overflow-x:auto;">
                <table class="responsive-table">
                  <thead>
                    <tr>
                      <th>Setho (Member)</th>
                      <th>Karolo (Role)</th>
                      <th>M-Pesa Number</th>
                      <th style="text-align:center;">Boemo ba hajoale (Status)</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.members.map(m => {
                      const isPresent = state.meeting.attendance && state.meeting.attendance[m.id];
                      return `
                        <tr>
                          <td><strong>${m.name}</strong></td>
                          <td><span class="badge-approved-50">${m.roleDisplay || m.role}</span></td>
                          <td>${m.phone || m.mpesa_number}</td>
                          <td style="text-align:center;">
                            <label style="cursor:pointer; margin-right:12px;">
                              <input type="radio" name="att_${m.id}" value="present" ${isPresent ? 'checked' : ''} ${lockAttr}>
                              <span style="font-weight:600; color:#059669; margin-left:4px;">O teng (Present)</span>
                            </label>
                            <label style="cursor:pointer;">
                              <input type="radio" name="att_${m.id}" value="absent" ${!isPresent ? 'checked' : ''} ${lockAttr}>
                              <span style="font-weight:600; color:#dc2626; margin-left:4px;">Ha a eo (Absent)</span>
                            </label>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
              <div style="margin-top:16px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>💾</span> <span>Boloka Boithuto (Save Attendance)</span>
                </button>
              </div>
            </form>
          </div>
        `;
        break;

      case 2:
      case 6:
      case 7:
      case 13: {
        // 3-Way Verification Steps (Step 2, 6, 7, 13)
        const stepKey = stepNum === 2 ? 'step2' : stepNum === 6 ? 'step6' : stepNum === 7 ? 'step7' : 'step13';
        const isSF = (stepNum === 2 || stepNum === 6);
        const fundName = isSF ? 'Social Fund (SF)' : 'Main Fund (MF)';
        const phaseName = (stepNum === 2 || stepNum === 7) ? 'Opening Balance' : 'Closing Balance';
        const v = state.meeting.verifications[stepKey] || { cash_box: 0, bank_mobile: 0, ledger_records: 0, is_verified: false, difference: 0 };

        // Default ledger calculations if not manually set
        let defaultLedger = v.ledger_records;
        if (!defaultLedger) {
          if (stepNum === 2) defaultLedger = 350; // SF Opening
          else if (stepNum === 6) {
            // SF Closing: Opening 350 + SF cashbook changes today
            const sfCb = state.sf_cashbook;
            defaultLedger = sfCb.length > 0 ? sfCb[sfCb.length - 1].balance : 350;
          } else if (stepNum === 7) defaultLedger = 3900; // MF Opening
          else if (stepNum === 13) {
            // MF Closing: Opening 3900 + MF cashbook changes today
            const mfCb = state.mf_cashbook;
            defaultLedger = mfCb.length > 0 ? mfCb[mfCb.length - 1].balance : 3900;
          }
        }

        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>⚖️</span> <span>Mohato ${stepNum}: Netefatso ea Chelete ka Litsela tse 3 • ${fundName} ${phaseName}</span>
              </div>
              <span class="badge-loan">3-Way Check Required</span>
            </div>

            <p style="font-size:13px; color:var(--text-muted); margin-bottom:12px;">
              <strong>3-WAY BALANCE RULE:</strong> 1) Cash counted in box + 2) Bank/Mobile Money balance MUST EXACTLY MATCH 3) Recorded Ledger Total. If they do not match, Chairperson CANNOT move meeting forward!
            </p>

            <form onsubmit="app.handleVerify3Way(event, '${stepKey}')">
              <div class="balance-grid-3way">
                <div class="balance-col-box">
                  <div class="balance-col-label">1) Cash in Box (Counted)</div>
                  <input type="number" id="v_cash_${stepKey}" class="form-input" style="font-size:18px; font-weight:800; text-align:center; margin-top:8px;" value="${v.cash_box || (isSF ? 200 : 1400)}" step="1" required ${lockAttr}>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">Physical money inside metal lockbox</div>
                </div>

                <div class="balance-col-box">
                  <div class="balance-col-label">2) Bank / Mobile Money (M-Pesa)</div>
                  <input type="number" id="v_bank_${stepKey}" class="form-input" style="font-size:18px; font-weight:800; text-align:center; margin-top:8px;" value="${v.bank_mobile || (isSF ? 150 : 2500)}" step="1" required ${lockAttr}>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">M-Pesa float & Standard Lesotho Bank</div>
                </div>

                <div class="balance-col-box">
                  <div class="balance-col-label">3) Recorded Ledger Total</div>
                  <input type="number" id="v_ledger_${stepKey}" class="form-input" style="font-size:18px; font-weight:800; text-align:center; margin-top:8px;" value="${defaultLedger}" step="1" required ${lockAttr}>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">Official book records total</div>
                </div>
              </div>

              <!-- Live Match Status Banner -->
              <div id="v_banner_${stepKey}">
                ${v.is_verified ? `
                  <div class="match-banner success">
                    <span>✅</span>
                    <div>
                      <div>3-Way Balances Match Perfectly! • Lichelete tsa litsela tse 3 li lumellana hantle.</div>
                      <div style="font-size:12px; font-weight:400; opacity:0.9;">Cash M${v.cash_box} + Bank M${v.bank_mobile} = Ledger Records M${v.ledger_records}. Verified by ${v.verified_by || 'Secretary'}. Chairperson may advance.</div>
                    </div>
                  </div>
                ` : `
                  <div class="match-banner warning">
                    <span>⚠️</span>
                    <div>
                      <div>Balance does not match - fix before moving on • Chelete ha e lumellane - lokisa pele le tsoela pele.</div>
                      <div style="font-size:12px; font-weight:400; opacity:0.9;">Secretary must enter exact physical count and records to verify match.</div>
                    </div>
                  </div>
                `}
              </div>

              <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:12px; color:var(--text-muted);">
                  <em>Reminder: SF money and MF money must NEVER mix.</em>
                </div>
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>🔍</span> <span>Netefatsa Litsela tse 3 (Verify 3-Way Check)</span>
                </button>
              </div>
            </form>
          </div>
        `;
        break;
      }

      case 3:
        // Step 3: SF Contributions - SF Cash-in
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🛡️</span> <span>Mohato 3: Lichelete tsa SF tse Kenoang • SF Contributions (SF Cash-in)</span>
              </div>
              <span class="badge-gift">SF Cash-in</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Each member contributes to the Social Fund (emergency/bereavement pool). Standard fee is M10 per meeting.
            </p>

            <form onsubmit="app.handleSFContributionSubmit(event)" style="background:#f8fafc; border:1px solid var(--border); padding:16px; border-radius:var(--radius-sm); margin-bottom:16px;">
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Setho se Lefang (Member)</label>
                  <select id="sfContribMemberSelect" class="form-select" required ${lockAttr}>
                    ${state.members.map(m => `<option value="${m.id}">${m.name} (${m.role})</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Chelete ea SF (Amount M)</label>
                  <input type="number" id="sfContribAmountInput" class="form-input" min="5" step="5" value="10" required ${lockAttr}>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Tsela ea Tefo (Method)</label>
                  <select id="sfContribMethodSelect" class="form-select" ${lockAttr}>
                    <option value="mpesa">Vodacom M-Pesa (PayHub API)</option>
                    <option value="cash">Chelete ea Letsoho (Cash in Box)</option>
                  </select>
                </div>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>+</span> <span>Kenya SF Contribution</span>
                </button>
              </div>
            </form>

            <h4 style="font-size:14px; margin-bottom:8px;">SF Contributions Recorded Today:</h4>
            <div style="overflow-x:auto;">
              <table class="responsive-table">
                <thead>
                  <tr>
                    <th>Setho (Member)</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>PayHub Ref</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.sf_ledger.filter(l => l.type === 'Contribution').slice(0, 6).map(l => `
                    <tr>
                      <td><strong>${l.member_name}</strong></td>
                      <td><span class="badge-gift">${l.type}</span></td>
                      <td style="color:#059669; font-weight:700;">+M ${parseFloat(l.amount).toFixed(2)}</td>
                      <td><code>${l.payhub_ref || 'ch_sf'}</code></td>
                      <td>${l.date}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        break;

      case 4:
        // Step 4: SF Payback - SF Cash-in
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🔄</span> <span>Mohato 4: Puseletso ea Kalimo ea SF • SF Payback (SF Cash-in)</span>
              </div>
              <span class="badge-gift">SF Cash-in</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              If a member received an emergency loan or repayable assistance from the Social Fund in past meetings, they pay it back here.
            </p>

            <form onsubmit="app.handleSFPaybackSubmit(event)" style="background:#f8fafc; border:1px solid var(--border); padding:16px; border-radius:var(--radius-sm); margin-bottom:16px;">
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Setho se Busetsang (Member)</label>
                  <select id="sfPaybackMemberSelect" class="form-select" required ${lockAttr}>
                    ${state.members.map(m => `<option value="${m.id}">${m.name}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Chelete e Busetsoang (Payback Amount M)</label>
                  <input type="number" id="sfPaybackAmountInput" class="form-input" min="10" step="10" value="50" required ${lockAttr}>
                </div>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>+</span> <span>Kenya SF Payback</span>
                </button>
              </div>
            </form>

            <h4 style="font-size:14px; margin-bottom:8px;">Recent SF Paybacks Recorded:</h4>
            <div style="overflow-x:auto;">
              <table class="responsive-table">
                <thead>
                  <tr>
                    <th>Setho (Member)</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>PayHub Ref</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.sf_ledger.filter(l => l.type === 'Payback').map(l => `
                    <tr>
                      <td><strong>${l.member_name}</strong></td>
                      <td><span class="badge-approved-50">${l.type}</span></td>
                      <td style="color:#059669; font-weight:700;">+M ${parseFloat(l.amount).toFixed(2)}</td>
                      <td><code>${l.payhub_ref || 'ch_sf_pb'}</code></td>
                      <td>${l.date}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        break;

      case 5: {
        // Step 5: SF Payouts - SF Cash-out (needs 50% approval, Type = Loan OR Gift)
        const sfPayouts = state.meeting.pending_payouts.filter(p => p.type === 'sf_payout');

        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🎁</span> <span>Mohato 5: Lichelete tsa Thuso ea SF • SF Payouts (Needs 50% Approval)</span>
              </div>
              <span class="badge-loan">SF Cash-out</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Social Fund assistance is for emergency or bereavement aid. <strong>Type = Loan OR Gift</strong> must be clearly specified. <strong>Needs AT LEAST 50% member approval</strong> before PayHub will pay out!
            </p>

            <!-- New SF Payout Request Form (Secretary Only) -->
            <form onsubmit="app.handleCreateSFPayoutRequest(event)" style="background:#f8fafc; border:1px solid var(--border); padding:16px; border-radius:var(--radius-sm); margin-bottom:20px;">
              <div style="font-weight:700; font-size:14px; margin-bottom:10px; color:var(--primary);">
                + Kōpa Thuso e Ncha ea SF (New SF Payout Request):
              </div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Setho se Thusoang (Beneficiary)</label>
                  <select id="sfReqMemberSelect" class="form-select" required ${lockAttr}>
                    ${state.members.map(m => `<option value="${m.id}">${m.name}</option>`).join('')}
                  </select>
                </div>

                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label" style="font-weight:800; color:var(--primary);">Type: LOAN or GIFT?</label>
                  <select id="sfReqTypeSelect" class="form-select" style="font-weight:700;" ${lockAttr}>
                    <option value="Gift" selected>Gift (Mpho / Matšeliso - Not Repaid)</option>
                    <option value="Loan">Loan (Kalimo ea Tšohanyetso - To Repay)</option>
                  </select>
                </div>

                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Chelete (Amount M)</label>
                  <input type="number" id="sfReqAmountInput" class="form-input" min="50" step="50" value="150" required ${lockAttr}>
                </div>

                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Lebaka la Thuso (Purpose / Emergency)</label>
                  <input type="text" id="sfReqPurposeInput" class="form-input" placeholder="e.g. Family bereavement, clinic transport" required ${lockAttr}>
                </div>
              </div>

              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>+</span> <span>Kenya Kōpo ea Thuso (Submit for 50% Vote)</span>
                </button>
              </div>
            </form>

            <h4 style="font-size:15px; font-weight:700; margin-bottom:12px;">
              Pending SF Requests & Member Approval Voting:
            </h4>

            ${sfPayouts.length === 0 ? '<div style="color:var(--text-muted); font-size:13px;">No pending SF payout requests.</div>' : ''}

            ${sfPayouts.map(req => {
              const approval = SILC.check50PercentApproval(req.votes, req.total_eligible);
              const isDisbursed = req.status === 'disbursed';
              const userVotedYes = req.votes && req.votes[currentUserId] === true;
              const userVotedNo = req.votes && req.votes[currentUserId] === false;

              return `
                <div class="voting-card">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                    <div>
                      <div style="display:flex; align-items:center; gap:8px;">
                        <span class="${req.sub_type === 'Gift' ? 'badge-gift' : 'badge-loan'}">${req.sub_type.toUpperCase()}</span>
                        <strong style="font-size:16px;">${req.member_name}</strong>
                        <span style="font-size:18px; font-weight:800; color:var(--primary);">M ${parseFloat(req.amount).toFixed(2)}</span>
                      </div>
                      <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">
                        📍 Purpose: ${req.purpose} • M-Pesa: ${req.destination_number}
                      </div>
                    </div>

                    <div>
                      ${isDisbursed ? `
                        <span class="badge-gift" style="font-size:12px;">✓ Disbursed via PayHub (${req.payhub_payout_id})</span>
                      ` : `
                        <span class="${approval.approved ? 'badge-approved-50' : 'badge-loan'}" style="font-size:12px;">
                          ${approval.badgeText}
                        </span>
                      `}
                    </div>
                  </div>

                  <!-- 50% Approval Meter -->
                  <div class="vote-meter-container" title="Needs at least 50% approval to disburse">
                    <div class="vote-meter-marker" title="50% Quorum Line"></div>
                    <div class="vote-meter-fill ${approval.approved ? '' : 'under'}" style="width: ${approval.percent}%;"></div>
                  </div>

                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:8px;">
                    <!-- Member Vote Buttons (Accessible to ALL members) -->
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span style="font-size:12px; font-weight:600;">Your Vote:</span>
                      <button class="btn btn-sm ${userVotedYes ? 'btn-secondary' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', true)">
                        <span>👍</span> <span>E (Yes)</span>
                      </button>
                      <button class="btn btn-sm ${userVotedNo ? 'btn-danger' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', false)">
                        <span>👎</span> <span>Ha e-ea (No)</span>
                      </button>
                    </div>

                    <!-- Secretary PayHub Execution Button (Locked until >= 50% approved) -->
                    <div>
                      ${!isDisbursed ? `
                        <button class="btn btn-primary btn-sm ${!approval.approved || !canEdit ? 'btn-locked' : ''}" ${!approval.approved || !canEdit ? 'disabled' : ''} onclick="app.executePayout('${req.id}')" title="${!approval.approved ? 'Needs at least 50% approval first' : 'Disburse via PayHub API'}">
                          <span>⚡</span> <span>Phafa ka PayHub M-Pesa (${approval.approved ? '50% Approval Reached' : 'Locked: Needs 50%'})</span>
                        </button>
                      ` : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
        break;
      }

      case 8:
        // Step 8: Outstanding fines - MF Cash-in
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>⚠️</span> <span>Mohato 8: Netefatso le Tefo ea Likotlo • Outstanding Fines (MF Cash-in)</span>
              </div>
              <span class="badge-loan">MF Cash-in</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Verify who owes fines for late arrival, mobile phones ringing, or absences. Paid fines enter the Main Fund (MF Cash-in).
            </p>

            <div style="display:flex; justify-content:flex-end; margin-bottom:12px;">
              <button class="btn btn-outline btn-sm ${lockClass}" ${lockAttr} onclick="app.openModal('modalAddFine')">
                <span>+</span> <span>Kenya Kotlo e Ncha</span>
              </button>
            </div>

            <div style="overflow-x:auto;">
              <table class="responsive-table">
                <thead>
                  <tr>
                    <th>Setho (Member)</th>
                    <th>Lebaka la Kotlo (Reason)</th>
                    <th>Chelete</th>
                    <th>Boemo (Status)</th>
                    <th>Ketso (Action)</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.fines_due_ledger.map(f => `
                    <tr>
                      <td><strong>${f.member_name}</strong></td>
                      <td>${f.reason}</td>
                      <td style="font-weight:700;">M ${parseFloat(f.amount).toFixed(2)}</td>
                      <td>
                        <span class="${f.status === 'paid' ? 'badge-gift' : 'badge-loan'}">
                          ${f.status === 'paid' ? 'Paid (E Lefiloe)' : 'Due (E Saelang)'}
                        </span>
                      </td>
                      <td>
                        ${f.status === 'due' ? `
                          <button class="btn btn-primary btn-sm ${lockClass}" ${lockAttr} ${lockTooltip} onclick="app.payFine('${f.id}')">
                            <span>⚡</span> <span>Lefa ka PayHub</span>
                          </button>
                        ` : `
                          <span style="font-size:11px; color:var(--text-muted);">${f.paid_at ? f.paid_at.substring(0, 10) : 'Paid'}</span>
                        `}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        break;

      case 9:
        // Step 9: Savings - MF Cash-in
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>💰</span> <span>Mohato 9: Poloko ea Beke • Member Savings (MF Cash-in)</span>
              </div>
              <span class="badge-loan">MF Cash-in</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Members deposit their weekly shares (M50 per share). Processed via PayHub Charge API to their M-Pesa.
            </p>

            <div style="display:flex; justify-content:flex-end; margin-bottom:12px;">
              <button class="btn btn-primary btn-sm ${lockClass}" ${lockAttr} onclick="app.openModal('modalDepositSavings')">
                <span>+</span> <span>Lefa Poloko ea Beke</span>
              </button>
            </div>

            <div style="overflow-x:auto;">
              <table class="responsive-table">
                <thead>
                  <tr>
                    <th>Setho (Member)</th>
                    <th>Likarolo (Shares)</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>PayHub Charge ID</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.savings_ledger.slice(0, 8).map(s => `
                    <tr>
                      <td><strong>${s.member_name}</strong></td>
                      <td>${s.shares} shares</td>
                      <td style="color:#059669; font-weight:700;">+M ${parseFloat(s.amount).toFixed(2)}</td>
                      <td><span class="badge-gift">${s.status}</span></td>
                      <td><code>${s.payhub_charge_id}</code></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        break;

      case 10:
        // Step 10: Loan Repayment - MF Cash-in
        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🤝</span> <span>Mohato 10: Tefo ea Likoloto • Loan Repayments (MF Cash-in)</span>
              </div>
              <span class="badge-loan">MF Cash-in</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Members repay active loans (Principal + 10% Interest). Repaid interest accumulates into the group profit pool.
            </p>

            <div style="overflow-x:auto;">
              <table class="responsive-table">
                <thead>
                  <tr>
                    <th>Setho (Borrower)</th>
                    <th>Principal</th>
                    <th>Total Due</th>
                    <th>Already Repaid</th>
                    <th>Remaining Debt</th>
                    <th>Ketso (Action)</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.loans.filter(l => l.status === 'active').map(l => {
                    const remaining = Math.max(0, l.total_repayable - l.amount_repaid);
                    return `
                      <tr>
                        <td><strong>${l.member_name}</strong></td>
                        <td>M ${parseFloat(l.principal).toFixed(2)}</td>
                        <td>M ${parseFloat(l.total_repayable).toFixed(2)}</td>
                        <td style="color:#059669;">M ${parseFloat(l.amount_repaid).toFixed(2)}</td>
                        <td style="color:#dc2626; font-weight:700;">M ${remaining.toFixed(2)}</td>
                        <td>
                          <button class="btn btn-primary btn-sm ${lockClass}" ${lockAttr} ${lockTooltip} onclick="app.openRepayModalForLoan('${l.id}', '${l.member_name}', ${l.total_repayable}, ${l.amount_repaid})">
                            <span>⚡</span> <span>Lefa Kalimo</span>
                          </button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        break;

      case 11: {
        // Step 11: Group equipment expenses - MF Cash-out (needs 50% approval)
        const expPayouts = state.meeting.pending_payouts.filter(p => p.type === 'equipment_expense');

        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🛠️</span> <span>Mohato 11: Litšenyehelo tsa Thepa • Equipment Expenses (50% Approval)</span>
              </div>
              <span class="badge-loan">MF Cash-out</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Group purchases for lockboxes, stationery, padlocks, or ledger passbooks. <strong>Needs at least 50% approval</strong> before PayHub pays out.
            </p>

            <!-- Expense Request Form (Secretary only) -->
            <form onsubmit="app.handleCreateExpenseRequest(event)" style="background:#f8fafc; border:1px solid var(--border); padding:16px; border-radius:var(--radius-sm); margin-bottom:16px;">
              <div style="font-weight:700; font-size:14px; margin-bottom:10px; color:var(--primary);">
                + Kōpa Theko ea Thepa (New Equipment Expense Request):
              </div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Thepa e Rekwang (Item Description)</label>
                  <input type="text" id="expItemInput" class="form-input" placeholder="e.g. New cashbox padlocks, stationery" required ${lockAttr}>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Chelete (Amount M)</label>
                  <input type="number" id="expAmountInput" class="form-input" min="10" step="5" value="80" required ${lockAttr}>
                </div>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary ${lockClass}" ${lockAttr} ${lockTooltip}>
                  <span>+</span> <span>Kenya Kōpo ea Thepa (Requires 50% Vote)</span>
                </button>
              </div>
            </form>

            <h4 style="font-size:15px; font-weight:700; margin-bottom:12px;">Expense Requests & 50% Voting:</h4>
            ${expPayouts.map(req => {
              const approval = SILC.check50PercentApproval(req.votes, req.total_eligible);
              const isDisbursed = req.status === 'disbursed';
              const userVotedYes = req.votes && req.votes[currentUserId] === true;
              const userVotedNo = req.votes && req.votes[currentUserId] === false;

              return `
                <div class="voting-card">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                    <div>
                      <strong style="font-size:16px;">${req.purpose}</strong>
                      <div style="font-size:14px; font-weight:700; color:var(--primary); margin-top:2px;">Amount: M ${parseFloat(req.amount).toFixed(2)}</div>
                    </div>
                    <div>
                      ${isDisbursed ? `
                        <span class="badge-gift">✓ Disbursed via PayHub</span>
                      ` : `
                        <span class="${approval.approved ? 'badge-approved-50' : 'badge-loan'}">
                          ${approval.badgeText}
                        </span>
                      `}
                    </div>
                  </div>

                  <div class="vote-meter-container">
                    <div class="vote-meter-marker"></div>
                    <div class="vote-meter-fill ${approval.approved ? '' : 'under'}" style="width: ${approval.percent}%;"></div>
                  </div>

                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span style="font-size:12px; font-weight:600;">Your Vote:</span>
                      <button class="btn btn-sm ${userVotedYes ? 'btn-secondary' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', true)">
                        <span>👍</span> <span>E (Yes)</span>
                      </button>
                      <button class="btn btn-sm ${userVotedNo ? 'btn-danger' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', false)">
                        <span>👎</span> <span>Ha e-ea (No)</span>
                      </button>
                    </div>

                    ${!isDisbursed ? `
                      <button class="btn btn-primary btn-sm ${!approval.approved || !canEdit ? 'btn-locked' : ''}" ${!approval.approved || !canEdit ? 'disabled' : ''} onclick="app.executePayout('${req.id}')">
                        <span>⚡</span> <span>Phafa ka PayHub (${approval.approved ? '50% Approval' : 'Locked: Needs 50%'})</span>
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
        break;
      }

      case 12: {
        // Step 12: Loan Disbursements - MF Cash-out (needs 50% approval)
        const loanPayouts = state.meeting.pending_payouts.filter(p => p.type === 'loan_disbursement');

        container.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div class="card-title">
                <span>🤝</span> <span>Mohato 12: Kabelo ea Likoloto tse Ncha • Loan Disbursements (50% Approval)</span>
              </div>
              <span class="badge-loan">MF Cash-out</span>
            </div>
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
              Loans up to 3x savings multiplier with standard 10% interest. <strong>Needs at least 50% member approval</strong> before PayHub will disburse to the borrower's M-Pesa.
            </p>

            <div style="display:flex; justify-content:flex-end; margin-bottom:12px;">
              <button class="btn btn-accent btn-sm ${lockClass}" ${lockAttr} onclick="app.openModal('modalRequestLoan')">
                <span>+</span> <span>Kōpa Kalimo e Ncha (Step 12)</span>
              </button>
            </div>

            <h4 style="font-size:15px; font-weight:700; margin-bottom:12px;">Loan Requests & 50% Member Voting:</h4>
            ${loanPayouts.map(req => {
              const approval = SILC.check50PercentApproval(req.votes, req.total_eligible);
              const isDisbursed = req.status === 'disbursed';
              const userVotedYes = req.votes && req.votes[currentUserId] === true;
              const userVotedNo = req.votes && req.votes[currentUserId] === false;

              return `
                <div class="voting-card">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                    <div>
                      <strong style="font-size:16px;">${req.member_name}</strong>
                      <span style="font-size:18px; font-weight:800; color:var(--primary); margin-left:8px;">M ${parseFloat(req.amount).toFixed(2)}</span>
                      <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">
                        Lebaka: ${req.purpose} • M-Pesa: ${req.destination_number}
                      </div>
                    </div>
                    <div>
                      ${isDisbursed ? `
                        <span class="badge-gift">✓ Disbursed via PayHub</span>
                      ` : `
                        <span class="${approval.approved ? 'badge-approved-50' : 'badge-loan'}">
                          ${approval.badgeText}
                        </span>
                      `}
                    </div>
                  </div>

                  <div class="vote-meter-container">
                    <div class="vote-meter-marker"></div>
                    <div class="vote-meter-fill ${approval.approved ? '' : 'under'}" style="width: ${approval.percent}%;"></div>
                  </div>

                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span style="font-size:12px; font-weight:600;">Your Vote:</span>
                      <button class="btn btn-sm ${userVotedYes ? 'btn-secondary' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', true)">
                        <span>👍</span> <span>E (Yes)</span>
                      </button>
                      <button class="btn btn-sm ${userVotedNo ? 'btn-danger' : 'btn-outline'}" ${isDisbursed ? 'disabled' : ''} onclick="app.voteOnPayout('${req.id}', false)">
                        <span>👎</span> <span>Ha e-ea (No)</span>
                      </button>
                    </div>

                    ${!isDisbursed ? `
                      <button class="btn btn-primary btn-sm ${!approval.approved || !canEdit ? 'btn-locked' : ''}" ${!approval.approved || !canEdit ? 'disabled' : ''} onclick="app.executePayout('${req.id}')">
                        <span>⚡</span> <span>Disburse via PayHub (${approval.approved ? '50% Approved' : 'Locked: Needs 50%'})</span>
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
        break;
      }

      case 14:
        // Step 14: Meeting Close | Lock it up!
        container.innerHTML = `
          <div class="card" style="border: 2px solid var(--primary); text-align:center; padding:30px;">
            <div style="font-size:48px; margin-bottom:12px;">🔒</div>
            <h2 style="font-size:24px; font-weight:800; color:var(--text-main);">
              Mohato 14: Ho Koala Kopano | Lock it up!
            </h2>
            <p style="font-size:14px; color:var(--text-muted); max-width:600px; margin:8px auto 20px;">
              Chairperson formally seals the metal cash box with the 3 padlocks held by the 3 Keyholders. Once closed, the meeting is permanently locked and no further edits or entries can be made.
            </p>

            <div class="stats-grid" style="max-width:700px; margin:0 auto 24px; text-align:left;">
              <div class="stat-card blue">
                <div class="stat-card-header"><span class="stat-label">Social Fund Pool</span></div>
                <div class="stat-value">M 350.00</div>
              </div>
              <div class="stat-card green">
                <div class="stat-card-header"><span class="stat-label">Main Fund Pool</span></div>
                <div class="stat-value">M 3,900.00</div>
              </div>
            </div>

            ${state.meeting.status === 'live' ? `
              ${isChairperson ? `
                <button class="btn btn-danger" style="font-size:16px; padding:12px 24px;" onclick="app.closeMeeting()">
                  <span>🔒</span> <span>Notlela Lebokose & Koala Kopano (Lock & Close Meeting)</span>
                </button>
              ` : `
                <button class="btn btn-danger btn-locked" disabled style="font-size:16px; padding:12px 24px;">
                  <span>🔒</span> <span>Only Chairperson can lock and close meeting</span>
                </button>
              `}
            ` : `
              <div style="display:inline-block; background:#ecfdf5; border:2px solid #34d399; color:#065f46; padding:12px 24px; border-radius:var(--radius-md); font-weight:700;">
                ✓ Meeting #${state.meeting.meeting_number} is Sealed and Locked. No more entries allowed.
              </div>
            `}
          </div>
        `;
        break;

      default:
        container.innerHTML = `<div class="card"><p>Step ${stepNum} workspace.</p></div>`;
    }
  }

  // 3. Render Member Register
  function renderRegisterView(state) {
    const tbody = document.getElementById('registerTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.members.map((m, idx) => {
      const isPresent = state.meeting && state.meeting.attendance && state.meeting.attendance[m.id];
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${m.name}</strong></td>
          <td><span class="badge-approved-50">${m.roleDisplay || m.role}</span></td>
          <td>${m.phone || 'N/A'}</td>
          <td><strong>${m.mpesa_number || 'N/A'}</strong></td>
          <td>
            <span class="${isPresent ? 'badge-gift' : 'badge-loan'}">
              ${isPresent ? '✓ Present' : '✗ Absent'}
            </span>
          </td>
          <td><code>${m.payhub_customer_id || 'cus_auto'}</code></td>
        </tr>
      `;
    }).join('');
  }

  // 4. Render Social Fund (SF) Ledger
  function renderSfLedgerView(state) {
    const tbody = document.getElementById('sfLedgerTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.sf_ledger.map(entry => {
      const isPayout = entry.amount < 0;
      return `
        <tr>
          <td>${entry.date}</td>
          <td>#${entry.meeting_number}</td>
          <td><strong>${entry.member_name}</strong></td>
          <td><span class="${isPayout ? 'badge-loan' : 'badge-gift'}">${entry.type}</span></td>
          <td style="font-weight:700; color:${isPayout ? '#dc2626' : '#059669'};">
            ${isPayout ? '-' : '+'}M ${Math.abs(parseFloat(entry.amount)).toFixed(2)}
          </td>
          <td>${entry.notes || '-'}</td>
          <td><code>${entry.payhub_ref || 'sys_ref'}</code></td>
        </tr>
      `;
    }).join('');
  }

  // 5. Render Savings Ledger
  function renderSavingsLedgerView(state) {
    const tbody = document.getElementById('savingsLedgerTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.savings_ledger.map(s => `
      <tr>
        <td>${s.date}</td>
        <td>Beke ${s.week || s.meeting_number}</td>
        <td><strong>${s.member_name}</strong></td>
        <td>${s.shares} shares</td>
        <td style="color:#059669; font-weight:700;">+M ${parseFloat(s.amount).toFixed(2)}</td>
        <td><span class="badge-gift">${s.status}</span></td>
        <td><code>${s.payhub_charge_id}</code></td>
      </tr>
    `).join('');
  }

  // 6. Render SF Payout Ledger (Extra column: Type = Loan OR Gift)
  function renderSfPayoutLedgerView(state) {
    const tbody = document.getElementById('sfPayoutLedgerTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.sf_payout_ledger.map(p => {
      const isGift = p.type === 'Gift';
      return `
        <tr>
          <td>${p.date}</td>
          <td>#${p.meeting_number}</td>
          <td><strong>${p.member_name}</strong></td>
          <td style="background:#f8fafc;">
            <span class="${isGift ? 'badge-gift' : 'badge-loan'}" style="font-size:12px; font-weight:800;">
              ${p.type.toUpperCase()}
            </span>
          </td>
          <td style="font-weight:800; color:#dc2626;">M ${parseFloat(p.amount).toFixed(2)}</td>
          <td>${p.purpose}</td>
          <td><span class="badge-approved-50">${p.approval_detail || 'Approved 50%+'}</span></td>
          <td><span class="badge-gift">${p.status}</span></td>
          <td><code>${p.payhub_payout_id || 'po_sf'}</code></td>
        </tr>
      `;
    }).join('');
  }

  // 7. Render Fines Due Ledger
  function renderFinesLedgerView(state, userRole, isLive) {
    const tbody = document.getElementById('finesLedgerTableTbody');
    if (!tbody) return;

    const canEdit = userRole === 'Secretary' && isLive;

    tbody.innerHTML = state.fines_due_ledger.map(f => `
      <tr>
        <td><strong>${f.member_name}</strong></td>
        <td>${f.reason}</td>
        <td style="font-weight:700;">M ${parseFloat(f.amount).toFixed(2)}</td>
        <td>#${f.meeting_number}</td>
        <td>
          <span class="${f.status === 'paid' ? 'badge-gift' : 'badge-loan'}">
            ${f.status === 'paid' ? 'Paid' : 'Due'}
          </span>
        </td>
        <td><code>${f.payhub_charge_id || (f.status === 'due' ? 'Pending' : 'Cash')}</code></td>
        <td>
          ${f.status === 'due' ? `
            <button class="btn btn-primary btn-sm ${canEdit ? '' : 'btn-locked'}" ${canEdit ? '' : 'disabled title="Only Secretary can enter"'} onclick="app.payFine('${f.id}')">
              <span>⚡</span> <span>Lefa</span>
            </button>
          ` : `
            <span style="color:#059669; font-weight:600; font-size:12px;">✓ Paid</span>
          `}
        </td>
      </tr>
    `).join('');
  }

  // 8. Render SF Cashbook (All SF Cash-In & Cash-Out, Running Balance)
  function renderSfCashbookView(state) {
    const tbody = document.getElementById('sfCashbookTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.sf_cashbook.map(c => `
      <tr>
        <td>${c.date}</td>
        <td><strong>${c.description}</strong></td>
        <td style="color:#059669; font-weight:600;">${c.cash_in > 0 ? '+M ' + parseFloat(c.cash_in).toFixed(2) : '-'}</td>
        <td style="color:#dc2626; font-weight:600;">${c.cash_out > 0 ? '-M ' + parseFloat(c.cash_out).toFixed(2) : '-'}</td>
        <td style="font-weight:800; color:var(--text-main);">M ${parseFloat(c.balance).toFixed(2)}</td>
        <td><code>${c.payhub_ref || '-'}</code></td>
      </tr>
    `).join('');
  }

  // 9. Render Main Fund (MF) Cashbook (All MF Cash-In & Cash-Out, Running Balance)
  function renderMfCashbookView(state) {
    const tbody = document.getElementById('mfCashbookTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.mf_cashbook.map(c => `
      <tr>
        <td>${c.date}</td>
        <td><strong>${c.description}</strong></td>
        <td><span class="badge-approved-50">${c.category || 'General'}</span></td>
        <td style="color:#059669; font-weight:600;">${c.cash_in > 0 ? '+M ' + parseFloat(c.cash_in).toFixed(2) : '-'}</td>
        <td style="color:#dc2626; font-weight:600;">${c.cash_out > 0 ? '-M ' + parseFloat(c.cash_out).toFixed(2) : '-'}</td>
        <td style="font-weight:800; color:var(--text-main);">M ${parseFloat(c.balance).toFixed(2)}</td>
        <td><code>${c.payhub_ref || '-'}</code></td>
      </tr>
    `).join('');
  }

  // 10. Render Bank / Mobile Money Account Cashbook
  function renderBankCashbookView(state) {
    const tbody = document.getElementById('bankCashbookTableTbody');
    if (!tbody) return;

    tbody.innerHTML = state.bank_cashbook.map(c => `
      <tr>
        <td>${c.date}</td>
        <td><strong>${c.description}</strong></td>
        <td><span class="badge-loan">${c.channel}</span></td>
        <td style="color:#059669; font-weight:600;">${c.in_amount > 0 ? '+M ' + parseFloat(c.in_amount).toFixed(2) : '-'}</td>
        <td style="color:#dc2626; font-weight:600;">${c.out_amount > 0 ? '-M ' + parseFloat(c.out_amount).toFixed(2) : '-'}</td>
        <td style="font-weight:800; color:var(--text-main);">M ${parseFloat(c.balance).toFixed(2)}</td>
        <td><code>${c.payhub_id || '-'}</code></td>
      </tr>
    `).join('');
  }

  // 11. Render Auto-log of Meeting Entries (Uneditable, Shows: Time + Who + What + Step number)
  function renderAutoLogView(state) {
    const container = document.getElementById('autoLogContainer');
    if (!container) return;

    container.innerHTML = state.auto_log.map(item => `
      <div class="autolog-row">
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="autolog-time">${item.time}</span>
          <div>
            <div style="font-weight:600; color:var(--text-main);">${item.action}</div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
              Author: <strong>${item.author}</strong>
            </div>
          </div>
        </div>
        <div class="autolog-step">Step ${item.step}</div>
      </div>
    `).join('');
  }

  // 12. Render Dashboard (Matlotlo)
  function renderDashboard(state, metrics) {
    const { group, members, savings_ledger, loans } = state;

    document.getElementById('heroGroupName').textContent = group.name;
    document.getElementById('heroVillage').textContent = group.village;
    document.getElementById('heroMeeting').textContent = `${group.meeting_day} ${group.meeting_time || '14:00'}`;
    document.getElementById('heroCycle').textContent = `Potoloho ${group.cycle_number} • Beke ${group.current_week}/${group.total_cycle_weeks}`;
    document.getElementById('heroShareValue').textContent = `M ${group.share_value} / Share`;

    document.getElementById('progWeek').textContent = group.current_week;
    document.getElementById('progTotalWeeks').textContent = group.total_cycle_weeks;
    const pct = Math.min(100, Math.round((group.current_week / group.total_cycle_weeks) * 100));
    document.getElementById('progPercent').textContent = `${pct}%`;
    document.getElementById('progBar').style.width = `${pct}%`;

    document.getElementById('statTotalSavings').textContent = PayHub.formatM(metrics.totalSavings);
    const totalShares = (savings_ledger || []).reduce((sum, s) => sum + (s.shares || 0), 0);
    document.getElementById('statSavingsShares').textContent = `${totalShares} shares bought`;

    document.getElementById('statCashInBox').textContent = PayHub.formatM(metrics.cashInBox);
    document.getElementById('statActiveDebt').textContent = PayHub.formatM(metrics.totalOutstandingDebt);
    document.getElementById('statActiveLoanCount').textContent = `${metrics.activeLoanCount} active loans`;
    document.getElementById('statTotalProfit').textContent = PayHub.formatM(metrics.totalProfitPool);

    // Dashboard Members table
    const tbody = document.getElementById('dashboardMembersTbody');
    if (tbody) {
      tbody.innerHTML = members.map(m => {
        const memberLoans = loans.filter(l => l.member_id === m.id && l.status === 'active');
        const hasActiveLoan = memberLoans.length > 0;
        return `
          <tr>
            <td><strong>${m.name}</strong></td>
            <td><span class="badge-approved-50">${m.roleDisplay || m.role}</span></td>
            <td>${m.phone || m.mpesa_number}</td>
            <td style="color:#059669; font-weight:700;">M 350.00</td>
            <td>
              <span class="${hasActiveLoan ? 'badge-loan' : 'badge-gift'}">
                ${hasActiveLoan ? 'Active Loan (M ' + memberLoans[0].principal + ')' : 'No Debt'}
              </span>
            </td>
            <td>
              <button class="btn btn-outline btn-sm" onclick="app.switchView('meeting')">
                Bona Kopanong →
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  // 13. Render Loans View
  function renderLoansView(state) {
    const container = document.getElementById('loansListContainer');
    if (!container) return;

    const filtered = state.loans.filter(l => {
      if (activeLoanTab === 'active') return l.status === 'active';
      if (activeLoanTab === 'pending') return l.status === 'pending';
      if (activeLoanTab === 'repaid') return l.status === 'repaid';
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">Ha ho likoloto karolong ena (No loans in this tab).</div>`;
      return;
    }

    container.innerHTML = filtered.map(l => {
      const remaining = Math.max(0, l.total_repayable - l.amount_repaid);
      return `
        <div class="card" style="margin-bottom:12px; border-left:4px solid var(--accent);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
            <div>
              <strong style="font-size:16px;">${l.member_name}</strong>
              <div style="font-size:13px; color:var(--text-muted); margin-top:2px;">Lebaka: ${l.purpose}</div>
            </div>
            <div>
              <span class="${l.status === 'repaid' ? 'badge-gift' : 'badge-loan'}">${l.status.toUpperCase()}</span>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin-top:12px; background:#f8fafc; padding:10px; border-radius:var(--radius-sm);">
            <div><span style="font-size:11px; color:var(--text-muted);">Principal:</span><div style="font-weight:700;">M ${parseFloat(l.principal).toFixed(2)}</div></div>
            <div><span style="font-size:11px; color:var(--text-muted);">Tsoala (10%):</span><div style="font-weight:700; color:var(--secondary);">+M ${parseFloat(l.interest_amount).toFixed(2)}</div></div>
            <div><span style="font-size:11px; color:var(--text-muted);">Total Repayable:</span><div style="font-weight:700;">M ${parseFloat(l.total_repayable).toFixed(2)}</div></div>
            <div><span style="font-size:11px; color:var(--text-muted);">Remaining Debt:</span><div style="font-weight:800; color:#dc2626;">M ${remaining.toFixed(2)}</div></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function setLoanTab(tabName) {
    activeLoanTab = tabName;
    ['btnLoanTabActive', 'btnLoanTabPending', 'btnLoanTabRepaid'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) {
        const matches = id.toLowerCase().includes(tabName);
        btn.className = matches ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline';
      }
    });
    const state = Storage.load();
    renderLoansView(state);
  }

  // 14. Render Share-Out View
  function renderShareOutView(state) {
    const calc = SILC.calculateShareOut(state.members, state.savings_ledger, state.loans);
    document.getElementById('soTotalSavings').textContent = PayHub.formatM(calc.totalGroupSavings);
    document.getElementById('soTotalProfit').textContent = `+ ${PayHub.formatM(calc.totalProfit)}`;
    document.getElementById('soProfitRate').textContent = `+${calc.profitPercentage}%`;
    document.getElementById('soTotalPayout').textContent = PayHub.formatM(calc.totalNetPayout);

    const tbody = document.getElementById('shareoutTbody');
    if (!tbody) return;

    tbody.innerHTML = calc.distributions.map(d => `
      <tr>
        <td><strong>${d.member_name}</strong></td>
        <td>${d.mpesa_number}</td>
        <td>M ${d.savings.toFixed(2)}</td>
        <td style="color:#059669;">+M ${d.profitShare.toFixed(2)}</td>
        <td style="color:#dc2626;">${d.unpaidDebt > 0 ? '-M ' + d.unpaidDebt.toFixed(2) : 'M 0.00'}</td>
        <td style="font-weight:800; font-size:15px; color:var(--primary);">M ${d.netPayout.toFixed(2)}</td>
        <td><span class="badge-gift">Ready</span></td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="app.executeShareOutForMember('${d.member_id}', ${d.netPayout}, '${d.member_name}', '${d.mpesa_number}')">
            <span>⚡</span> <span>Phafa</span>
          </button>
        </td>
      </tr>
    `).join('');
  }

  // 15. Render PayHub Transactions
  async function renderPayHubLedger() {
    try {
      const txns = await PayHub.getTransactions(null, 30);
      const analytics = await PayHub.getAnalytics();

      if (analytics) {
        document.getElementById('payhubGrossVolume').textContent = PayHub.formatM((analytics.gross_volume_cents || 0) / 100);
        document.getElementById('payhubNetVolume').textContent = PayHub.formatM((analytics.net_volume_cents || 0) / 100);
        document.getElementById('payhubChargeCount').textContent = analytics.successful_charges || txns.length;
        document.getElementById('payhubFees').textContent = PayHub.formatM((analytics.fees_collected_cents || 0) / 100);
      }

      const tbody = document.getElementById('payhubLedgerTbody');
      if (tbody) {
        if (txns.length === 0) {
          tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">No PayHub transactions yet.</td></tr>`;
        } else {
          tbody.innerHTML = txns.map(t => `
            <tr>
              <td><code>${t.id}</code></td>
              <td><span class="badge-approved-50">${t.type}</span></td>
              <td>${t.customer_name || t.customer_id}</td>
              <td style="font-weight:700;">M ${(t.amount / 100).toFixed(2)}</td>
              <td style="color:#059669;">M ${(t.net / 100).toFixed(2)}</td>
              <td>${t.description}</td>
              <td style="font-size:11px; color:var(--text-muted);">${t.created_at ? t.created_at.substring(0, 16) : '-'}</td>
            </tr>
          `).join('');
        }
      }
    } catch (e) {
      console.warn('PayHub ledger query error:', e);
    }
  }

  return {
    showToast,
    showReceipt,
    renderHeader,
    renderTopProgressBar,
    renderMeetingView,
    renderRegisterView,
    renderSfLedgerView,
    renderSavingsLedgerView,
    renderSfPayoutLedgerView,
    renderFinesLedgerView,
    renderSfCashbookView,
    renderMfCashbookView,
    renderBankCashbookView,
    renderAutoLogView,
    renderDashboard,
    renderLoansView,
    setLoanTab,
    renderShareOutView,
    renderPayHubLedger,
  };
})();
