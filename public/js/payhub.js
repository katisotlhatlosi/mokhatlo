// PayHub API Integration Client for Mokhatlo SILC
// All money in/out calls MUST go through PayHub API

const PayHub = (function () {
  // Configurable base URL: either direct localhost:3000 or through Mokhatlo reverse proxy
  let baseUrl = localStorage.getItem('mokhatlo_payhub_url') || '/payhub-proxy';
  let isDirectUrl = false;
  let lastHealthStatus = { online: false, ping: null, error: null };
  const callHistory = [];

  function setBaseUrl(url) {
    baseUrl = url.trim().replace(/\/+$/, '');
    isDirectUrl = baseUrl.startsWith('http://') || baseUrl.startsWith('https://');
    localStorage.setItem('mokhatlo_payhub_url', baseUrl);
  }

  function getBaseUrl() {
    return baseUrl;
  }

  // Convert Lesotho Maloti (M) to cents (PayHub uses integer cents)
  // e.g. M 50.00 -> 5000 cents
  function malotiToCents(maloti) {
    const num = parseFloat(maloti);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100);
  }

  // Convert PayHub cents to Maloti
  // e.g. 5000 cents -> 50.00
  function centsToMaloti(cents) {
    const num = parseInt(cents, 10);
    if (isNaN(num)) return 0;
    return (num / 100).toFixed(2);
  }

  // Format currency with Lesotho Loti symbol 'M' (plural Maloti)
  function formatM(amount) {
    const num = parseFloat(amount);
    if (isNaN(num)) return 'M 0.00';
    return 'M ' + num.toLocaleString('en-LS', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Internal fetch helper with audit logging
  async function apiCall(endpoint, method = 'GET', body = null) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
    const url = `${baseUrl}${cleanEndpoint}`;
    const startTime = performance.now();

    const entry = {
      timestamp: new Date().toISOString(),
      method,
      endpoint: cleanEndpoint,
      requestPayload: body,
      responsePayload: null,
      status: null,
      durationMs: null,
      success: false,
    };

    try {
      const options = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      };

      if (body && ['POST', 'PUT', 'PATCH'].includes(method)) {
        options.body = JSON.stringify(body);
      }

      const res = await fetch(url, options);
      const duration = Math.round(performance.now() - startTime);
      entry.durationMs = duration;
      entry.status = res.status;

      let json;
      try {
        json = await res.json();
      } catch (err) {
        json = { raw: await res.text() };
      }

      entry.responsePayload = json;
      entry.success = res.ok && json.success !== false;

      callHistory.unshift(entry);
      if (callHistory.length > 50) callHistory.pop();

      if (!res.ok && !json.data) {
        const errorMsg = json.error ? json.error.message : `HTTP ${res.status}`;
        throw new Error(errorMsg);
      }

      return json;
    } catch (err) {
      entry.durationMs = Math.round(performance.now() - startTime);
      entry.error = err.message;
      entry.success = false;
      callHistory.unshift(entry);
      if (callHistory.length > 50) callHistory.pop();
      throw err;
    }
  }

  // 1. Health check
  async function checkHealth() {
    const startTime = performance.now();
    try {
      // First try proxy /health, fallback to direct localhost:3000 if needed
      let endpoint = '/health';
      let res;
      try {
        res = await apiCall(endpoint, 'GET');
      } catch (proxyErr) {
        // Fallback try direct localhost:3000
        const directRes = await fetch('http://localhost:3000/health', { method: 'GET' });
        res = await directRes.json();
        // If direct worked, switch base to direct
        setBaseUrl('http://localhost:3000');
      }

      const duration = Math.round(performance.now() - startTime);
      lastHealthStatus = {
        online: res && res.status === 'ok',
        ping: duration,
        error: null,
        data: res,
      };
      return lastHealthStatus;
    } catch (err) {
      lastHealthStatus = {
        online: false,
        ping: null,
        error: err.message,
        data: null,
      };
      return lastHealthStatus;
    }
  }

  // 2. Customer Management in PayHub
  async function createOrFindCustomer(member) {
    const email = member.email || `${member.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@mokhatlo.ls`;
    const phone = member.phone || member.mpesa_number || '+266 5800 0000';

    // 1. Check if customer already exists in PayHub
    try {
      const searchRes = await apiCall(`/api/customers?search=${encodeURIComponent(member.name)}`, 'GET');
      if (searchRes.success && searchRes.data && searchRes.data.length > 0) {
        const existing = searchRes.data.find(c => c.name.toLowerCase() === member.name.toLowerCase());
        if (existing) {
          return existing;
        }
      }
    } catch (e) {
      console.warn('Customer search warning:', e);
    }

    // 2. Create customer profile in PayHub
    const createRes = await apiCall('/api/customers', 'POST', {
      name: member.name,
      email: email,
      phone: phone,
      currency: 'LSL', // Lesotho Loti
    });

    const customer = createRes.data;

    // 3. Attach M-Pesa digital wallet payment method
    try {
      const cleanPhone = (member.mpesa_number || phone).replace(/[^0-9]/g, '');
      const last4 = cleanPhone.slice(-4) || '1234';

      await apiCall(`/api/customers/${customer.id}/payment-methods`, 'POST', {
        type: 'digital_wallet',
        brand: 'M-Pesa',
        last4: last4,
        is_default: true,
      });
    } catch (pmErr) {
      console.warn('Could not register M-Pesa payment method:', pmErr);
    }

    return customer;
  }

  // 3. Weekly Savings Charge via PayHub
  // Member pays their weekly savings into the Mokhatlo pool
  async function recordWeeklySavingsCharge({ customerId, amountMaloti, memberName, weekNumber, mokhatloName, metadata = {} }) {
    const cents = malotiToCents(amountMaloti);
    if (cents <= 0) {
      throw new Error('Savings amount must be greater than zero.');
    }

    const payload = {
      customer_id: customerId,
      amount: cents,
      currency: 'LSL',
      description: `Weekly Savings (Poloko ea Beke ${weekNumber}) - ${memberName} [${mokhatloName}]`,
      statement_descriptor: 'MOKHATLO*POLOKO',
      metadata: {
        type: 'weekly_savings',
        member_name: memberName,
        week: weekNumber,
        mokhatlo_name: mokhatloName,
        source: 'mokhatlo-silc-app',
        ...metadata,
      },
    };

    const res = await apiCall('/api/charges', 'POST', payload);
    return res.data;
  }

  // 4. Loan Payout / Disbursement via PayHub
  // Mokhatlo pays out an approved loan to the member's M-Pesa account
  async function disburseLoanPayout({ customerId, amountMaloti, memberName, mpesaNumber, loanId, mokhatloName, metadata = {} }) {
    const cents = malotiToCents(amountMaloti);
    if (cents <= 0) {
      throw new Error('Loan amount must be greater than zero.');
    }

    const payload = {
      customer_id: customerId,
      amount: cents,
      currency: 'LSL',
      destination_type: 'm-pesa',
      destination_number: mpesaNumber,
      description: `SILC Loan Disbursal (Kalimo ea Mokhatlo) - ${memberName} [Loan #${loanId}]`,
      metadata: {
        type: 'loan_disbursement',
        loan_id: loanId,
        member_name: memberName,
        mpesa_number: mpesaNumber,
        mokhatlo_name: mokhatloName,
        source: 'mokhatlo-silc-app',
        ...metadata,
      },
    };

    const res = await apiCall('/api/payouts', 'POST', payload);
    return res.data;
  }

  // 5. Loan Repayment Charge via PayHub
  // Member pays back their loan principal + interest via PayHub
  async function recordLoanRepaymentCharge({ customerId, amountMaloti, memberName, loanId, mokhatloName, isFullRepayment, metadata = {} }) {
    const cents = malotiToCents(amountMaloti);
    if (cents <= 0) {
      throw new Error('Repayment amount must be greater than zero.');
    }

    const payload = {
      customer_id: customerId,
      amount: cents,
      currency: 'LSL',
      description: `Loan Repayment (Tefo ea Kalimo #${loanId}) - ${memberName} [${mokhatloName}]`,
      statement_descriptor: 'MOKHATLO*KALIMO',
      metadata: {
        type: 'loan_repayment',
        loan_id: loanId,
        member_name: memberName,
        is_full_repayment: isFullRepayment,
        mokhatlo_name: mokhatloName,
        source: 'mokhatlo-silc-app',
        ...metadata,
      },
    };

    const res = await apiCall('/api/charges', 'POST', payload);
    return res.data;
  }

  // 6. Share-out Payout via PayHub
  // End of cycle: pay member's accumulated savings + profit share to their M-Pesa account
  async function disburseShareOutPayout({ customerId, amountMaloti, memberName, mpesaNumber, cycleNumber, savingsAmount, profitAmount, mokhatloName, metadata = {} }) {
    const cents = malotiToCents(amountMaloti);
    if (cents <= 0) {
      throw new Error('Share-out payout amount must be greater than zero.');
    }

    const payload = {
      customer_id: customerId,
      amount: cents,
      currency: 'LSL',
      destination_type: 'm-pesa',
      destination_number: mpesaNumber,
      description: `SILC Cycle Share-out (Kabelano ea Potoloho ${cycleNumber}) - ${memberName} [${mokhatloName}]`,
      metadata: {
        type: 'share_out_payout',
        cycle_number: cycleNumber,
        member_name: memberName,
        mpesa_number: mpesaNumber,
        savings_maloti: savingsAmount,
        profit_maloti: profitAmount,
        mokhatlo_name: mokhatloName,
        source: 'mokhatlo-silc-app',
        ...metadata,
      },
    };

    const res = await apiCall('/api/payouts', 'POST', payload);
    return res.data;
  }

  // 7. Ledger Transactions Query
  async function getTransactions(customerId = null, limit = 50) {
    let endpoint = `/api/transactions?limit=${limit}`;
    if (customerId) endpoint += `&customer_id=${customerId}`;
    const res = await apiCall(endpoint, 'GET');
    return res.data || [];
  }

  // 8. Analytics Query
  async function getAnalytics() {
    const res = await apiCall('/api/analytics/summary', 'GET');
    return res.data || {};
  }

  return {
    setBaseUrl,
    getBaseUrl,
    malotiToCents,
    centsToMaloti,
    formatM,
    checkHealth,
    getLastHealthStatus: () => lastHealthStatus,
    getCallHistory: () => callHistory,
    createOrFindCustomer,
    recordWeeklySavingsCharge,
    disburseLoanPayout,
    recordLoanRepaymentCharge,
    disburseShareOutPayout,
    getTransactions,
    getAnalytics,
  };
})();
