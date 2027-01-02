// Mokhatlo API Client, Session Token Storage & Real-Time SSE Sync

const BookApi = (function () {
  const TOKEN_KEY = 'mokhatlo_session_token_v3';
  let currentState = null;
  let currentSession = { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
  let eventSource = null;
  let listeners = {
    onState: null,
    onSyncStatus: null,
  };

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  }

  function getState() {
    return currentState;
  }

  function getSession() {
    return currentSession;
  }

  function isSecretary() {
    return Boolean(currentSession && currentSession.authenticated && currentSession.role === 'secretary' && currentState?.meeting?.active);
  }

  async function apiRequest(url, method = 'GET', body = null) {
    const headers = { Accept: 'application/json' };
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (body !== null && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== null && method !== 'GET' ? JSON.stringify(body) : undefined,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      const msg = (json && json.error && json.error.message) || `Request failed (${res.status})`;
      throw new Error(msg);
    }

    if (json.data) {
      currentState = json.data;
    }
    if (json.session) {
      currentSession = json.session;
    }
    return json;
  }

  async function refreshAll() {
    const json = await apiRequest('/api/state', 'GET');
    if (listeners.onState && currentState) {
      listeners.onState(currentState, currentSession);
    }
    return json;
  }

  async function refreshSession() {
    try {
      const json = await apiRequest('/api/auth/session', 'GET');
      if (json.session) currentSession = json.session;
    } catch (e) {
      currentSession = { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
    }
    return currentSession;
  }

  async function loginSecretary(pin) {
    const json = await apiRequest('/api/auth/login-secretary', 'POST', { pin });
    setToken(json.token);
    currentSession = json.session;
    if (listeners.onState && currentState) listeners.onState(currentState, currentSession);
    return json.session;
  }

  async function loginMember(identifier) {
    const json = await apiRequest('/api/auth/login-member', 'POST', { identifier });
    setToken(json.token);
    currentSession = json.session;
    if (listeners.onState && currentState) listeners.onState(currentState, currentSession);
    return json.session;
  }

  async function logout() {
    try {
      await apiRequest('/api/auth/logout', 'POST', {});
    } catch (e) {
      // ignore
    }
    setToken('');
    currentSession = { authenticated: false, role: 'view_only', memberId: null, memberName: 'Guest (View Only)' };
    if (listeners.onState && currentState) listeners.onState(currentState, currentSession);
  }

  function connectRealtime({ onState, onSyncStatus }) {
    listeners.onState = onState;
    listeners.onSyncStatus = onSyncStatus;

    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }

    eventSource = new EventSource('/api/events');

    eventSource.onopen = () => {
      if (listeners.onSyncStatus) listeners.onSyncStatus(true);
    };

    eventSource.addEventListener('state_update', async (evt) => {
      try {
        const nextState = JSON.parse(evt.data);
        currentState = nextState;
        await refreshSession();
        if (listeners.onSyncStatus) listeners.onSyncStatus(true);
        if (listeners.onState) listeners.onState(currentState, currentSession);
      } catch (e) {
        console.error('Failed to process SSE state_update:', e);
      }
    });

    eventSource.onerror = () => {
      if (listeners.onSyncStatus) listeners.onSyncStatus(false);
    };
  }

  return {
    getState,
    getSession,
    isSecretary,
    refreshAll,
    refreshSession,
    loginSecretary,
    loginMember,
    logout,
    connectRealtime,
    addManualEntry: (book, payload) => apiRequest(`/api/cashbooks/${book}/manual`, 'POST', payload),
    updateManualEntry: (book, id, payload) => apiRequest(`/api/cashbooks/${book}/manual/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteManualEntry: (book, id) => apiRequest(`/api/cashbooks/${book}/manual/${encodeURIComponent(id)}`, 'DELETE'),
    loginChairperson: async (pin) => {
      const json = await apiRequest('/api/auth/login-chairperson', 'POST', { pin });
      setToken(json.token); currentSession = json.session;
      if (listeners.onState && currentState) listeners.onState(currentState, currentSession);
      return json.session;
    },
    startMeeting: (date) => apiRequest('/api/meeting/start', 'POST', { date }),
    endMeeting: () => apiRequest('/api/meeting/end', 'POST', {}),
    changeChairpersonPin: (currentPin, newPin) => apiRequest('/api/auth/change-chairperson-pin', 'POST', { currentPin, newPin }),
      addManualLog: (payload) => apiRequest('/api/log/manual', 'POST', payload),
      saveAttendance: (memberId,status) => apiRequest(`/api/meeting/attendance/${encodeURIComponent(memberId)}`, 'PUT', {status}),
    // CRUD helpers
    changePin: (currentPin, newPin) => apiRequest('/api/auth/change-pin', 'POST', { currentPin, newPin }),
    addMember: (payload) => apiRequest('/api/members', 'POST', payload),
    updateMember: (id, payload) => apiRequest(`/api/members/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteMember: (id) => apiRequest(`/api/members/${encodeURIComponent(id)}`, 'DELETE'),

    addSfEntry: (payload) => apiRequest('/api/sf-ledger', 'POST', payload),
    updateSfEntry: (id, payload) => apiRequest(`/api/sf-ledger/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteSfEntry: (id) => apiRequest(`/api/sf-ledger/${encodeURIComponent(id)}`, 'DELETE'),

    addSavings: (payload) => apiRequest('/api/savings', 'POST', payload),
    updateSavings: (id, payload) => apiRequest(`/api/savings/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteSavings: (id) => apiRequest(`/api/savings/${encodeURIComponent(id)}`, 'DELETE'),

    addSfPayout: (payload) => apiRequest('/api/sf-payouts', 'POST', payload),
    updateSfPayout: (id, payload) => apiRequest(`/api/sf-payouts/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteSfPayout: (id) => apiRequest(`/api/sf-payouts/${encodeURIComponent(id)}`, 'DELETE'),

    addFine: (payload) => apiRequest('/api/fines', 'POST', payload),
    updateFine: (id, payload) => apiRequest(`/api/fines/${encodeURIComponent(id)}`, 'PUT', payload),
    deleteFine: (id) => apiRequest(`/api/fines/${encodeURIComponent(id)}`, 'DELETE'),

    addLoan: (payload) => apiRequest('/api/loans', 'POST', payload),
    updateLoan: (id, payload) => apiRequest(`/api/loans/${encodeURIComponent(id)}`, 'PUT', payload),
    repayLoan: (id, payload) => apiRequest(`/api/loans/${encodeURIComponent(id)}/repay`, 'POST', payload),
    deleteLoan: (id) => apiRequest(`/api/loans/${encodeURIComponent(id)}`, 'DELETE'),
  };
})();
