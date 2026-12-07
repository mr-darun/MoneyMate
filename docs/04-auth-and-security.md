# 04 — Authentication, Authorization & Security Architecture

## 1. Authentication Flow (Dual-Token Model)

MoneyMate separates short-lived **Access Tokens** (stateless JWT) from long-lived **Refresh Tokens** (stateful, rotatable, stored hashed in MongoDB):

```
[Client]                                    [Server]
   │                                           │
   ├─ POST /auth/login ───────────────────────►│ Verify email + bcrypt(password)
   │                                           │ Create RefreshToken (familyId, SHA-256 hash)
   │◄─ 200 { accessToken, user } ──────────────┤ Set HttpOnly Cookie: mm_refresh
   │                                           │
   ├─ GET /transactions (Bearer accessToken) ─►│ Verify JWT signature + exp -> req.user
   │◄─ 401 TOKEN_EXPIRED ──────────────────────┤
   │                                           │
   ├─ POST /auth/refresh (with mm_refresh) ───►│ Hash cookie -> lookup RefreshToken
   │                                           │ If revokedAt != null -> REUSE DETECTED!
   │                                           │   Revoke entire familyId & return 401
   │                                           │ Else mark old token revoked, issue new pair
   │◄─ 200 { accessToken } + new mm_refresh ───┤
```

### Token Parameters
- **Access Token**:
  - Algorithm: `HS256` (signed with `JWT_ACCESS_SECRET`, minimum 32 random bytes)
  - TTL: `15m`
  - Payload: `{ sub: userId, type: 'access' }` (no PII like email or sensitive metadata)
  - Client storage: **In-memory React state/module variable only** (never `localStorage` or `sessionStorage`, mitigating XSS token exfiltration).
- **Refresh Token**:
  - Cryptographically random 48-byte opaque token (or JWT signed with `JWT_REFRESH_SECRET`)
  - TTL: `7d`
  - Cookie attributes: `HttpOnly: true`, `Secure: NODE_ENV === 'production'`, `SameSite: 'lax'`, `Path: '/api/v1/auth'`
  - Database storage: SHA-256 hash only (`tokenHash`), never plaintext.
- **Reuse Detection**: If a previously rotated refresh token is presented again, the server immediately revokes every token sharing that `familyId`, forcing re-authentication.

## 2. Password Security

- Hashing library: `bcrypt` with cost factor `12` (`BCRYPT_ROUNDS=12`).
- Password policy:
  - Minimum 8 characters, maximum 128 characters
  - Must contain at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character
  - `passwordHash` has `select: false` in Mongoose and is explicitly stripped in `toJSON` transforms.
- Password change invalidates all existing `refresh_tokens` for the user.

## 3. Authorization & Multi-Tenant Data Isolation

MoneyMate enforces **owner-only access** across every API endpoint:

1. **`requireAuth` Middleware**:
   - Extracts Bearer token from `Authorization` header.
   - Verifies signature, expiration, and token type (`access`).
   - Confirms user exists and `isActive === true`.
   - Attaches `req.user = { id, currency, timezone, monthStartDay }`.
2. **Query-Level Scoping (IDOR Prevention)**:
   - Services **never** accept `userId` from `req.body`, `req.query`, or `req.params`.
   - Every Mongoose read, update, and delete uses `{ _id: resourceId, userId: req.user.id }`.
   - Cross-references (e.g., `categoryId` or `goalId` supplied when creating a transaction) are verified to belong to `req.user.id` before persisting.
3. **Uniform Error Responses on Ownership Mismatch**:
   - Queries filtered by `{ _id, userId }` return `404 Not Found` if not matched, preventing resource-existence enumeration.

## 4. API & Infrastructure Hardening

| Layer | Control |
| :--- | :--- |
| **HTTP Headers** | `helmet()` with strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` |
| **CORS** | Explicit allowlist from `CORS_ORIGIN` env var with `credentials: true` |
| **Rate Limiting** | Global API limiter (e.g., 120 req/min/IP); strict auth limiter on `/auth/login`, `/auth/register`, `/auth/refresh` (10 req/15min/IP); dedicated AI limiter (20 req/hour/user) |
| **NoSQL Injection** | Express query/body validation rejecting `$` / `.` operators in keys + Mongoose schema casting + `strictQuery: true` |
| **Payload Size** | `express.json({ limit: '100kb' })` to prevent memory-exhaustion payloads |
| **CSV Formula Injection** | `GET /transactions/export` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with a single quote `'` |
| **Secret Hygiene** | `.env` gitignored; `.env.example` documents placeholders only; frontend bundle audited to contain zero secrets |
