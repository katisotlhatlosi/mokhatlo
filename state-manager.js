// Mokhatlo SILC - Digital Record-Keeping Book State Manager
// 10-Tab Paper Book Model, Secretary-Only Editing with PIN Auth,
// Auto-Filled Cashbooks (Tabs 7-9), and Immutable Audit Log (Tab 10).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const EventEmitter = require('events');

const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'mokhatlo-state.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function hashPin(pin) {
  return crypto.createHash('sha256').update(`mokhatlo_salt_2026:${String(pin)}`).digest('hex');
}

function todayDateStr() {
  return new Date().toISOString().split('T')[0];
}

function toDateOnly(val) {
  if (!val) return todayDateStr();
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  return todayDateStr();
}

function addMonthsYYYYMMDD(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonthIndex = (m - 1) + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  const mm = String(normalizedMonth + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

function assertValidDate(dateStr, label = 'Date') {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) {
    throw new Error(`${label} is required in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (isNaN(parsed.getTime())) {
    throw new Error(`${label} is invalid.`);
  }
  return String(dateStr).trim();
}

function assertValidMethod(method, label = 'Payment method (Cash or Account)') {
  if (method !== 'Cash' && method !== 'Account') {
    throw new Error(`${label} is required: you must choose Cash or Account.`);
  }
  return method;
}

function assertPositiveAmount(amount, label = 'Amount') {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`${label} must be greater than M 0.00.`);
  }
  return round2(num);
}

function assertNonNegativeAmount(amount, label = 'Amount') {
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${label} cannot be negative.`);
  }
  return round2(num);
}

function assertLoanDueDateWithin3Months(dateDisbursed, dueDate) {
  const dDisb = assertValidDate(dateDisbursed, 'Date disbursed');
  const dDue = assertValidDate(dueDate, 'Due date');
  if (dDue < dDisb) {
    throw new Error('Due date cannot be earlier than the disbursed date.');
  }
  const maxDue = addMonthsYYYYMMDD(dDisb, 3);
  if (dDue > maxDue) {
    throw new Error(`Due date cannot exceed 3 months from disbursed date (max allowed: ${maxDue}).`);
  }
  return { dateDisbursed: dDisb, dueDate: dDue, maxDue };
}

function formatM(n) {
  return `M ${round2(n).toFixed(2)}`;
}

function getDefaultMembers() {
  return [
    {
      id: 'mem_01',
      name: 'Puleng Sekhonyana',
      phone: '+266 5812 3456',
      mpesa_number: '5812 3456',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: false,
      role: 'Chairperson',
      email: 'puleng.sekhonyana@mokhatlo.ls',
      payhub_customer_id: 'cus_puleng_sekhonyana',
    },
    {
      id: 'mem_02',
      name: 'Thabo Mofokeng',
      phone: '+266 5923 4567',
      mpesa_number: '5923 4567',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: true,
      role: 'Secretary',
      email: 'thabo.mofokeng@mokhatlo.ls',
      payhub_customer_id: 'cus_thabo_mofokeng',
    },
    {
      id: 'mem_03',
      name: '’Mamohlomi Bereng',
      phone: '+266 6234 5678',
      mpesa_number: '6234 5678',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: false,
      role: 'Treasurer',
      email: 'mamohlomi.bereng@mokhatlo.ls',
      payhub_customer_id: 'cus_mamohlomi_bereng',
    },
    {
      id: 'mem_04',
      name: 'Tšeliso Molapo',
      phone: '+266 6345 6789',
      mpesa_number: '6345 6789',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: false,
      role: 'Keyholder',
      email: 'tseliso.molapo@mokhatlo.ls',
      payhub_customer_id: 'cus_tseliso_molapo',
    },
    {
      id: 'mem_05',
      name: 'Lineo Lerotholi',
      phone: '+266 5789 0123',
      mpesa_number: '5789 0123',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: false,
      role: 'Member',
      email: 'lineo.lerotholi@mokhatlo.ls',
      payhub_customer_id: 'cus_lineo_lerotholi',
    },
    {
      id: 'mem_06',
      name: 'Keketso Ramabanta',
      phone: '+266 5890 1234',
      mpesa_number: '5890 1234',
      join_date: '2026-09-01',
      status: 'Active',
      is_secretary: false,
      role: 'Member',
      email: 'keketso.ramabanta@mokhatlo.ls',
      payhub_customer_id: 'cus_keketso_ramabanta',
    },
  ];
}

function getDefaultV3State() {
  return {
    version: 3,
    last_updated: new Date().toISOString(),
    group: {
      id: 'grp_ha_abia_tsoelopele',
      name: 'Mokhatlo oa Tsoelopele',
      village: 'Ha-Abia, Maseru',
      meeting_day: 'Sontaha (Sunday)',
      meeting_time: '14:00',
      share_value: 50,
      interest_rate: 0.1,
      social_fund_fee: 10,
      created_at: '2026-09-01T10:00:00Z',
    },
    auth: {
      secretary_pin_hash: hashPin('1234'),
      chairperson_pin_hash: hashPin('2468'),
    },
    members: getDefaultMembers(),
    sf_ledger: [],
    savings_ledger: [],
    sf_payout_ledger: [],
    fines_due_ledger: [],
    loans: [],
    audit_log: [],
    meeting: { active: false, date: null, started_at: null, ended_at: null },
  };
}

function migrateV2ToV3(v2) {
  const membersRaw = Array.isArray(v2.members) && v2.members.length > 0 ? v2.members : getDefaultMembers();
  let secretaryAssigned = false;
  const members = membersRaw.map((m) => {
    const wantsSecretary = !secretaryAssigned && (m.is_secretary === true || m.role === 'Secretary');
    if (wantsSecretary) secretaryAssigned = true;
    return {
      id: m.id,
      name: m.name,
      phone: m.phone || (m.mpesa_number ? `+266 ${m.mpesa_number}` : ''),
      mpesa_number: m.mpesa_number || '',
      join_date: toDateOnly(m.join_date || m.joined_at || '2026-09-01'),
      status: m.status === 'Inactive' ? 'Inactive' : 'Active',
      is_secretary: wantsSecretary,
      role: wantsSecretary ? 'Secretary' : (m.role && m.role !== 'Secretary' ? m.role : 'Member'),
      email: m.email || '',
      payhub_customer_id: m.payhub_customer_id || '',
    };
  });

  if (!secretaryAssigned && members.length > 0) {
    members[0].is_secretary = true;
    members[0].role = 'Secretary';
  }

  // Migrate Tab 2: SF Ledger (keep contributions & paybacks; negative payouts already live in Tab 4)
  const sfLedger = (Array.isArray(v2.sf_ledger) ? v2.sf_ledger : [])
    .filter((entry) => Number(entry.amount) > 0 && !String(entry.type || '').toLowerCase().includes('payout'))
    .map((entry) => ({
      id: entry.id,
      member_id: entry.member_id,
      member_name: entry.member_name,
      date: toDateOnly(entry.date),
      amount: round2(entry.amount),
      method: entry.method === 'Account' ? 'Account' : 'Cash',
      notes: entry.notes || entry.type || 'SF Contribution',
      created_at: entry.created_at || `${toDateOnly(entry.date)}T14:00:00Z`,
      updated_at: entry.updated_at || `${toDateOnly(entry.date)}T14:00:00Z`,
    }));

  // Migrate Tab 3: Savings
  const savingsLedger = (Array.isArray(v2.savings_ledger) ? v2.savings_ledger : []).map((entry) => ({
    id: entry.id,
    member_id: entry.member_id,
    member_name: entry.member_name,
    date: toDateOnly(entry.date || entry.created_at),
    amount: round2(entry.amount),
    method: entry.method === 'Account' ? 'Account' : 'Cash',
    shares: entry.shares || null,
    notes: entry.notes || '',
    created_at: entry.created_at || `${toDateOnly(entry.date)}T14:30:00Z`,
    updated_at: entry.updated_at || `${toDateOnly(entry.date)}T14:30:00Z`,
  }));

  // Migrate Tab 4: SF Payout Book (Gift or Grant)
  const sfPayoutLedger = (Array.isArray(v2.sf_payout_ledger) ? v2.sf_payout_ledger : []).map((entry) => ({
    id: entry.id,
    member_id: entry.member_id,
    member_name: entry.member_name,
    date: toDateOnly(entry.date),
    reason: entry.reason || entry.purpose || 'Social Fund payout',
    amount: round2(entry.amount),
    payout_type: entry.payout_type === 'Gift' || entry.type === 'Gift' ? 'Gift' : 'Grant',
    method: entry.method === 'Account' ? 'Account' : 'Cash',
    created_at: entry.created_at || `${toDateOnly(entry.date)}T14:40:00Z`,
    updated_at: entry.updated_at || `${toDateOnly(entry.date)}T14:40:00Z`,
  }));

  // Migrate Tab 5: Fines Due Ledger
  const finesLedger = (Array.isArray(v2.fines_due_ledger) ? v2.fines_due_ledger : []).map((entry) => {
    const isPaid = entry.status === 'Paid' || entry.status === 'paid';
    const entryDate = toDateOnly(entry.date || entry.created_at);
    const paidDate = isPaid ? toDateOnly(entry.paid_date || entry.paid_at || entryDate) : null;
    return {
      id: entry.id,
      member_id: entry.member_id,
      member_name: entry.member_name,
      date: entryDate,
      fine_type: entry.fine_type || entry.reason || 'Meeting Fine',
      amount: round2(entry.amount),
      status: isPaid ? 'Paid' : 'Not Paid',
      method: isPaid ? (entry.method === 'Account' ? 'Account' : 'Cash') : null,
      paid_date: paidDate,
      created_at: entry.created_at || `${entryDate}T14:10:00Z`,
      updated_at: entry.updated_at || `${entryDate}T14:10:00Z`,
    };
  });

  // Migrate Tab 6: Loans Disbursement Ledger
  const bankPayhubIds = new Set(
    (Array.isArray(v2.bank_cashbook) ? v2.bank_cashbook : [])
      .map((b) => b.payhub_id)
      .filter(Boolean)
  );

  const loans = (Array.isArray(v2.loans) ? v2.loans : []).map((ln) => {
    const dateDisbursed = toDateOnly(ln.date_disbursed || ln.disbursed_date || ln.request_date);
    const dueDate = ln.due_date ? toDateOnly(ln.due_date) : addMonthsYYYYMMDD(dateDisbursed, 3);
    const outstanding = round2(ln.outstanding_amount ?? ln.principal ?? 0);
    const interest = round2(ln.interest_owed ?? ln.interest_amount ?? 0);
    const totalOutstanding = round2(outstanding + interest);
    const disbMethod = ln.method === 'Account' || bankPayhubIds.has(ln.payhub_payout_id) ? 'Account' : 'Cash';

    const repayments = (Array.isArray(ln.repayments) ? ln.repayments : []).map((rep, idx) => ({
      id: rep.id || `rep_${ln.id}_${idx + 1}`,
      date: toDateOnly(rep.date),
      amount: round2(rep.amount),
      method: rep.method === 'Account' || bankPayhubIds.has(rep.payhub_charge_id) ? 'Account' : 'Cash',
      notes: rep.notes || 'Loan repayment',
    }));

    const amountPaid = repayments.length > 0
      ? round2(repayments.reduce((sum, r) => sum + r.amount, 0))
      : round2(ln.amount_repaid || 0);
    const balance = round2(totalOutstanding - amountPaid);
    const latestRepayDate = repayments.length > 0 ? repayments[repayments.length - 1].date : dateDisbursed;

    return {
      id: ln.id,
      member_id: ln.member_id,
      member_name: ln.member_name,
      reason: ln.reason || ln.purpose || 'Member Loan',
      date_disbursed: dateDisbursed,
      due_date: dueDate,
      outstanding_amount: outstanding,
      interest_owed: interest,
      total_outstanding: totalOutstanding,
      amount_paid: amountPaid,
      balance,
      transaction_date: toDateOnly(ln.transaction_date || latestRepayDate),
      method: disbMethod,
      repayments,
      created_at: ln.created_at || ln.disbursed_date || `${dateDisbursed}T15:00:00Z`,
      updated_at: ln.updated_at || `${latestRepayDate}T15:00:00Z`,
    };
  });

  // Migrate historical auto_log -> audit_log
  const oldLogs = Array.isArray(v2.auto_log) ? v2.auto_log : [];
  const auditLog = oldLogs.map((l) => {
    const ts = l.created_at || new Date().toISOString();
    return {
      id: l.id || `log_${Date.now()}`,
      timestamp: ts,
      date: toDateOnly(ts),
      time: l.time || ts.substring(11, 16),
      tab: 'Legacy Log',
      action: 'Record',
      what_changed: l.action || 'Historical entry',
      old_value: '—',
      new_value: l.step_name || 'Historical record',
      who: l.author || 'Secretary (Thabo Mofokeng)',
    };
  });

  return {
    version: 3,
    last_updated: new Date().toISOString(),
    group: {
      id: v2.group?.id || 'grp_ha_abia_tsoelopele',
      name: v2.group?.name || 'Mokhatlo oa Tsoelopele',
      village: v2.group?.village || 'Ha-Abia, Maseru',
      meeting_day: v2.group?.meeting_day || 'Sontaha (Sunday)',
      meeting_time: v2.group?.meeting_time || '14:00',
      share_value: v2.group?.share_value || 50,
      interest_rate: v2.group?.interest_rate || 0.1,
      social_fund_fee: v2.group?.social_fund_fee || 10,
      created_at: v2.group?.created_at || '2026-09-01T10:00:00Z',
    },
    auth: {
      secretary_pin_hash: v2.auth?.secretary_pin_hash || hashPin('1234'),
      chairperson_pin_hash: v2.auth?.chairperson_pin_hash || hashPin('2468'),
    },
    members,
    sf_ledger: sfLedger,
    savings_ledger: savingsLedger,
    sf_payout_ledger: sfPayoutLedger,
    fines_due_ledger: finesLedger,
    loans,
    audit_log: auditLog,
    meeting: v2.meeting || { active: false, date: null, started_at: null, ended_at: null },
  };
}

// ==================== AUTO-FILLED CASHBOOK COMPUTATION (TABS 7, 8, 9) ====================

function computeCashbooks(state) {
  // TAB 7: SOCIAL FUND CASHBOOK
  // Auto-filled from Tab 2 (sf_ledger) and Tab 4 (sf_payout_ledger).
  // Rule: Only Cash transactions from SF Ledger go to Cash-In.
  // Only Cash payouts from SF Payout Book go to Cash-Out.
  // Account transactions from SF are also auto-recorded here with contrasting colour.


  const sfGroups = new Map();
  const addSfGroup = (date, method, kind, amount) => {
    const key = `${date}|${method}|${kind}`;
    if (!sfGroups.has(key)) sfGroups.set(key, { date, method, kind, amount: 0, count: 0 });
    const g = sfGroups.get(key);
    g.amount = round2(g.amount + round2(amount));
    g.count += 1;
  };
  (state.sf_ledger || []).forEach((e) => {
    const isRepay = /repay|payback|pay back/i.test(e.notes || '');
    addSfGroup(e.date, e.method, isRepay ? 'repay' : 'contrib', e.amount);
  });
  (state.sf_payout_ledger || []).forEach((p) => {
    addSfGroup(p.date, p.method, 'payout', p.amount);
  });
  const sfLabels = {
    contrib: ['Total SF Contributions', 'in', '2. SF Ledger'],
    repay: ['Total SF Repayments', 'in', '2. SF Ledger'],
    payout: ['Total SF Payouts', 'out', '4. SF Payout Book'],
  };
  const sfOrder = { contrib: 1, repay: 2, payout: 3 };
  const sfEvents = Array.from(sfGroups.values()).map((g) => ({
    id: `sfcb_${g.date}_${g.method}_${g.kind}`,
    source_tab: sfLabels[g.kind][2],
    date: g.date,
    sort_ts: `${g.date}T00:00:0${sfOrder[g.kind]}Z`,
    direction: sfLabels[g.kind][1],
    method: g.method,
    amount: g.amount,
    description: `${sfLabels[g.kind][0]} (${g.count} ${g.count === 1 ? 'entry' : 'entries'})`,
  }));
  sfEvents.sort((a, b) => a.date.localeCompare(b.date) || a.sort_ts.localeCompare(b.sort_ts));

  let sfCashBalance = 0;
  let sfAccountBalance = 0;
  let sfTotalCashIn = 0;
  let sfTotalCashOut = 0;
  let sfTotalAccountIn = 0;
  let sfTotalAccountOut = 0;

  const sfCashbook = sfEvents.map((ev) => {
    const isCash = ev.method === 'Cash';
    let cashIn = 0;
    let cashOut = 0;
    let accountIn = 0;
    let accountOut = 0;

    if (isCash) {
      if (ev.direction === 'in') {
        cashIn = ev.amount;
        sfTotalCashIn = round2(sfTotalCashIn + cashIn);
        sfCashBalance = round2(sfCashBalance + cashIn);
      } else {
        cashOut = ev.amount;
        sfTotalCashOut = round2(sfTotalCashOut + cashOut);
        sfCashBalance = round2(sfCashBalance - cashOut);
      }
    } else {
      if (ev.direction === 'in') {
        accountIn = ev.amount;
        sfTotalAccountIn = round2(sfTotalAccountIn + accountIn);
        sfAccountBalance = round2(sfAccountBalance + accountIn);
      } else {
        accountOut = ev.amount;
        sfTotalAccountOut = round2(sfTotalAccountOut + accountOut);
        sfAccountBalance = round2(sfAccountBalance - accountOut);
      }
    }

    return {
      id: ev.id,
      date: ev.date,
      description: ev.description,
      method: ev.method,
      direction: ev.direction,
      cash_in: cashIn,
      cash_out: cashOut,
      account_in: accountIn,
      account_out: accountOut,
      balance: sfCashBalance,
      account_balance: sfAccountBalance,
      source_tab: ev.source_tab,
    };
  });

  // TAB 8: MAIN FUND CASHBOOK
  // Daily Cash totals ONLY from:
  // - Savings made in Cash (Tab 3)
  // - Fines paid in Cash (Tab 5)
  // - Loan Repayments in Cash (Tab 6)
  // - Loan Disbursements in Cash (Tab 6 - Cash-Out)
  const mfByDate = new Map();
  const ensureMfDay = (d) => {
    if (!mfByDate.has(d)) {
      mfByDate.set(d, {
        savingsCount: 0, savingsCash: 0,
        finesCount: 0, finesCash: 0,
        repayCount: 0, repayCash: 0,
        disbCount: 0, disbCash: 0,
      });
    }
    return mfByDate.get(d);
  };

  (state.savings_ledger || []).forEach((s) => {
    if (s.method === 'Cash') {
      const day = ensureMfDay(s.date);
      day.savingsCount += 1;
      day.savingsCash = round2(day.savingsCash + round2(s.amount));
    }
  });

  (state.fines_due_ledger || []).forEach((f) => {
    if (f.status === 'Paid' && f.method === 'Cash') {
      const d = f.paid_date || f.date;
      const day = ensureMfDay(d);
      day.finesCount += 1;
      day.finesCash = round2(day.finesCash + round2(f.amount));
    }
  });

  (state.loans || []).forEach((ln) => {
    if (ln.method === 'Cash') {
      const day = ensureMfDay(ln.date_disbursed);
      day.disbCount += 1;
      day.disbCash = round2(day.disbCash + round2(ln.outstanding_amount));
    }
    (ln.repayments || []).forEach((rep) => {
      if (rep.method === 'Cash') {
        const day = ensureMfDay(rep.date);
        day.repayCount += 1;
        day.repayCash = round2(day.repayCash + round2(rep.amount));
      }
    });
  });

  const mfDates = Array.from(mfByDate.keys()).sort();
  const mfCashbook = [];
  let mfBalance = 0;
  let mfTotalIn = 0;
  let mfTotalOut = 0;

  mfDates.forEach((date) => {
    const d = mfByDate.get(date);
    if (d.savingsCash > 0) {
      mfTotalIn = round2(mfTotalIn + d.savingsCash);
      mfBalance = round2(mfBalance + d.savingsCash);
      mfCashbook.push({
        id: `mf_${date}_sav`,
        date,
        description: `Total Savings in Cash (${d.savingsCount} ${d.savingsCount === 1 ? 'entry' : 'entries'})`,
        category: 'Savings (Cash)',
        cash_in: d.savingsCash,
        cash_out: 0,
        balance: mfBalance,
      });
    }
    if (d.finesCash > 0) {
      mfTotalIn = round2(mfTotalIn + d.finesCash);
      mfBalance = round2(mfBalance + d.finesCash);
      mfCashbook.push({
        id: `mf_${date}_fin`,
        date,
        description: `Fines Paid in Cash (${d.finesCount} ${d.finesCount === 1 ? 'fine' : 'fines'})`,
        category: 'Fines (Cash)',
        cash_in: d.finesCash,
        cash_out: 0,
        balance: mfBalance,
      });
    }
    if (d.repayCash > 0) {
      mfTotalIn = round2(mfTotalIn + d.repayCash);
      mfBalance = round2(mfBalance + d.repayCash);
      mfCashbook.push({
        id: `mf_${date}_rep`,
        date,
        description: `Loan Repayments in Cash (${d.repayCount} ${d.repayCount === 1 ? 'payment' : 'payments'})`,
        category: 'Loan Repayment (Cash)',
        cash_in: d.repayCash,
        cash_out: 0,
        balance: mfBalance,
      });
    }
    if (d.disbCash > 0) {
      mfTotalOut = round2(mfTotalOut + d.disbCash);
      mfBalance = round2(mfBalance - d.disbCash);
      mfCashbook.push({
        id: `mf_${date}_disb`,
        date,
        description: `Loan Disbursements in Cash (${d.disbCount} ${d.disbCount === 1 ? 'loan' : 'loans'})`,
        category: 'Loan Disbursement (Cash)',
        cash_in: 0,
        cash_out: d.disbCash,
        balance: mfBalance,
      });
    }
  });

  // TAB 9: GROUP ACCOUNT CASHBOOK
  // Daily Account totals ONLY from:
  // - Savings via Account (Tab 3)
  // - Fines paid via Account (Tab 5)
  // - Loan Repayments via Account (Tab 6)
  // - Loan Disbursements via Account (Tab 6 - Cash-Out)
  // - SF Contributions via Account (Tab 2)
  // - SF Payouts via Account (Tab 4 - Cash-Out)
  const acctByDate = new Map();
  const ensureAcctDay = (d) => {
    if (!acctByDate.has(d)) {
      acctByDate.set(d, {
        savingsCount: 0, savingsAcct: 0,
        finesCount: 0, finesAcct: 0,
        repayCount: 0, repayAcct: 0,
        sfInCount: 0, sfInAcct: 0,
        disbCount: 0, disbAcct: 0,
        sfOutCount: 0, sfOutAcct: 0,
      });
    }
    return acctByDate.get(d);
  };

  (state.savings_ledger || []).forEach((s) => {
    if (s.method === 'Account') {
      const day = ensureAcctDay(s.date);
      day.savingsCount += 1;
      day.savingsAcct = round2(day.savingsAcct + round2(s.amount));
    }
  });

  (state.fines_due_ledger || []).forEach((f) => {
    if (f.status === 'Paid' && f.method === 'Account') {
      const d = f.paid_date || f.date;
      const day = ensureAcctDay(d);
      day.finesCount += 1;
      day.finesAcct = round2(day.finesAcct + round2(f.amount));
    }
  });

  (state.sf_ledger || []).forEach((e) => {
    if (e.method === 'Account') {
      const day = ensureAcctDay(e.date);
      day.sfInCount += 1;
      day.sfInAcct = round2(day.sfInAcct + round2(e.amount));
    }
  });

  (state.sf_payout_ledger || []).forEach((p) => {
    if (p.method === 'Account') {
      const day = ensureAcctDay(p.date);
      day.sfOutCount += 1;
      day.sfOutAcct = round2(day.sfOutAcct + round2(p.amount));
    }
  });

  (state.loans || []).forEach((ln) => {
    if (ln.method === 'Account') {
      const day = ensureAcctDay(ln.date_disbursed);
      day.disbCount += 1;
      day.disbAcct = round2(day.disbAcct + round2(ln.outstanding_amount));
    }
    (ln.repayments || []).forEach((rep) => {
      if (rep.method === 'Account') {
        const day = ensureAcctDay(rep.date);
        day.repayCount += 1;
        day.repayAcct = round2(day.repayAcct + round2(rep.amount));
      }
    });
  });

  const acctDates = Array.from(acctByDate.keys()).sort();
  const groupAccountCashbook = [];
  let acctBalance = 0;
  let acctTotalIn = 0;
  let acctTotalOut = 0;

  acctDates.forEach((date) => {
    const d = acctByDate.get(date);
    if (d.savingsAcct > 0) {
      acctTotalIn = round2(acctTotalIn + d.savingsAcct);
      acctBalance = round2(acctBalance + d.savingsAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_sav`,
        date,
        description: `Savings via Account (${d.savingsCount} ${d.savingsCount === 1 ? 'entry' : 'entries'})`,
        category: 'Savings (Account)',
        cash_in: d.savingsAcct,
        cash_out: 0,
        balance: acctBalance,
      });
    }
    if (d.sfInAcct > 0) {
      acctTotalIn = round2(acctTotalIn + d.sfInAcct);
      acctBalance = round2(acctBalance + d.sfInAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_sfin`,
        date,
        description: `SF Contributions via Account (${d.sfInCount} ${d.sfInCount === 1 ? 'entry' : 'entries'})`,
        category: 'SF Contribution (Account)',
        cash_in: d.sfInAcct,
        cash_out: 0,
        balance: acctBalance,
      });
    }
    if (d.finesAcct > 0) {
      acctTotalIn = round2(acctTotalIn + d.finesAcct);
      acctBalance = round2(acctBalance + d.finesAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_fin`,
        date,
        description: `Fines Paid via Account (${d.finesCount} ${d.finesCount === 1 ? 'fine' : 'fines'})`,
        category: 'Fines (Account)',
        cash_in: d.finesAcct,
        cash_out: 0,
        balance: acctBalance,
      });
    }
    if (d.repayAcct > 0) {
      acctTotalIn = round2(acctTotalIn + d.repayAcct);
      acctBalance = round2(acctBalance + d.repayAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_rep`,
        date,
        description: `Loan Repayments via Account (${d.repayCount} ${d.repayCount === 1 ? 'payment' : 'payments'})`,
        category: 'Loan Repayment (Account)',
        cash_in: d.repayAcct,
        cash_out: 0,
        balance: acctBalance,
      });
    }
    if (d.disbAcct > 0) {
      acctTotalOut = round2(acctTotalOut + d.disbAcct);
      acctBalance = round2(acctBalance - d.disbAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_disb`,
        date,
        description: `Loan Disbursements via Account (${d.disbCount} ${d.disbCount === 1 ? 'loan' : 'loans'})`,
        category: 'Loan Disbursement (Account)',
        cash_in: 0,
        cash_out: d.disbAcct,
        balance: acctBalance,
      });
    }
    if (d.sfOutAcct > 0) {
      acctTotalOut = round2(acctTotalOut + d.sfOutAcct);
      acctBalance = round2(acctBalance - d.sfOutAcct);
      groupAccountCashbook.push({
        id: `acct_${date}_sfout`,
        date,
        description: `SF Payouts via Account (${d.sfOutCount} ${d.sfOutCount === 1 ? 'payout' : 'payouts'})`,
        category: 'SF Payout (Account)',
        cash_in: 0,
        cash_out: d.sfOutAcct,
        balance: acctBalance,
      });
    }
  });

    // Manual records are separate from derived rows; source rows remain immutable.
    const manual = Array.isArray(state.manual_cashbook_entries) ? state.manual_cashbook_entries : [];
    const manualRow = (e) => ({
      id: e.id, date: e.date, description: e.description, method: e.method,
      direction: e.direction, cash_in: e.direction === 'in' ? e.amount : 0,
      cash_out: e.direction === 'out' ? e.amount : 0,
      account_in: e.method === 'Account' && e.direction === 'in' ? e.amount : 0,
      account_out: e.method === 'Account' && e.direction === 'out' ? e.amount : 0,
      note: e.note || '', manual: true, source_tab: 'Manual Entry',
    });
    const merge = (rows, book) => {
      const combined = [...rows.map(r => ({ ...r, manual: false })),
        ...manual.filter(e => e.book === book && (book !== 7 || e.method === 'Cash')).map(manualRow)];
      combined.sort((a, b) => a.date.localeCompare(b.date) ||
        Number(Boolean(a.manual)) - Number(Boolean(b.manual)) || a.id.localeCompare(b.id));
      let balance = 0, accountBalance = 0, incoming = 0, outgoing = 0;
      for (const r of combined) {
        // SF Account movements affect account balance, not physical cash balance.
        const isSfAccount = book === 7 && r.method === 'Account';
        const inc = isSfAccount ? (r.account_in || r.cash_in || 0) : r.cash_in || 0;
        const out = isSfAccount ? (r.account_out || r.cash_out || 0) : r.cash_out || 0;
        if (isSfAccount) {
          accountBalance = round2(accountBalance + inc - out);
          r.cash_in = 0; r.cash_out = 0;
          r.account_in = inc; r.account_out = out;
        } else {
          balance = round2(balance + inc - out);
          incoming = round2(incoming + inc); outgoing = round2(outgoing + out);
        }
        r.balance = balance;
        if (book === 7) r.account_balance = accountBalance;
      }
      return { rows: combined, balance, accountBalance, incoming, outgoing };
    };
    const sfMerged = merge(sfCashbook.filter(r => r.method === 'Cash'), 7);
    const mfMerged = merge(mfCashbook, 8);
    const acctMerged = merge(groupAccountCashbook, 9);
    // Account-side manual entries in SF book are reflected in the group account book.
    const sfAccountManual = manual.filter(e => e.book === 7 && e.method === 'Account');
    if (sfAccountManual.length) {
      const extras = sfAccountManual.map(e => ({ ...manualRow(e), id: `sf_account_${e.id}` }));
      const all = [...acctMerged.rows, ...extras].sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
      let balance = 0, incoming = 0, outgoing = 0;
      all.forEach(r => { incoming = round2(incoming + (r.cash_in || 0)); outgoing = round2(outgoing + (r.cash_out || 0)); balance = round2(balance + (r.cash_in || 0) - (r.cash_out || 0)); r.balance = balance; });
      acctMerged.rows = all; acctMerged.balance = balance; acctMerged.incoming = incoming; acctMerged.outgoing = outgoing;
    }
    return {
      sf_cashbook: sfMerged.rows,
      mf_cashbook: mfMerged.rows,
      group_account_cashbook: acctMerged.rows,
    totals: {
      sf_cash_in: sfMerged.incoming,
      sf_cash_out: sfMerged.outgoing,
      sf_cash_balance: sfMerged.balance,
      sf_account_in: round2(sfTotalAccountIn + sfAccountManual.filter(e => e.direction === 'in').reduce((n,e) => n + e.amount,0)),
      sf_account_out: round2(sfTotalAccountOut + sfAccountManual.filter(e => e.direction === 'out').reduce((n,e) => n + e.amount,0)),
      sf_account_balance: round2(sfAccountBalance + sfAccountManual.reduce((n,e) => n + (e.direction === 'in' ? e.amount : -e.amount), 0)),
      sf_total_pool: round2(sfMerged.balance + sfAccountBalance + sfAccountManual.reduce((n,e) => n + (e.direction === 'in' ? e.amount : -e.amount), 0)),
      mf_cash_in: mfMerged.incoming,
      mf_cash_out: mfMerged.outgoing,
      mf_cash_balance: mfMerged.balance,
      account_in: acctMerged.incoming,
      account_out: acctMerged.outgoing,
      account_balance: acctMerged.balance,
    },
  };
}

class StateManager extends EventEmitter {
  constructor() {
    super();
    this.sessions = new Map(); // token -> { type: 'secretary'|'member', memberId, memberName, createdAt }
    this.state = this.loadState();
  }

  loadState() {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 3) {
          if (!parsed.auth || !parsed.auth.secretary_pin_hash) {
            parsed.auth = { secretary_pin_hash: hashPin('1234') };
          }
          if (!parsed.auth.chairperson_pin_hash) parsed.auth.chairperson_pin_hash = hashPin('2468');
          if (!parsed.meeting) parsed.meeting = { active: false, date: null, started_at: null, ended_at: null };
          return parsed;
        }
        if (parsed && parsed.version === 2) {
          const migrated = migrateV2ToV3(parsed);
          this.saveToFile(migrated);
          return migrated;
        }
      }
    } catch (e) {
      console.error('[StateManager] Failed to read state file:', e.message);
    }
    const fresh = getDefaultV3State();
    this.saveToFile(fresh);
    return fresh;
  }

  saveToFile(stateToSave) {
    try {
      stateToSave.last_updated = new Date().toISOString();
      fs.writeFileSync(STATE_FILE, JSON.stringify(stateToSave, null, 2), 'utf8');
    } catch (e) {
      console.error('[StateManager] Failed to write state file:', e.message);
    }
  }

  emitUpdate() {
    this.emit('state_changed', this.getPublicState());
  }

  getPublicState() {
    const { auth, ...safeState } = this.state;
    return {
      ...safeState,
      cashbooks: computeCashbooks(this.state),
      meeting_obligations: this.getMeetingObligations(),
    };
  }

  getSecretaryMember() {
    return this.state.members.find((m) => m.is_secretary && m.status === 'Active')
      || this.state.members.find((m) => m.is_secretary)
      || null;
  }

  getChairpersonMember() {
    return this.state.members.find(m => m.role === 'Chairperson' && m.status === 'Active') || null;
  }

  getMeetingObligations() {
    const meeting = this.state.meeting || {};
    if (!meeting.active || !meeting.date) return [];
    const date = meeting.date;
    const fee = round2(this.state.group?.social_fund_fee || 0);
    return this.state.members.filter(m => m.status === 'Active').map(member => {
      const contributions = (this.state.sf_ledger || []).filter(e => e.member_id === member.id && e.date === date &&
        !/repay|payback|pay back/i.test(e.notes || '')).reduce((n,e) => n + round2(e.amount), 0);
      const sfOwed = Math.max(0, round2(fee - contributions));
      const finesOwed = round2((this.state.fines_due_ledger || []).filter(f => f.member_id === member.id && f.status !== 'Paid')
        .reduce((n,f) => n + round2(f.amount), 0));
      const loansOwed = round2((this.state.loans || []).filter(l => l.member_id === member.id)
        .reduce((n,l) => n + Math.max(0, round2(l.balance)), 0));
      return { member_id: member.id, member_name: member.name, sf_due: sfOwed,
        fines_due: finesOwed, loans_due: loansOwed, total_due: round2(sfOwed + finesOwed + loansOwed) };
    });
  }

  loginChairperson(pin) {
    const chair = this.getChairpersonMember();
    if (!chair) throw new Error('No active Chairperson is assigned in Register.');
    if (!pin || hashPin(String(pin).trim()) !== this.state.auth.chairperson_pin_hash) {
      throw new Error('Invalid Chairperson PIN.');
    }
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, { type: 'chairperson', memberId: chair.id, memberName: chair.name, createdAt: new Date().toISOString() });
    return { token, session: this.getSession(token) };
  }
  assertChairperson(token) {
    const sess = this.getSession(token);
    if (!sess.authenticated || sess.role !== 'chairperson') throw new Error('Chairperson PIN required.');
    return sess;
  }
  changeChairpersonPin(token, currentPin, newPin) {
    const sess = this.assertChairperson(token);
    if (!currentPin || hashPin(String(currentPin).trim()) !== this.state.auth.chairperson_pin_hash) throw new Error('Current Chairperson PIN is incorrect.');
    if (String(newPin || '').trim().length < 4) throw new Error('New PIN must contain at least 4 characters.');
    this.state.auth.chairperson_pin_hash = hashPin(String(newPin).trim());
    this.addAuditLog({ tab: 'Meeting Controls', action: 'Security', whatChanged: 'Chairperson PIN changed',
      oldValue: '****', newValue: '****', who: `${sess.memberName} (Chairperson)` });
    this.saveToFile(this.state); this.emitUpdate();
  }
  createMeetingRecord(meeting, chairName) {
    return {
      id: `meeting_${crypto.randomBytes(12).toString('hex')}`,
      date: meeting.date, started_at: meeting.started_at, ended_at: null,
      chairperson: chairName, status: 'Open', attendance: {},
      minutes: '', decisions: '', actions: [],
      opening_obligations: this.getMeetingObligations(), closing_obligations: null,
      updated_at: new Date().toISOString(),
    };
  }
  saveMeetingRecord(token, payload = {}) {
    const sess = this.assertSecretary(token);
    const record = (this.state.meeting_records || []).find(r => r.id === this.state.meeting?.record_id);
    if (!record || record.status !== 'Open') throw new Error('No editable meeting record.');
    const members = new Set(this.state.members.map(m => m.id));
    const attendance = {};
    for (const [id, status] of Object.entries(payload.attendance || {})) {
      if (!members.has(id) || !['Present', 'Absent', 'Excused'].includes(status)) throw new Error('Invalid attendance entry.');
      attendance[id] = status;
    }
    const cleanText = (value, max) => {
      if (typeof value !== 'string' || value.length > max) throw new Error('Meeting text is invalid or too long.');
      return value.trim();
    };
    if (!Array.isArray(payload.actions) || payload.actions.length > 100) throw new Error('Invalid action items.');
    const actions = payload.actions.map(a => {
      const task = cleanText(a.task, 500);
      if (!task) throw new Error('Action task cannot be empty.');
      const responsible_member_id = String(a.responsible_member_id || '');
      if (responsible_member_id && !members.has(responsible_member_id)) throw new Error('Invalid responsible member.');
      const due_date = a.due_date ? assertValidDate(a.due_date, 'Action deadline') : '';
      return { id: String(a.id || `act_${crypto.randomBytes(6).toString('hex')}`), task,
        responsible_member_id, due_date, status: a.status === 'Done' ? 'Done' : 'Open' };
    });
    record.attendance = attendance;
    record.minutes = cleanText(payload.minutes, 20000);
    record.decisions = cleanText(payload.decisions, 20000);
    record.actions = actions;
    record.updated_at = new Date().toISOString();
    this.addAuditLog({ tab: 'Meeting Records', action: 'Edit', whatChanged: `Updated meeting record ${record.date}`,
      oldValue: 'Previous meeting notes', newValue: 'Attendance, minutes, decisions and actions saved', who: `${sess.memberName} (Secretary)` });
    this.saveToFile(this.state); this.emitUpdate(); return record;
  }
  startMeeting(token, date) {
    const sess = this.assertChairperson(token);
    if (this.state.meeting?.active) throw new Error('A meeting is already active.');
    const meetingDate = assertValidDate(date, 'Meeting date');
    this.state.meeting = { active: true, date: meetingDate, started_at: new Date().toISOString(), ended_at: null };
    if (!Array.isArray(this.state.meeting_records)) this.state.meeting_records = [];
    const record = this.createMeetingRecord(this.state.meeting, sess.memberName);
    this.state.meeting.record_id = record.id;
    this.state.meeting_records.unshift(record);
    this.addAuditLog({ tab: 'Meeting Controls', action: 'Start', whatChanged: `Meeting started: ${meetingDate}`,
      oldValue: 'Closed', newValue: 'Open', who: `${sess.memberName} (Chairperson)` });
    this.saveToFile(this.state); this.emitUpdate(); return this.state.meeting;
  }
  endMeeting(token) {
    const sess = this.assertChairperson(token);
    if (!this.state.meeting?.active) throw new Error('No active meeting to close.');
    const record = (this.state.meeting_records || []).find(r => r.id === this.state.meeting.record_id);
    if (record) { record.closing_obligations = this.getMeetingObligations(); record.ended_at = new Date().toISOString(); record.status = 'Closed'; record.updated_at = record.ended_at; }
    this.state.meeting = { ...this.state.meeting, active: false, ended_at: record?.ended_at || new Date().toISOString() };
    this.addAuditLog({ tab: 'Meeting Controls', action: 'End', whatChanged: `Meeting ended: ${this.state.meeting.date}`,
      oldValue: 'Open', newValue: 'Closed', who: `${sess.memberName} (Chairperson)` });
    this.saveToFile(this.state); this.emitUpdate(); return this.state.meeting;
  }

  // ==================== AUTH & SESSIONS ====================

  getSession(token) {
    if (!token) return { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
    const sess = this.sessions.get(token);
    if (!sess) return { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };

    if (sess.type === 'chairperson') {
      const chair = this.getChairpersonMember();
      if (!chair || chair.id !== sess.memberId) {
        this.sessions.delete(token);
        return { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
      }
      return { authenticated: true, role: 'chairperson', memberId: chair.id, memberName: chair.name };
    }

    if (sess.type === 'secretary') {
      const currentSec = this.getSecretaryMember();
      if (!currentSec || currentSec.id !== sess.memberId) {
        this.sessions.delete(token);
        return { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
      }
      return {
        authenticated: true,
        role: 'secretary',
        memberId: currentSec.id,
        memberName: currentSec.name,
      };
    }

    const member = this.state.members.find((m) => m.id === sess.memberId);
    return {
      authenticated: true,
      role: 'view_only',
      memberId: sess.memberId,
      memberName: member ? member.name : sess.memberName,
    };
  }

  loginSecretary(pin) {
    const sec = this.getSecretaryMember();
    if (!sec) {
      throw new Error('No active Secretary is assigned in Register.');
    }
    if (!pin || hashPin(String(pin).trim()) !== this.state.auth.secretary_pin_hash) {
      throw new Error('Invalid Secretary PIN. Please try again.');
    }
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, {
      type: 'secretary',
      memberId: sec.id,
      memberName: sec.name,
      createdAt: new Date().toISOString(),
    });
    return {
      token,
      session: {
        authenticated: true,
        role: 'secretary',
        memberId: sec.id,
        memberName: sec.name,
      },
    };
  }

  loginMember(identifier) {
    const q = String(identifier || '').trim().toLowerCase();
    if (!q) {
      throw new Error('Please enter or select your name or phone number.');
    }
    const normalizedPhone = q.replace(/[\s\-()]/g, '');
    const member = this.state.members.find((m) => {
      const nameMatch = m.name.toLowerCase() === q || m.name.toLowerCase().includes(q);
      const phoneClean = String(m.phone || '').toLowerCase().replace(/[\s\-()]/g, '');
      const mpesaClean = String(m.mpesa_number || '').toLowerCase().replace(/[\s\-()]/g, '');
      const phoneMatch = normalizedPhone.length >= 4 && (phoneClean.includes(normalizedPhone) || mpesaClean.includes(normalizedPhone));
      return nameMatch || phoneMatch || m.id === identifier;
    });

    if (!member) {
      throw new Error('Member not found in Register. Check your name or phone number.');
    }

    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, {
      type: 'member',
      memberId: member.id,
      memberName: member.name,
      createdAt: new Date().toISOString(),
    });

    return {
      token,
      session: {
        authenticated: true,
        role: 'view_only',
        memberId: member.id,
        memberName: member.name,
      },
    };
  }

  logout(token) {
    if (token) this.sessions.delete(token);
  }

  changeSecretaryPin(token, currentPin, newPin) {
    const sess = this.assertSecretary(token, true);
    if (!currentPin || hashPin(String(currentPin).trim()) !== this.state.auth.secretary_pin_hash) {
      throw new Error('Current Secretary PIN is incorrect.');
    }
    const nextPin = String(newPin || '').trim();
    if (nextPin.length < 4) {
      throw new Error('New PIN must be at least 4 characters.');
    }
    this.state.auth.secretary_pin_hash = hashPin(nextPin);
    this.addAuditLog({
      tab: '1. Register',
      action: 'Security',
      whatChanged: 'Updated Secretary PIN',
      oldValue: '****',
      newValue: '**** (updated)',
      who: `${sess.memberName} (Secretary)`,
    });
    this.saveToFile(this.state);
    this.emitUpdate();
  }

  assertSecretary(token, allowClosed = false) {
    const sess = this.getSession(token);
    if (!sess.authenticated || sess.role !== 'secretary') {
      throw new Error('View Only - Secretary can edit. Please log in with the Secretary PIN.');
    }
    if (!allowClosed && !this.state.meeting?.active) throw new Error('Meeting closed - Chairperson must start a meeting before editing.');
    return sess;
  }

  // ==================== TAB 10: AUDIT LOG ====================

  addAuditLog({ tab, action, whatChanged, oldValue, newValue, who }) {
    const now = new Date();
    const entry = {
      id: `log_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().substring(0, 8),
      tab,
      action,
      what_changed: whatChanged,
      old_value: oldValue || '—',
      new_value: newValue || '—',
      who,
    };
    this.state.audit_log.unshift(entry);
    return entry;
  }

    // ==================== MANUAL CASHBOOK ENTRIES ====================
    validateManualEntry(book, payload) {
      const bookNum = Number(book);
      if (![7, 8, 9].includes(bookNum)) throw new Error('Invalid cashbook.');
      const date = assertValidDate(payload.date, 'Entry date');
      const description = String(payload.description || '').trim();
      if (!description) throw new Error('Description is required.');
      const method = assertValidMethod(payload.method);
      if ((bookNum === 7 || bookNum === 8) && method !== 'Cash') throw new Error('SF and Main Fund cashbooks require Cash.');
      if (bookNum === 9 && method !== 'Account') throw new Error('Group Account cashbook requires Account.');
      if (!['in', 'out'].includes(payload.direction)) throw new Error('Choose Cash-In or Cash-Out.');
      const amount = assertPositiveAmount(payload.amount);
      return { book: bookNum, date, description, method, direction: payload.direction,
        amount, note: String(payload.note || '').trim() };
    }
    addManualEntry(token, book, payload) {
      const sess = this.assertSecretary(token);
      const entry = { id: `manual_${crypto.randomBytes(8).toString('hex')}`,
        ...this.validateManualEntry(book, payload), created_at: new Date().toISOString() };
      if (!Array.isArray(this.state.manual_cashbook_entries)) this.state.manual_cashbook_entries = [];
      this.state.manual_cashbook_entries.push(entry);
      this.addAuditLog({ tab: `${entry.book}. ${entry.book === 7 ? 'SF Cashbook' : entry.book === 8 ? 'Main Fund Cashbook' : 'Group Account Cashbook'}`,
        action: 'Add', whatChanged: `Added manual entry: ${entry.description}`, oldValue: '—',
        newValue: `${entry.date} | ${entry.method} | ${entry.direction} | ${formatM(entry.amount)} | ${entry.note}`,
        who: `${sess.memberName} (Secretary)` });
      this.saveToFile(this.state); this.emitUpdate(); return entry;
    }
    updateManualEntry(token, book, id, payload) {
      const sess = this.assertSecretary(token);
      const entry = (this.state.manual_cashbook_entries || []).find(e => e.id === id && e.book === Number(book));
      if (!entry) throw new Error('Manual entry not found or auto-filled row is locked.');
      const oldValue = JSON.stringify(entry);
      Object.assign(entry, this.validateManualEntry(book, payload), { updated_at: new Date().toISOString() });
      this.addAuditLog({ tab: `${entry.book}. ${entry.book === 7 ? 'SF Cashbook' : entry.book === 8 ? 'Main Fund Cashbook' : 'Group Account Cashbook'}`,
        action: 'Edit', whatChanged: `Edited manual entry: ${entry.description}`, oldValue,
        newValue: JSON.stringify(entry), who: `${sess.memberName} (Secretary)` });
      this.saveToFile(this.state); this.emitUpdate(); return entry;
    }
    deleteManualEntry(token, book, id) {
      const sess = this.assertSecretary(token);
      const list = this.state.manual_cashbook_entries || [];
      const idx = list.findIndex(e => e.id === id && e.book === Number(book));
      if (idx < 0) throw new Error('Manual entry not found or auto-filled row is locked.');
      const [entry] = list.splice(idx, 1);
      this.addAuditLog({ tab: `${entry.book}. ${entry.book === 7 ? 'SF Cashbook' : entry.book === 8 ? 'Main Fund Cashbook' : 'Group Account Cashbook'}`,
        action: 'Delete', whatChanged: `Deleted manual entry: ${entry.description}`,
        oldValue: JSON.stringify(entry), newValue: 'Deleted', who: `${sess.memberName} (Secretary)` });
      this.saveToFile(this.state); this.emitUpdate(); return { deletedId: id };
    }
  // ==================== TAB 1: REGISTER ====================

  addMember(token, { name, phone, join_date, status, is_secretary }) {
    const sess = this.assertSecretary(token);
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    if (!cleanName) throw new Error('Member name is required.');
    if (!cleanPhone) throw new Error('Phone number is required.');
    const joinDate = assertValidDate(join_date || todayDateStr(), 'Join date');
    const cleanStatus = status === 'Inactive' ? 'Inactive' : 'Active';
    const makeSecretary = Boolean(is_secretary);

    if (makeSecretary && cleanStatus !== 'Active') {
      throw new Error('Secretary must be an Active member.');
    }

    const member = {
      id: `mem_${Date.now().toString(36)}`,
      name: cleanName,
      phone: cleanPhone,
      mpesa_number: cleanPhone.replace(/^\+266\s*/, ''),
      join_date: joinDate,
      status: cleanStatus,
      is_secretary: makeSecretary,
      role: makeSecretary ? 'Secretary' : 'Member',
      email: '',
      payhub_customer_id: '',
    };

    let oldSecretaryNote = '';
    if (makeSecretary) {
      const prevSec = this.getSecretaryMember();
      if (prevSec) {
        prevSec.is_secretary = false;
        prevSec.role = 'Member';
        oldSecretaryNote = ` (Previous Secretary: ${prevSec.name} set to Member)`;
      }
    }

    this.state.members.push(member);
    this.addAuditLog({
      tab: '1. Register',
      action: 'Add',
      whatChanged: `Added member ${member.name}${oldSecretaryNote}`,
      oldValue: '—',
      newValue: `${member.name} | ${member.phone} | Joined ${member.join_date} | ${member.status}${member.is_secretary ? ' | SECRETARY' : ''}`,
      who: `${sess.memberName} (Secretary)`,
    });

    if (makeSecretary) {
      // Invalidate old secretary sessions since Secretary changed
      for (const [t, s] of this.sessions.entries()) {
        if (s.type === 'secretary' && s.memberId !== member.id) {
          this.sessions.delete(t);
        }
      }
    }

    this.saveToFile(this.state);
    this.emitUpdate();
    return member;
  }

  updateMember(token, memberId, { name, phone, join_date, status, is_secretary }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === memberId);
    if (!member) throw new Error('Member not found.');

    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    if (!cleanName) throw new Error('Member name is required.');
    if (!cleanPhone) throw new Error('Phone number is required.');
    const joinDate = assertValidDate(join_date || member.join_date, 'Join date');
    const cleanStatus = status === 'Inactive' ? 'Inactive' : 'Active';
    const wantSecretary = Boolean(is_secretary);

    if (member.is_secretary && !wantSecretary) {
      throw new Error('Cannot unmark the only Secretary directly. Mark another Active member as Secretary first.');
    }
    if (wantSecretary && cleanStatus !== 'Active') {
      throw new Error('Secretary must have Active status.');
    }

    const oldSummary = `${member.name} | ${member.phone} | Joined ${member.join_date} | ${member.status}${member.is_secretary ? ' | SECRETARY' : ''}`;

    let transferNote = '';
    if (wantSecretary && !member.is_secretary) {
      const prevSec = this.getSecretaryMember();
      if (prevSec && prevSec.id !== member.id) {
        prevSec.is_secretary = false;
        prevSec.role = 'Member';
        transferNote = ` (Transferred Secretary from ${prevSec.name})`;
      }
    }

    const oldName = member.name;
    member.name = cleanName;
    member.phone = cleanPhone;
    member.mpesa_number = cleanPhone.replace(/^\+266\s*/, '');
    member.join_date = joinDate;
    member.status = cleanStatus;
    member.is_secretary = wantSecretary;
    member.role = wantSecretary ? 'Secretary' : (member.role === 'Secretary' ? 'Member' : (member.role || 'Member'));

    // Keep member_name in sync across ledgers if renamed
    if (oldName !== cleanName) {
      this.state.sf_ledger.forEach((r) => { if (r.member_id === member.id) r.member_name = cleanName; });
      this.state.savings_ledger.forEach((r) => { if (r.member_id === member.id) r.member_name = cleanName; });
      this.state.sf_payout_ledger.forEach((r) => { if (r.member_id === member.id) r.member_name = cleanName; });
      this.state.fines_due_ledger.forEach((r) => { if (r.member_id === member.id) r.member_name = cleanName; });
      this.state.loans.forEach((r) => { if (r.member_id === member.id) r.member_name = cleanName; });
    }

    const newSummary = `${member.name} | ${member.phone} | Joined ${member.join_date} | ${member.status}${member.is_secretary ? ' | SECRETARY' : ''}`;

    this.addAuditLog({
      tab: '1. Register',
      action: 'Edit',
      whatChanged: `Edited member ${member.name}${transferNote}`,
      oldValue: oldSummary,
      newValue: newSummary,
      who: `${sess.memberName} (Secretary)`,
    });

    if (wantSecretary && transferNote) {
      for (const [t, s] of this.sessions.entries()) {
        if (s.type === 'secretary' && s.memberId !== member.id) {
          this.sessions.delete(t);
        }
      }
    }

    this.saveToFile(this.state);
    this.emitUpdate();
    return member;
  }

  deleteMember(token, memberId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.members.findIndex((m) => m.id === memberId);
    if (idx === -1) throw new Error('Member not found.');
    const member = this.state.members[idx];
    if (member.is_secretary) {
      throw new Error('Cannot remove the current Secretary. Assign another Active member as Secretary first.');
    }

    const oldSummary = `${member.name} | ${member.phone} | Joined ${member.join_date} | ${member.status}`;
    this.state.members.splice(idx, 1);

    this.addAuditLog({
      tab: '1. Register',
      action: 'Delete',
      whatChanged: `Removed member ${member.name}`,
      oldValue: oldSummary,
      newValue: 'Removed',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { removedId: memberId };
  }

  // ==================== TAB 2: SOCIAL FUND (SF) LEDGER ====================

  addSfEntry(token, { member_id, date, amount, method, notes }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === member_id);
    if (!member) throw new Error('Member not found.');
    const cleanDate = assertValidDate(date, 'Meeting date');
    const amt = assertPositiveAmount(amount, 'SF Amount');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const entry = {
      id: `sfl_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      date: cleanDate,
      amount: amt,
      method: cleanMethod,
      notes: String(notes || '').trim() || 'SF Contribution',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.state.sf_ledger.unshift(entry);

    this.addAuditLog({
      tab: '2. SF Ledger',
      action: 'Add',
      whatChanged: `Added SF contribution for ${member.name}`,
      oldValue: '—',
      newValue: `${entry.date} | ${member.name} | ${formatM(amt)} | ${cleanMethod}`,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  updateSfEntry(token, entryId, { member_id, date, amount, method, notes }) {
    const sess = this.assertSecretary(token);
    const entry = this.state.sf_ledger.find((e) => e.id === entryId);
    if (!entry) throw new Error('SF Ledger entry not found.');
    const member = this.state.members.find((m) => m.id === (member_id || entry.member_id));
    if (!member) throw new Error('Member not found.');

    const cleanDate = assertValidDate(date, 'Meeting date');
    const amt = assertPositiveAmount(amount, 'SF Amount');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const oldVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;
    entry.member_id = member.id;
    entry.member_name = member.name;
    entry.date = cleanDate;
    entry.amount = amt;
    entry.method = cleanMethod;
    entry.notes = String(notes || '').trim() || 'SF Contribution';
    entry.updated_at = new Date().toISOString();

    const newVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;

    this.addAuditLog({
      tab: '2. SF Ledger',
      action: 'Edit',
      whatChanged: `Edited SF entry for ${member.name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  deleteSfEntry(token, entryId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.sf_ledger.findIndex((e) => e.id === entryId);
    if (idx === -1) throw new Error('SF Ledger entry not found.');
    const entry = this.state.sf_ledger[idx];
    const oldVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;
    this.state.sf_ledger.splice(idx, 1);

    this.addAuditLog({
      tab: '2. SF Ledger',
      action: 'Delete',
      whatChanged: `Deleted SF entry for ${entry.member_name}`,
      oldValue: oldVal,
      newValue: 'Deleted',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { deletedId: entryId };
  }

  // ==================== TAB 3: SAVINGS ====================

  addSavingsEntry(token, { member_id, date, amount, method, notes }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === member_id);
    if (!member) throw new Error('Member not found.');
    const cleanDate = assertValidDate(date, 'Meeting date');
    const amt = assertPositiveAmount(amount, 'Savings amount');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const entry = {
      id: `sav_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      date: cleanDate,
      amount: amt,
      method: cleanMethod,
      notes: String(notes || '').trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.state.savings_ledger.unshift(entry);

    this.addAuditLog({
      tab: '3. Savings',
      action: 'Add',
      whatChanged: `Recorded savings for ${member.name}`,
      oldValue: '—',
      newValue: `${entry.date} | ${member.name} | ${formatM(amt)} | ${cleanMethod}`,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  updateSavingsEntry(token, entryId, { member_id, date, amount, method, notes }) {
    const sess = this.assertSecretary(token);
    const entry = this.state.savings_ledger.find((e) => e.id === entryId);
    if (!entry) throw new Error('Savings entry not found.');
    const member = this.state.members.find((m) => m.id === (member_id || entry.member_id));
    if (!member) throw new Error('Member not found.');

    const cleanDate = assertValidDate(date, 'Meeting date');
    const amt = assertPositiveAmount(amount, 'Savings amount');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const oldVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;
    entry.member_id = member.id;
    entry.member_name = member.name;
    entry.date = cleanDate;
    entry.amount = amt;
    entry.method = cleanMethod;
    entry.notes = String(notes || '').trim();
    entry.updated_at = new Date().toISOString();

    const newVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;

    this.addAuditLog({
      tab: '3. Savings',
      action: 'Edit',
      whatChanged: `Edited savings for ${member.name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  deleteSavingsEntry(token, entryId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.savings_ledger.findIndex((e) => e.id === entryId);
    if (idx === -1) throw new Error('Savings entry not found.');
    const entry = this.state.savings_ledger[idx];
    const oldVal = `${entry.date} | ${entry.member_name} | ${formatM(entry.amount)} | ${entry.method}`;
    this.state.savings_ledger.splice(idx, 1);

    this.addAuditLog({
      tab: '3. Savings',
      action: 'Delete',
      whatChanged: `Deleted savings for ${entry.member_name}`,
      oldValue: oldVal,
      newValue: 'Deleted',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { deletedId: entryId };
  }

  // ==================== TAB 4: SOCIAL FUND PAYOUT BOOK ====================

  addSfPayout(token, { member_id, date, reason, amount, payout_type, method }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === member_id);
    if (!member) throw new Error('Member not found.');
    const cleanDate = assertValidDate(date, 'Payout date');
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) throw new Error('Reason for payout is required.');
    const amt = assertPositiveAmount(amount, 'Payout amount');
    if (payout_type !== 'Gift' && payout_type !== 'Grant') {
      throw new Error('Type of payout is required: choose Gift or Grant.');
    }
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const entry = {
      id: `sfp_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      date: cleanDate,
      reason: cleanReason,
      amount: amt,
      payout_type,
      method: cleanMethod,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.state.sf_payout_ledger.unshift(entry);

    this.addAuditLog({
      tab: '4. SF Payout Book',
      action: 'Add',
      whatChanged: `Recorded SF ${payout_type} payout to ${member.name}`,
      oldValue: '—',
      newValue: `${entry.date} | ${member.name} | ${payout_type} | ${formatM(amt)} | ${cleanMethod} | ${cleanReason}`,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  updateSfPayout(token, entryId, { member_id, date, reason, amount, payout_type, method }) {
    const sess = this.assertSecretary(token);
    const entry = this.state.sf_payout_ledger.find((e) => e.id === entryId);
    if (!entry) throw new Error('SF Payout entry not found.');
    const member = this.state.members.find((m) => m.id === (member_id || entry.member_id));
    if (!member) throw new Error('Member not found.');

    const cleanDate = assertValidDate(date, 'Payout date');
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) throw new Error('Reason for payout is required.');
    const amt = assertPositiveAmount(amount, 'Payout amount');
    if (payout_type !== 'Gift' && payout_type !== 'Grant') {
      throw new Error('Type of payout is required: choose Gift or Grant.');
    }
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const oldVal = `${entry.date} | ${entry.member_name} | ${entry.payout_type} | ${formatM(entry.amount)} | ${entry.method} | ${entry.reason}`;
    entry.member_id = member.id;
    entry.member_name = member.name;
    entry.date = cleanDate;
    entry.reason = cleanReason;
    entry.amount = amt;
    entry.payout_type = payout_type;
    entry.method = cleanMethod;
    entry.updated_at = new Date().toISOString();

    const newVal = `${entry.date} | ${entry.member_name} | ${entry.payout_type} | ${formatM(entry.amount)} | ${entry.method} | ${entry.reason}`;

    this.addAuditLog({
      tab: '4. SF Payout Book',
      action: 'Edit',
      whatChanged: `Edited SF payout for ${member.name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return entry;
  }

  deleteSfPayout(token, entryId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.sf_payout_ledger.findIndex((e) => e.id === entryId);
    if (idx === -1) throw new Error('SF Payout entry not found.');
    const entry = this.state.sf_payout_ledger[idx];
    const oldVal = `${entry.date} | ${entry.member_name} | ${entry.payout_type} | ${formatM(entry.amount)} | ${entry.method}`;
    this.state.sf_payout_ledger.splice(idx, 1);

    this.addAuditLog({
      tab: '4. SF Payout Book',
      action: 'Delete',
      whatChanged: `Deleted SF payout for ${entry.member_name}`,
      oldValue: oldVal,
      newValue: 'Deleted',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { deletedId: entryId };
  }

  // ==================== TAB 5: FINES DUE LEDGER ====================

  addFine(token, { member_id, date, fine_type, amount, status, method, paid_date }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === member_id);
    if (!member) throw new Error('Member not found.');
    const cleanDate = assertValidDate(date, 'Fine date');
    const cleanType = String(fine_type || '').trim();
    if (!cleanType) throw new Error('Type of fine is required.');
    const amt = assertPositiveAmount(amount, 'Fine amount');
    if (status !== 'Paid' && status !== 'Not Paid') {
      throw new Error('Fine status is required: choose Paid or Not Paid.');
    }

    let cleanMethod = null;
    let cleanPaidDate = null;
    if (status === 'Paid') {
      cleanMethod = assertValidMethod(method, 'Cash or Account (required when Paid)');
      cleanPaidDate = assertValidDate(paid_date || cleanDate, 'Paid date');
    }

    const fine = {
      id: `fine_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      date: cleanDate,
      fine_type: cleanType,
      amount: amt,
      status,
      method: cleanMethod,
      paid_date: cleanPaidDate,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.state.fines_due_ledger.unshift(fine);

    this.addAuditLog({
      tab: '5. Fines Due Ledger',
      action: 'Add',
      whatChanged: `Added fine for ${member.name} (${cleanType})`,
      oldValue: '—',
      newValue: `${fine.date} | ${member.name} | ${formatM(amt)} | ${status}${cleanMethod ? ` (${cleanMethod})` : ''}`,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return fine;
  }

  updateFine(token, fineId, { member_id, date, fine_type, amount, status, method, paid_date }) {
    const sess = this.assertSecretary(token);
    const fine = this.state.fines_due_ledger.find((f) => f.id === fineId);
    if (!fine) throw new Error('Fine record not found.');
    const member = this.state.members.find((m) => m.id === (member_id || fine.member_id));
    if (!member) throw new Error('Member not found.');

    const cleanDate = assertValidDate(date, 'Fine date');
    const cleanType = String(fine_type || '').trim();
    if (!cleanType) throw new Error('Type of fine is required.');
    const amt = assertPositiveAmount(amount, 'Fine amount');
    if (status !== 'Paid' && status !== 'Not Paid') {
      throw new Error('Fine status is required: choose Paid or Not Paid.');
    }

    let cleanMethod = null;
    let cleanPaidDate = null;
    if (status === 'Paid') {
      cleanMethod = assertValidMethod(method, 'Cash or Account (required when Paid)');
      cleanPaidDate = assertValidDate(paid_date || todayDateStr(), 'Paid date');
    }

    const oldVal = `${fine.date} | ${fine.member_name} | ${fine.fine_type} | ${formatM(fine.amount)} | ${fine.status}${fine.method ? ` (${fine.method})` : ''}`;
    fine.member_id = member.id;
    fine.member_name = member.name;
    fine.date = cleanDate;
    fine.fine_type = cleanType;
    fine.amount = amt;
    fine.status = status;
    fine.method = cleanMethod;
    fine.paid_date = cleanPaidDate;
    fine.updated_at = new Date().toISOString();

    const newVal = `${fine.date} | ${fine.member_name} | ${fine.fine_type} | ${formatM(fine.amount)} | ${fine.status}${fine.method ? ` (${fine.method})` : ''}`;

    this.addAuditLog({
      tab: '5. Fines Due Ledger',
      action: 'Edit',
      whatChanged: `Updated fine for ${member.name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return fine;
  }

  deleteFine(token, fineId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.fines_due_ledger.findIndex((f) => f.id === fineId);
    if (idx === -1) throw new Error('Fine record not found.');
    const fine = this.state.fines_due_ledger[idx];
    const oldVal = `${fine.date} | ${fine.member_name} | ${fine.fine_type} | ${formatM(fine.amount)} | ${fine.status}`;
    this.state.fines_due_ledger.splice(idx, 1);

    this.addAuditLog({
      tab: '5. Fines Due Ledger',
      action: 'Delete',
      whatChanged: `Deleted fine for ${fine.member_name}`,
      oldValue: oldVal,
      newValue: 'Deleted',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { deletedId: fineId };
  }

  // ==================== TAB 6: LOANS DISBURSEMENT LEDGER ====================

  addLoan(token, {
    member_id,
    reason,
    date_disbursed,
    due_date,
    outstanding_amount,
    interest_owed,
    amount_paid,
    transaction_date,
    method,
  }) {
    const sess = this.assertSecretary(token);
    const member = this.state.members.find((m) => m.id === member_id);
    if (!member) throw new Error('Member not found.');
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) throw new Error('Reason for loan is required.');

    const { dateDisbursed, dueDate } = assertLoanDueDateWithin3Months(date_disbursed, due_date);
    const outstanding = assertPositiveAmount(outstanding_amount, 'Outstanding amount');
    const interest = assertNonNegativeAmount(interest_owed ?? 0, 'Interest owed');
    const totalOutstanding = round2(outstanding + interest);
    const initialPaid = assertNonNegativeAmount(amount_paid ?? 0, 'Amount paid');
    if (initialPaid > totalOutstanding) {
      throw new Error(`Amount paid (${formatM(initialPaid)}) cannot exceed Total Outstanding (${formatM(totalOutstanding)}).`);
    }
    const balance = round2(totalOutstanding - initialPaid);
    const txDate = assertValidDate(transaction_date || dateDisbursed, 'Transaction date');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const repayments = [];
    if (initialPaid > 0) {
      repayments.push({
        id: `rep_${Date.now().toString(36)}`,
        date: txDate,
        amount: initialPaid,
        method: cleanMethod,
        notes: 'Initial payment recorded with loan',
      });
    }

    const loan = {
      id: `ln_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      member_id: member.id,
      member_name: member.name,
      reason: cleanReason,
      date_disbursed: dateDisbursed,
      due_date: dueDate,
      outstanding_amount: outstanding,
      interest_owed: interest,
      total_outstanding: totalOutstanding,
      amount_paid: initialPaid,
      balance,
      transaction_date: txDate,
      method: cleanMethod,
      repayments,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.state.loans.unshift(loan);

    this.addAuditLog({
      tab: '6. Loans Ledger',
      action: 'Add',
      whatChanged: `Disbursed loan to ${member.name}`,
      oldValue: '—',
      newValue: `${dateDisbursed} (Due ${dueDate}) | ${member.name} | Principal ${formatM(outstanding)} + Int ${formatM(interest)} = ${formatM(totalOutstanding)} | ${cleanMethod}`,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return loan;
  }

  updateLoan(token, loanId, {
    member_id,
    reason,
    date_disbursed,
    due_date,
    outstanding_amount,
    interest_owed,
    transaction_date,
    method,
  }) {
    const sess = this.assertSecretary(token);
    const loan = this.state.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error('Loan record not found.');
    const member = this.state.members.find((m) => m.id === (member_id || loan.member_id));
    if (!member) throw new Error('Member not found.');
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) throw new Error('Reason for loan is required.');

    const { dateDisbursed, dueDate } = assertLoanDueDateWithin3Months(date_disbursed, due_date);
    const outstanding = assertPositiveAmount(outstanding_amount, 'Outstanding amount');
    const interest = assertNonNegativeAmount(interest_owed ?? 0, 'Interest owed');
    const totalOutstanding = round2(outstanding + interest);
    const currentPaid = round2(loan.amount_paid || 0);
    if (currentPaid > totalOutstanding) {
      throw new Error(`Total outstanding (${formatM(totalOutstanding)}) cannot be less than amount already paid (${formatM(currentPaid)}).`);
    }
    const balance = round2(totalOutstanding - currentPaid);
    const txDate = assertValidDate(transaction_date || loan.transaction_date || dateDisbursed, 'Transaction date');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    const oldVal = `${loan.date_disbursed} (Due ${loan.due_date}) | ${loan.member_name} | Total ${formatM(loan.total_outstanding)} | Paid ${formatM(loan.amount_paid)} | ${loan.method}`;

    loan.member_id = member.id;
    loan.member_name = member.name;
    loan.reason = cleanReason;
    loan.date_disbursed = dateDisbursed;
    loan.due_date = dueDate;
    loan.outstanding_amount = outstanding;
    loan.interest_owed = interest;
    loan.total_outstanding = totalOutstanding;
    loan.balance = balance;
    loan.transaction_date = txDate;
    loan.method = cleanMethod;
    loan.updated_at = new Date().toISOString();

    const newVal = `${loan.date_disbursed} (Due ${loan.due_date}) | ${loan.member_name} | Total ${formatM(loan.total_outstanding)} | Paid ${formatM(loan.amount_paid)} | ${loan.method}`;

    this.addAuditLog({
      tab: '6. Loans Ledger',
      action: 'Edit',
      whatChanged: `Edited loan for ${member.name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return loan;
  }

  recordLoanRepayment(token, loanId, { amount, date, method, notes }) {
    const sess = this.assertSecretary(token);
    const loan = this.state.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error('Loan record not found.');

    const amt = assertPositiveAmount(amount, 'Repayment amount');
    const cleanDate = assertValidDate(date, 'Transaction date');
    const cleanMethod = assertValidMethod(method, 'Cash or Account');

    if (amt > round2(loan.balance)) {
      throw new Error(`Repayment (${formatM(amt)}) exceeds remaining balance (${formatM(loan.balance)}).`);
    }

    const oldVal = `Paid ${formatM(loan.amount_paid)} | Balance ${formatM(loan.balance)}`;

    if (!Array.isArray(loan.repayments)) loan.repayments = [];
    loan.repayments.push({
      id: `rep_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      date: cleanDate,
      amount: amt,
      method: cleanMethod,
      notes: String(notes || '').trim() || 'Loan repayment',
    });

    loan.amount_paid = round2(loan.repayments.reduce((s, r) => s + round2(r.amount), 0));
    loan.balance = round2(loan.total_outstanding - loan.amount_paid);
    loan.transaction_date = cleanDate;
    loan.updated_at = new Date().toISOString();

    const newVal = `Paid ${formatM(loan.amount_paid)} | Balance ${formatM(loan.balance)} (+${formatM(amt)} ${cleanMethod} on ${cleanDate})`;

    this.addAuditLog({
      tab: '6. Loans Ledger',
      action: 'Repayment',
      whatChanged: `Recorded loan repayment from ${loan.member_name}`,
      oldValue: oldVal,
      newValue: newVal,
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return loan;
  }

  deleteLoan(token, loanId) {
    const sess = this.assertSecretary(token);
    const idx = this.state.loans.findIndex((l) => l.id === loanId);
    if (idx === -1) throw new Error('Loan record not found.');
    const loan = this.state.loans[idx];
    const oldVal = `${loan.date_disbursed} | ${loan.member_name} | Total ${formatM(loan.total_outstanding)} | Paid ${formatM(loan.amount_paid)} | ${loan.method}`;
    this.state.loans.splice(idx, 1);

    this.addAuditLog({
      tab: '6. Loans Ledger',
      action: 'Delete',
      whatChanged: `Deleted loan record for ${loan.member_name}`,
      oldValue: oldVal,
      newValue: 'Deleted',
      who: `${sess.memberName} (Secretary)`,
    });

    this.saveToFile(this.state);
    this.emitUpdate();
    return { deletedId: loanId };
  }
}

module.exports = {
  StateManager,
  computeCashbooks,
  addMonthsYYYYMMDD,
  stateManager: new StateManager(),
};
