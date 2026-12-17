// Bilingual dictionary: Sesotho & English for Lesotho SILC Mokhatlo
const TRANSLATIONS = {
  // App Titles & Headers
  appTitle: {
    en: 'Mokhatlo SILC',
    st: 'Mokhatlo oa SILC',
    bi: 'Mokhatlo • SILC Savings Group',
  },
  appTagline: {
    en: 'Community Savings & Internal Lending for Lesotho',
    st: 'Sehlopha sa Poloko le Likoloto Lesotho',
    bi: 'Sehlopha sa Poloko le Likoloto • Community Savings & Lending',
  },
  
  // Navigation tabs
  navDashboard: {
    en: 'Dashboard',
    st: 'Matlotlo',
    bi: 'Matlotlo • Dashboard',
  },
  navSavings: {
    en: 'Savings',
    st: 'Poloko',
    bi: 'Poloko • Savings',
  },
  navLoans: {
    en: 'Loans',
    st: 'Likoloto',
    bi: 'Likoloto • Loans',
  },
  navMembers: {
    en: 'Members',
    st: 'Litho',
    bi: 'Litho • Members',
  },
  navShareout: {
    en: 'Share-out',
    st: 'Kabelano',
    bi: 'Kabelano • Share-out',
  },
  navPayhub: {
    en: 'PayHub Ledger',
    st: 'Buka ea PayHub',
    bi: 'Buka ea PayHub • Live Ledger',
  },
  navSettings: {
    en: 'Settings',
    st: 'Litlhophiso',
    bi: 'Litlhophiso • Settings',
  },

  // Key Group Terms
  mokhatlo: {
    en: 'Savings Group',
    st: 'Mokhatlo',
    bi: 'Mokhatlo (Savings Group)',
  },
  village: {
    en: 'Village',
    st: 'Motse',
    bi: 'Motse • Village',
  },
  meetingDay: {
    en: 'Meeting Day',
    st: 'Letsatsi la Kopano',
    bi: 'Letsatsi la Kopano • Meeting Day',
  },
  cycleWeek: {
    en: 'Cycle Week',
    st: 'Beke ea Potoloho',
    bi: 'Beke ea Potoloho • Cycle Week',
  },
  currencySymbol: {
    en: 'M',
    st: 'M',
    bi: 'M (Maloti)',
  },

  // Dashboard Stats
  totalSavings: {
    en: 'Total Savings',
    st: 'Chelete e Bokelletsoeng',
    bi: 'Chelete e Bokelletsoeng • Total Savings',
  },
  totalLoans: {
    en: 'Loans Disbursed',
    st: 'Chelete e Alimiloeng',
    bi: 'Chelete e Alimiloeng • Total Loans Disbursed',
  },
  activeLoans: {
    en: 'Active Debt Balance',
    st: 'Melato e Ntseng e le Teng',
    bi: 'Melato e Ntseng e le Teng • Outstanding Loans',
  },
  profitEarned: {
    en: 'Profit & Interest',
    st: 'Phaello le Moruolo',
    bi: 'Phaello le Moruolo • Accumulated Profit',
  },
  boxBalance: {
    en: 'Cash in Box / Bank',
    st: 'Chelete e teng Mokotleng',
    bi: 'Chelete e teng Mokotleng • Cash in Box',
  },
  memberCount: {
    en: 'Active Members',
    st: 'Litho Tse Teng',
    bi: 'Litho Tse Teng • Active Members',
  },

  // Actions
  addMember: {
    en: 'Add Member',
    st: 'Kenya Setho',
    bi: 'Kenya Setho • Add Member',
  },
  recordSavings: {
    en: 'Deposit Weekly Savings',
    st: 'Lefa Poloko ea Beke',
    bi: 'Lefa Poloko • Deposit Savings',
  },
  requestLoan: {
    en: 'Request Loan',
    st: 'Kōpa Kalimo',
    bi: 'Kōpa Kalimo • Request Loan',
  },
  approveLoan: {
    en: 'Approve & Pay Out via PayHub',
    st: 'Amohela & Payout ka PayHub',
    bi: 'Amohela Kalimo • Approve & Disburse',
  },
  repayLoan: {
    en: 'Repay Loan via PayHub',
    st: 'Lefa Kalimo ka PayHub',
    bi: 'Lefa Kalimo • Repay Loan',
  },
  executeShareout: {
    en: 'Calculate & Pay Out Cycle Share-out',
    st: 'Kabelano ea Chelete ea Potoloho',
    bi: 'Kabelano • End-of-Cycle Share-Out',
  },

  // Payment statuses
  statusSucceeded: {
    en: 'Payment Succeeded',
    st: 'E Katlehile',
    bi: 'E Katlehile (Succeeded)',
  },
  statusPending: {
    en: 'Pending Approval',
    st: 'E Emisitsoe',
    bi: 'E Emetse (Pending)',
  },
  statusApproved: {
    en: 'Approved & Disbursed',
    st: 'E Amohetsoe & e Lefiloe',
    bi: 'E Amohetsoe (Disbursed)',
  },
  statusRepaid: {
    en: 'Fully Repaid',
    st: 'E Lefiloe ka Botlalo',
    bi: 'E Lefiloe (Fully Repaid)',
  },

  // M-Pesa & Mobile Money
  mpesaPrompt: {
    en: 'Vodacom M-Pesa Number',
    st: 'Nomoro ea M-Pesa ea Lesotho',
    bi: 'Nomoro ea M-Pesa • Lesotho M-Pesa',
  },
  payhubNotice: {
    en: 'All money transactions are processed directly through PayHub API',
    st: 'Lichelete tsohle li feta ka kotloloho ho PayHub API',
    bi: 'Lichelete tsohle li feta ho PayHub API • Powered by PayHub',
  },

  // 14 Meeting Steps
  navMeeting: {
    en: 'Live Meeting (14 Steps)',
    st: 'Kopano e Phelang (Mehato e 14)',
    bi: 'Kopano • Live Meeting',
  },
  navRegister: {
    en: 'Register',
    st: 'Rejistara',
    bi: 'Rejistara • Register',
  },
  navSfLedger: {
    en: 'SF Ledger',
    st: 'Buka ea SF',
    bi: 'Buka ea SF • Social Fund',
  },
  navSavingsLedger: {
    en: 'Savings Ledger',
    st: 'Buka ea Poloko',
    bi: 'Buka ea Poloko • Savings',
  },
  navSfPayoutLedger: {
    en: 'SF Payout Ledger',
    st: 'Lichelete tsa SF tse Tsoang',
    bi: 'SF Payouts • Loan/Gift',
  },
  navFinesLedger: {
    en: 'Fines Due Ledger',
    st: 'Buka ea Likotlo',
    bi: 'Likotlo • Fines Due',
  },
  navSfCashbook: {
    en: 'SF Cashbook',
    st: 'Cashbook ea SF',
    bi: 'Cashbook ea SF (Social Fund)',
  },
  navMfCashbook: {
    en: 'MF Cashbook',
    st: 'Cashbook ea MF',
    bi: 'Cashbook ea MF (Main Fund)',
  },
  navBankCashbook: {
    en: 'Bank / M-Pesa Cashbook',
    st: 'Cashbook ea Banka/M-Pesa',
    bi: 'Banka / M-Pesa Cashbook',
  },
  navAutoLog: {
    en: 'Auto-Log of Meeting Entries',
    st: 'Lefa la Kopano (Auto-Log)',
    bi: 'Nalane • Meeting Auto-Log',
  },

  // Role permissions
  secretaryMode: {
    en: 'Secretary Mode Active',
    st: 'Mokhoa oa Mongoli o Butsoe',
    bi: '✍️ Mokhoa oa Mongoli • Secretary Mode',
  },
  onlySecretaryCanEnter: {
    en: 'Only Secretary can enter',
    st: 'Mongoli feela a ka kenyang lintlha',
    bi: '🔒 Mongoli feela • Only Secretary can enter',
  },
  outsideMeetingNoEntries: {
    en: 'Outside a meeting, no entries allowed at all',
    st: 'Ha ho kopano, ha ho likenyelletso tse lumelloang',
    bi: '🔒 Ha ho kopano • No entries outside meeting',
  },
  chairpersonMovesForward: {
    en: 'Chairperson moves meeting forward, cannot skip',
    st: 'Modulasetulo o tsamaisa kopano pele, ha ho tlolwe mehato',
    bi: '👑 Modulasetulo • Chairperson advances steps in order',
  },
  balanceMismatchWarning: {
    en: 'Balance does not match - fix before moving on',
    st: 'Chelete ha e lumellane - lokisa pele le tsoela pele',
    bi: '⚠️ Chelete ha e lumellane - lokisa pele le tsoela pele • Balance does not match - fix before moving on',
  },
  balancesMatchSuccess: {
    en: '3-Way balances match perfectly',
    st: 'Lichelete tsa litsela tse 3 li lumellana hantle',
    bi: '✅ Lichelete li lumellana hantle • 3-Way Balances Match',
  },
  needsApproval50: {
    en: 'Needs at least 50% member approval',
    st: 'E hloka tumello ea bonyane 50% ea litho',
    bi: '⚖️ E hloka tumello ea 50% • Needs at least 50% approval',
  },
  separateFundsRule: {
    en: 'SF money and MF money must NEVER mix. Separate balances always.',
    st: 'Chelete ea SF le ea MF ha li tsoakane le ka mohla!',
    bi: '🛡️ Chelete ea SF le MF ha li tsoakane • SF & MF Never Mix',
  },
};

let currentLanguage = localStorage.getItem('mokhatlo_lang') || 'bi';

function t(key) {
  if (TRANSLATIONS[key]) {
    return TRANSLATIONS[key][currentLanguage] || TRANSLATIONS[key]['bi'] || TRANSLATIONS[key]['en'];
  }
  return key;
}

function setLanguage(lang) {
  if (['bi', 'st', 'en'].includes(lang)) {
    currentLanguage = lang;
    localStorage.setItem('mokhatlo_lang', lang);
    if (window.renderApp) {
      window.renderApp();
    }
  }
}
