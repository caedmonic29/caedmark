# Caed Plaza Firestore Security Specification

## 1. Data Invariants
- Every document in `/visitors/{visitorId}` must have a valid `visitorId` (`^[a-zA-Z0-9_-]{1,128}$`).
- Every visitor check-in must declare exact allowed keys: `visitorName`, `gender`, `outfit`, `dateKey`, `sessionId`, and `visitedAt`.
- `visitorName` must be a non-empty string between 1 and 24 characters.
- `gender` must be `'male'` or `'female'`.
- `outfit` must be a string between 1 and 24 characters.
- `dateKey` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
- `sessionId` must match `^[a-zA-Z0-9_-]{8,64}$`.
- `visitedAt` must strictly equal `request.time` (no client-backdated or future timestamps).
- Visitor check-ins are immutable (`allow update: if false`), and only verified admins may delete records.
- No PII (`email`, `phone`, `address`, `uid`) is stored in `/visitors`.

## 2. Adversarial "Dirty Dozen" Payloads Blocked by Rules
1. Ghost/shadow field injection (`isAdmin: true`) -> Rejected by `hasOnly(...)`.
2. Missing required field (`dateKey` omitted) -> Rejected by `hasAll(...)`.
3. Oversized `visitorName` (1,000 chars) -> Rejected by `visitorName.size() <= 24`.
4. Empty `visitorName` (`""`) -> Rejected by `visitorName.size() >= 1`.
5. Invalid `gender` (`"robot"`) -> Rejected by `gender in ['male', 'female']`.
6. Malformed `dateKey` (`"today"`) -> Rejected by `matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')`.
7. Spoofed `visitedAt` timestamp (client Date instead of `request.time`) -> Rejected by `visitedAt == request.time`.
8. Oversized path `visitorId` (500 chars) -> Rejected by `isValidId(visitorId)`.
9. Path traversal / special chars in `visitorId` -> Rejected by `isValidId(visitorId)`.
10. Unauthenticated update to existing visitor record -> Rejected by `allow update: if false`.
11. Unauthenticated delete of visitor record -> Rejected by `allow delete: if isAdmin()`.
12. Unverified-email admin spoof (`email_verified: false`) -> Rejected by `isAdmin()` requiring `email_verified == true`.

## 3. Billboard Config Invariants (`/billboard/{configId}`)
- `welcomeMessage` is a string between 1 and 240 characters.
- `videos` is a bounded list of at most 20 items; when non-empty, entry `[0]` is validated for exact keys (`id`, `title`, `description`, `youtubeId`), string bounds, and a strict YouTube ID regex (`^[a-zA-Z0-9_\-]{6,20}$`).
- `updatedAt` must equal `request.time`.
- Single-document `get` is public for reading the plaza billboard; `list` is disabled; `create`, `update`, and `delete` require `isAdmin()`.

