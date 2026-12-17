// SILC (Savings and Internal Lending Communities) Financial Engine
// Authentic Lesotho Mokhatlo rules & share-out algorithms

const SILC = (function () {
  const DEFAULT_INTEREST_RATE = 0.10; // 10% standard monthly SILC loan interest
  const MAX_LOAN_SAVINGS_MULTIPLIER = 3; // Up to 3x current savings

  // Calculate loan details
  function calculateLoanTerms(principalMaloti, interestRate = DEFAULT_INTEREST_RATE) {
    const principal = parseFloat(principalMaloti) || 0;
    const interest = Math.round(principal * interestRate * 100) / 100;
    const totalRepayable = Math.round((principal + interest) * 100) / 100;

    return {
      principal,
      interestRate,
      interestRatePercent: (interestRate * 100) + '%',
      interest,
      totalRepayable,
    };
  }

  // Calculate maximum loan a member can take (up to 3x their accumulated savings)
  function getMaximumLoanLimit(memberSavings) {
    const savings = parseFloat(memberSavings) || 0;
    return savings * MAX_LOAN_SAVINGS_MULTIPLIER;
  }

  // Calculate group metrics from state
  function calculateGroupMetrics(group, members, savingsRecords, loans, shareouts = []) {
    // 1. Total Savings Collected
    const totalSavings = savingsRecords
      .filter(r => r.status === 'succeeded' || r.status === 'confirmed')
      .reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);

    // 2. Total Loans Disbursed
    const approvedLoans = loans.filter(l => ['active', 'repaid', 'disbursed'].includes(l.status));
    const totalLoansDisbursed = approvedLoans
      .reduce((sum, l) => sum + (parseFloat(l.principal) || 0), 0);

    // 3. Total Repayments & Interest Collected
    let totalRepaymentsReceived = 0;
    let totalInterestEarned = 0;

    loans.forEach(loan => {
      const repaid = parseFloat(loan.amount_repaid) || 0;
      totalRepaymentsReceived += repaid;
      
      // If loan had payments, interest portion earned
      const principal = parseFloat(loan.principal) || 0;
      const expectedTotal = parseFloat(loan.total_repayable) || principal;
      const expectedInterest = Math.max(0, expectedTotal - principal);

      if (loan.status === 'repaid') {
        totalInterestEarned += expectedInterest;
      } else if (repaid > principal) {
        totalInterestEarned += (repaid - principal);
      }
    });

    // 4. Active Loan Balance (Outstanding debt)
    const activeLoans = loans.filter(l => l.status === 'active');
    const totalOutstandingDebt = activeLoans.reduce((sum, l) => {
      const remaining = Math.max(0, (parseFloat(l.total_repayable) || 0) - (parseFloat(l.amount_repaid) || 0));
      return sum + remaining;
    }, 0);

    // 5. Total Share-outs paid out
    const totalShareoutsPaid = shareouts.reduce((sum, s) => sum + (parseFloat(s.total_payout) || 0), 0);

    // 6. Cash in Box / Bank (Chelete e teng mokotleng)
    // Formula: Total Savings In + Loan Repayments In - Loans Disbursed Out - Shareouts Paid Out
    const cashInBox = Math.max(0, totalSavings + totalRepaymentsReceived - totalLoansDisbursed - totalShareoutsPaid);

    // 7. Group Profit Pool (Phaello e teng bakeng sa kabelano)
    const totalProfitPool = totalInterestEarned;

    return {
      totalSavings,
      totalLoansDisbursed,
      totalRepaymentsReceived,
      totalInterestEarned,
      totalOutstandingDebt,
      cashInBox,
      totalProfitPool,
      activeLoanCount: activeLoans.length,
      memberCount: members.length,
    };
  }

  // Calculate Share-out (Kabelano ea Chelete) for all members
  // Formula:
  // Total Group Fund = Total Savings + Accumulated Profit
  // Return on Savings Rate = Total Profit / Total Savings
  // For each member:
  // Member Profit = Member Savings * Return on Savings Rate
  // Member Net Payout = Member Savings + Member Profit - Unpaid Debt
  function calculateShareOut(members, savingsRecords, loans, manualProfitAdjustment = 0) {
    // 1. Calculate each member's individual savings
    const memberSavingsMap = {};
    members.forEach(m => {
      memberSavingsMap[m.id] = 0;
    });

    savingsRecords
      .filter(r => r.status === 'succeeded' || r.status === 'confirmed')
      .forEach(r => {
        if (memberSavingsMap[r.member_id] !== undefined) {
          memberSavingsMap[r.member_id] += (parseFloat(r.amount) || 0);
        }
      });

    const totalGroupSavings = Object.values(memberSavingsMap).reduce((sum, v) => sum + v, 0);

    // 2. Calculate total interest earned from loans
    let totalInterestEarned = 0;
    loans.forEach(loan => {
      const repaid = parseFloat(loan.amount_repaid) || 0;
      const principal = parseFloat(loan.principal) || 0;
      const expectedTotal = parseFloat(loan.total_repayable) || principal;
      const expectedInterest = Math.max(0, expectedTotal - principal);

      if (loan.status === 'repaid') {
        totalInterestEarned += expectedInterest;
      } else if (repaid > principal) {
        totalInterestEarned += (repaid - principal);
      }
    });

    // 3. Profit Pool
    const totalProfit = Math.max(0, totalInterestEarned + manualProfitAdjustment);

    // 4. Return Rate (Phaello ka Loti le bolokiloeng)
    const profitRate = totalGroupSavings > 0 ? (totalProfit / totalGroupSavings) : 0;
    const profitPercentage = (profitRate * 100).toFixed(2);

    // 5. Member active debt map
    const memberDebtMap = {};
    members.forEach(m => { memberDebtMap[m.id] = 0; });
    loans.filter(l => l.status === 'active').forEach(l => {
      const remaining = Math.max(0, (parseFloat(l.total_repayable) || 0) - (parseFloat(l.amount_repaid) || 0));
      if (memberDebtMap[l.member_id] !== undefined) {
        memberDebtMap[l.member_id] += remaining;
      }
    });

    // 6. Generate individual distribution
    const distributions = members.map(member => {
      const savings = Math.round((memberSavingsMap[member.id] || 0) * 100) / 100;
      const profitShare = Math.round((savings * profitRate) * 100) / 100;
      const unpaidDebt = Math.round((memberDebtMap[member.id] || 0) * 100) / 100;
      const grossPayout = Math.round((savings + profitShare) * 100) / 100;
      const netPayout = Math.max(0, Math.round((grossPayout - unpaidDebt) * 100) / 100);

      return {
        member_id: member.id,
        member_name: member.name,
        phone: member.phone,
        mpesa_number: member.mpesa_number,
        payhub_customer_id: member.payhub_customer_id,
        savings,
        profitShare,
        unpaidDebt,
        grossPayout,
        netPayout,
        payout_status: 'ready', // 'ready', 'paid', 'failed'
        payhub_payout_id: null,
      };
    });

    const totalNetPayout = distributions.reduce((sum, d) => sum + d.netPayout, 0);

    return {
      totalGroupSavings,
      totalProfit,
      profitRate,
      profitPercentage,
      totalNetPayout,
      distributions,
    };
  }

  // 3-Way Balance Check
  // Cash in Box + Bank/Mobile Money must match Ledger Records
  function verify3Way(cashBox, bankMobile, ledgerTotal) {
    const cash = parseFloat(cashBox) || 0;
    const bank = parseFloat(bankMobile) || 0;
    const ledger = parseFloat(ledgerTotal) || 0;
    const countedSum = Math.round((cash + bank) * 100) / 100;
    const expected = Math.round(ledger * 100) / 100;
    const diff = Math.round((countedSum - expected) * 100) / 100;
    const matched = Math.abs(diff) < 0.01;

    return {
      cash,
      bank,
      ledger,
      countedSum,
      difference: diff,
      matched,
      warning: matched ? null : 'Balance does not match - fix before moving on • Chelete ha e lumellane - lokisa pele le tsoela pele',
    };
  }

  // 50% Approval Check
  function check50PercentApproval(votesMap, eligibleCount) {
    const total = Math.max(1, parseInt(eligibleCount, 10) || 1);
    let yesCount = 0;
    if (votesMap && typeof votesMap === 'object') {
      Object.values(votesMap).forEach(v => { if (v) yesCount++; });
    }
    const percent = Math.round((yesCount / total) * 100);
    const approved = percent >= 50;
    return {
      yesCount,
      total,
      percent,
      approved,
      badgeText: approved ? `Approved (${yesCount}/${total} = ${percent}%)` : `Pending (${yesCount}/${total} = ${percent}% - Needs 50%)`,
    };
  }

  return {
    DEFAULT_INTEREST_RATE,
    calculateLoanTerms,
    getMaximumLoanLimit,
    calculateGroupMetrics,
    calculateShareOut,
    verify3Way,
    check50PercentApproval,
  };
})();
