# Mokhatlo multi-group and Azure PostgreSQL foundation

**Status: backend foundation only, NOT integrated into Mokhatlo's existing server, UI, authentication or real-time stream. Do not deploy as a replacement application.**

- `schema.sql`: group-scoped members, invites, sessions, transactions, state and audit tables.
- `azure-postgres-store.js`: parameterized Node.js `pg` adapter with group access checks and optimistic revision updates.

## Azure setup
1. Provision **Azure Database for PostgreSQL Flexible Server**, create a database, and permit connections from your Render service IP/network.
2. Apply `schema.sql` to the database using `psql` or Azure Query Editor.
3. In Render, set secret `DATABASE_URL` to your PostgreSQL connection URI. Never commit credentials.
4. Install dependency `npm install pg` and commit both `package.json` and `package-lock.json`.
5. Configure a trusted CA chain for TLS verification. The adapter uses `rejectUnauthorized: true`.

## Integration still required before production
- Replace global singleton state manager with request-scoped group managers; authenticate sessions and resolve group from the authenticated identity, **never from a caller-supplied group ID alone**.
- Route SSE subscriptions by authorized group, not a global broadcast.
- Migrate existing JSON data into one group, preserving IDs, amounts, PIN hashes and audit history; take a backup first.
- Wire register-group, QR invite, join and member approval UI to authenticated endpoints. Generate QR from the short-lived invite URL using a QR library.
- Enforce meeting lock and chairperson PIN in database-backed writes.
- Create per-group automated SF obligations at every sitting, including absent active members.
- Add tests for cross-group access, invite expiration, concurrent writes and migration rollback.

The `joinByInvite` function currently registers a member immediately; production should add Secretary approval before granting access to financial records.
