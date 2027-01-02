const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { stateManager } = require('./state-manager');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return (req.headers['x-session-token'] || '').toString().trim() || null;
}

function sendError(res, err, defaultStatus = 400) {
  const msg = err && err.message ? err.message : 'Request failed';
  const status = msg.startsWith('View Only') ? 403 : defaultStatus;
  res.status(status).json({
    success: false,
    error: { message: msg },
  });
}

// ==================== REAL-TIME SSE STREAM ====================
const sseClients = new Set();

function broadcastState(publicState) {
  const payload = `event: state_update\ndata: ${JSON.stringify(publicState)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch (e) {
      sseClients.delete(res);
    }
  }
}

stateManager.on('state_changed', (publicState) => {
  broadcastState(publicState);
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  sseClients.add(res);
  res.write(`event: state_update\ndata: ${JSON.stringify(stateManager.getPublicState())}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch (e) {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// ==================== STATE & AUTH ====================

app.get('/api/state', (req, res) => {
  const token = extractToken(req);
  res.json({
    success: true,
    data: stateManager.getPublicState(),
    session: stateManager.getSession(token),
  });
});

app.get('/api/auth/session', (req, res) => {
  const token = extractToken(req);
  res.json({
    success: true,
    session: stateManager.getSession(token),
  });
});

app.post('/api/auth/login-secretary', (req, res) => {
  try {
    const result = stateManager.loginSecretary(req.body?.pin);
    res.json({ success: true, ...result });
  } catch (err) {
    sendError(res, err, 401);
  }
});

app.post('/api/auth/login-member', (req, res) => {
  try {
    const result = stateManager.loginMember(req.body?.identifier);
    res.json({ success: true, ...result });
  } catch (err) {
    sendError(res, err, 404);
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  stateManager.logout(token);
  res.json({
    success: true,
    session: stateManager.getSession(null),
  });
});

app.post('/api/auth/change-pin', (req, res) => {
  try {
    const token = extractToken(req);
    stateManager.changeSecretaryPin(token, req.body?.currentPin, req.body?.newPin);
    res.json({ success: true, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// Chairperson meeting controls. The Secretary cannot call these endpoints.
app.post('/api/auth/login-chairperson', (req, res) => {
  try { res.json({ success: true, ...stateManager.loginChairperson(req.body?.pin) }); }
  catch (err) { sendError(res, err, 401); }
});
app.post('/api/auth/change-chairperson-pin', (req, res) => {
  try { stateManager.changeChairpersonPin(extractToken(req), req.body?.currentPin, req.body?.newPin);
    res.json({ success: true, data: stateManager.getPublicState() }); }
  catch (err) { sendError(res, err); }
});
app.post('/api/meeting/start', (req, res) => {
  try { const item = stateManager.startMeeting(extractToken(req), req.body?.date);
    res.json({ success: true, item, data: stateManager.getPublicState() }); }
  catch (err) { sendError(res, err); }
});
app.post('/api/meeting/end', (req, res) => {
  try { const item = stateManager.endMeeting(extractToken(req));
    res.json({ success: true, item, data: stateManager.getPublicState() }); }
  catch (err) { sendError(res, err); }
});
app.put('/api/meeting/attendance/:memberId', (req,res) => {
  try { const item = stateManager.saveAttendance(extractToken(req),req.params.memberId,req.body?.status);res.json({success:true,item,data:stateManager.getPublicState()}); }
  catch(err) {sendError(res,err);} 
});
// ==================== TAB 1: REGISTER ====================

app.post('/api/members', (req, res) => {
  try {
    const member = stateManager.addMember(extractToken(req), req.body || {});
    res.json({ success: true, item: member, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/members/:id', (req, res) => {
  try {
    const member = stateManager.updateMember(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item: member, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/members/:id', (req, res) => {
  try {
    const result = stateManager.deleteMember(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// ==================== TAB 2: SOCIAL FUND (SF) LEDGER ====================

app.post('/api/sf-ledger', (req, res) => {
  try {
    const item = stateManager.addSfEntry(extractToken(req), req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/sf-ledger/:id', (req, res) => {
  try {
    const item = stateManager.updateSfEntry(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/sf-ledger/:id', (req, res) => {
  try {
    const result = stateManager.deleteSfEntry(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// ==================== TAB 3: SAVINGS ====================

app.post('/api/savings', (req, res) => {
  try {
    const item = stateManager.addSavingsEntry(extractToken(req), req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/savings/:id', (req, res) => {
  try {
    const item = stateManager.updateSavingsEntry(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/savings/:id', (req, res) => {
  try {
    const result = stateManager.deleteSavingsEntry(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// ==================== TAB 4: SOCIAL FUND PAYOUT BOOK ====================

app.post('/api/sf-payouts', (req, res) => {
  try {
    const item = stateManager.addSfPayout(extractToken(req), req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/sf-payouts/:id', (req, res) => {
  try {
    const item = stateManager.updateSfPayout(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/sf-payouts/:id', (req, res) => {
  try {
    const result = stateManager.deleteSfPayout(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// ==================== TAB 5: FINES DUE LEDGER ====================

app.post('/api/fines', (req, res) => {
  try {
    const item = stateManager.addFine(extractToken(req), req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/fines/:id', (req, res) => {
  try {
    const item = stateManager.updateFine(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/fines/:id', (req, res) => {
  try {
    const result = stateManager.deleteFine(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

// ==================== TAB 6: LOANS DISBURSEMENT LEDGER ====================

app.post('/api/loans', (req, res) => {
  try {
    const item = stateManager.addLoan(extractToken(req), req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.put('/api/loans/:id', (req, res) => {
  try {
    const item = stateManager.updateLoan(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/loans/:id/repay', (req, res) => {
  try {
    const item = stateManager.recordLoanRepayment(extractToken(req), req.params.id, req.body || {});
    res.json({ success: true, item, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/loans/:id', (req, res) => {
  try {
    const result = stateManager.deleteLoan(extractToken(req), req.params.id);
    res.json({ success: true, ...result, data: stateManager.getPublicState() });
  } catch (err) {
    sendError(res, err);
  }
});

  // Manual cashbook rows only. Computed rows have no writable endpoint.
  app.post('/api/cashbooks/:book/manual', (req, res) => {
    try { const item = stateManager.addManualEntry(extractToken(req), req.params.book, req.body || {});
      res.json({ success: true, item, data: stateManager.getPublicState() }); }
    catch (err) { sendError(res, err); }
  });
  app.put('/api/cashbooks/:book/manual/:id', (req, res) => {
    try { const item = stateManager.updateManualEntry(extractToken(req), req.params.book, req.params.id, req.body || {});
      res.json({ success: true, item, data: stateManager.getPublicState() }); }
    catch (err) { sendError(res, err); }
  });
  app.delete('/api/cashbooks/:book/manual/:id', (req, res) => {
    try { const result = stateManager.deleteManualEntry(extractToken(req), req.params.book, req.params.id);
      res.json({ success: true, ...result, data: stateManager.getPublicState() }); }
    catch (err) { sendError(res, err); }
  });
  app.post('/api/log/manual', (req,res) => {
    try { const item = stateManager.addManualLog(extractToken(req), req.body || {}); res.json({success:true,item,data:stateManager.getPublicState()}); }
    catch(err) { sendError(res,err); }
  });
// ==================== SYSTEM STATUS ====================

app.get('/api/system-status', (req, res) => {
  res.json({
    mokhatlo: {
      status: 'online',
      version: '3.0.0',
      service: 'Mokhatlo Digital Record Book (10 Tabs)',
      port: PORT,
      connected_clients: sseClients.size,
    },
  });
});

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Fallback to index.html for SPA routing
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`
======================================================
  Mokhatlo - Digital Record-Keeping Book (10 Tabs)
======================================================
  * Web App running at:  http://localhost:${PORT}
  * Real-Time Sync:      SSE /api/events active
  * Built for:           Lesotho SILC (Mekhatlo ea Poloko)
======================================================
  `);
});
