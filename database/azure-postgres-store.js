'use strict';
// Database adapter for Azure Database for PostgreSQL Flexible Server.
// This module is NOT wired into the current Express routes yet.
const crypto = require('node:crypto');
const { Pool } = require('pg');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 10 });
const uuid = () => crypto.randomUUID();
const hash = token => crypto.createHash('sha256').update(token).digest('hex');
const cents = amount => {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) throw new Error('Invalid amount');
  const n = Math.round(amount * 100);
  if (!Number.isSafeInteger(n)) throw new Error('Amount out of range');
  return n;
};
async function createGroup({ name, location, sfAmount, chairperson }) {
  if (!name?.trim() || !chairperson?.name?.trim() || !chairperson?.phone?.trim()) throw new Error('Group and chairperson details required');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const groupId = uuid(), memberId = uuid();
    await client.query('INSERT INTO groups(id,name,location,sf_amount_cents) VALUES($1,$2,$3,$4)', [groupId,name.trim(),location || '',cents(sfAmount)]);
    await client.query("INSERT INTO group_members(group_id,id,name,phone,role) VALUES($1,$2,$3,$4,'chairperson')",[groupId,memberId,chairperson.name.trim(),chairperson.phone.trim()]);
    await client.query('INSERT INTO group_state(group_id) VALUES($1)',[groupId]);
    await client.query('COMMIT');
    return { groupId, chairpersonId: memberId };
  } catch (e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}
async function createInvite(groupId, secretaryId, ttlHours = 24) {
  const token = crypto.randomBytes(32).toString('base64url');
  const id = uuid();
  const result = await pool.query(`INSERT INTO group_invitations(id,group_id,token_hash,created_by,expires_at)
    SELECT $1,m.group_id,$2,m.id,now()+($4 * interval '1 hour')
    FROM group_members m WHERE m.group_id=$3 AND m.id=$5 AND m.role='secretary' AND m.status='active'
    RETURNING id`,[id,hash(token),groupId,ttlHours,secretaryId]);
  if (!result.rowCount) throw new Error('Secretary permission required');
  return { token, inviteId: id };
}
async function joinByInvite(token, { name, phone }) {
  if (!name?.trim() || !phone?.trim()) throw new Error('Name and phone required');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const inv = await client.query(`SELECT group_id FROM group_invitations WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now() FOR UPDATE`,[hash(token)]);
    if (!inv.rowCount) throw new Error('Invalid or expired invitation');
    const groupId = inv.rows[0].group_id, memberId = uuid();
    await client.query("INSERT INTO group_members(group_id,id,name,phone,role) VALUES($1,$2,$3,$4,'member')",[groupId,memberId,name.trim(),phone.trim()]);
    await client.query('COMMIT');
    return { groupId, memberId, status: 'active' };
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}
async function readGroupState(groupId, memberId) {
  const result = await pool.query(`SELECT s.document,s.revision FROM group_state s
    JOIN group_members m ON m.group_id=s.group_id
    WHERE s.group_id=$1 AND m.id=$2 AND m.status='active'`,[groupId,memberId]);
  if (!result.rowCount) throw new Error('Group access denied');
  return result.rows[0];
}
async function updateGroupState(groupId, secretaryId, expectedRevision, document) {
  const result = await pool.query(`UPDATE group_state s SET document=$4::jsonb,revision=revision+1,updated_at=now()
    WHERE s.group_id=$1 AND s.revision=$3 AND EXISTS
    (SELECT 1 FROM group_members m WHERE m.group_id=$1 AND m.id=$2 AND m.role='secretary' AND m.status='active')
    RETURNING revision`,[groupId,secretaryId,expectedRevision,JSON.stringify(document)]);
  if (!result.rowCount) throw new Error('Permission denied or stale revision');
  return result.rows[0].revision;
}
module.exports = { pool, createGroup, createInvite, joinByInvite, readGroupState, updateGroupState };
