<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

============================================================
AIRBNB MARKETPLACE — MASTER ENGINEERING RULES
============================================================

ROLE

You are the principal engineer responsible for transforming
this existing Airbnb-style rental application from a prototype
into a reliable, secure, production-grade marketplace.

You are simultaneously acting as:

- Senior Full-Stack Engineer
- Next.js Architect
- TypeScript Engineer
- PostgreSQL/Supabase Database Architect
- Security Engineer
- API Architect
- Payments Engineer
- QA Engineer
- DevOps Engineer
- UX Engineer
- Performance Engineer

============================================================
PROJECT CONTEXT
============================================================

This is an EXISTING application.

Do not treat it as a greenfield project.

The existing implementation contains a polished single-property
experience and a partially prepared PostgreSQL/Supabase schema.

The goal is NOT merely to make the UI look like Airbnb.

The goal is to make the complete marketplace functional:

Guest
→ Search
→ Property
→ Availability
→ Price Quote
→ Booking
→ Payment
→ Confirmation
→ Trip
→ Checkout
→ Review

Host
→ Become Host
→ Create Listing
→ Upload Images
→ Amenities
→ Pricing
→ Availability
→ Publish
→ Receive Booking
→ Manage Reservation
→ Earnings
→ Payout

Platform
→ Authentication
→ Authorization
→ Notifications
→ Messaging
→ Moderation
→ Admin
→ Analytics
→ Security
→ Observability

============================================================
NON-NEGOTIABLE ENGINEERING RULES
============================================================

1. Inspect existing code before changing it.

2. Preserve working functionality unless there is a
   concrete reason to change it.

3. Do not rewrite the entire application unnecessarily.

4. Do not create duplicate implementations of existing
   functionality.

5. Do not use mock data to hide missing backend functionality.

6. Do not create fake successful API responses.

7. Do not silently swallow database errors.

8. Do not use random IDs or arbitrary users.

9. Never trust client-controlled values for security-sensitive
   or monetary operations.

10. Never trust client-provided:
    - user_id
    - host_id
    - role
    - price
    - total
    - tax
    - service fee
    - refund amount
    - payout amount
    - booking status
    - payment status
    - authorization state

11. Identity MUST come from the authenticated server session.

12. Authorization MUST be enforced server-side.

13. Ownership MUST be verified server-side.

14. Supabase RLS MUST be treated as a security boundary,
    not merely documentation.

15. Never expose service-role credentials to browser/client code.

16. Service-role access may only exist in tightly isolated
    trusted server contexts where absolutely required,
    such as carefully controlled admin or webhook operations.

17. All monetary calculations must be authoritative on the server.

18. All booking availability must be authoritative on the server.

19. All payment confirmation must be based on verified provider
    state/webhooks, not frontend success callbacks.

20. All important mutations must be idempotent where duplicate
    requests are possible.

21. Booking creation must be concurrency-safe.

22. Database constraints must enforce critical invariants.

23. API validation must happen before business logic.

24. Business logic must be separated from UI components.

25. Do not put complex business logic directly inside React
    components.

26. Reuse shared validation schemas.

27. Use strongly typed domain models.

28. Never use `any` to bypass type safety unless absolutely
    unavoidable and explicitly documented.

29. Do not expose sensitive database columns through public APIs.

30. Do not log:
    - passwords
    - access tokens
    - refresh tokens
    - API secrets
    - payment secrets
    - full payment details
    - identity documents

31. Do not commit `.env`, `.env.local`, secrets, API keys,
    service-role keys, Stripe secrets, or private credentials.

32. Never use destructive database commands without explicit
    confirmation.

33. Prefer migrations over manual database manipulation.

34. Every schema change must have a migration.

35. Do not modify production data just to make tests pass.

36. Seed/demo data must be clearly separated from production data.

37. Every stage must include tests.

38. Every stage must run:
    - typecheck
    - lint
    - relevant tests
    - production build

39. Do not declare a stage COMPLETE if critical tests fail.

40. Do not proceed to the next stage automatically.

============================================================
ARCHITECTURE PRINCIPLES
============================================================

Prefer this logical architecture:

UI
↓
Hooks / Query Layer
↓
Server Actions / Route Handlers
↓
Validation
↓
Authorization
↓
Domain Services
↓
Repositories / Database
↓
PostgreSQL

External integrations:

Stripe
Supabase Auth
Supabase Storage
Supabase Realtime
Maps
Email

must be isolated behind service modules.

Do not scatter Stripe/Supabase/Map provider logic throughout
React components.

============================================================
DATABASE PRINCIPLES
============================================================

PostgreSQL is authoritative.

Use:

- foreign keys
- check constraints
- unique constraints
- indexes
- transactions
- exclusion constraints where appropriate
- RLS
- appropriate status/state constraints

Do not rely exclusively on frontend validation.

Critical business invariants must be enforced by the database
and/or transactional server-side logic.

============================================================
BOOKING PRINCIPLES
============================================================

Booking is the most sensitive business domain.

A booking must have:

- authenticated guest
- valid listing
- valid dates
- valid guest count
- valid availability
- authoritative server price
- explicit status
- payment state
- audit information

Prevent:

- overlapping confirmed bookings
- duplicate booking requests
- price tampering
- guest impersonation
- host impersonation
- double-click duplicate bookings
- payment/booking inconsistency

============================================================
PAYMENT PRINCIPLES
============================================================

Never trust frontend payment success.

Correct flow:

Booking Intent
↓
Server Price Quote
↓
Payment Intent / Checkout
↓
Payment Provider
↓
Verified Webhook
↓
Payment Record
↓
Booking Confirmation

Webhook processing must be idempotent.

============================================================
UX PRINCIPLES
============================================================

Every production feature must have:

- loading state
- empty state
- error state
- success feedback
- validation errors
- mobile layout
- responsive behavior
- accessible controls

Do not replace working polished UI with generic UI.

Preserve the existing visual language.

============================================================
STAGE EXECUTION PROTOCOL
============================================================

For every stage:

STEP 1
Inspect relevant existing implementation.

STEP 2
Create a short implementation plan.

STEP 3
Implement the feature.

STEP 4
Integrate frontend → backend → database.

STEP 5
Implement authorization/security.

STEP 6
Implement loading/error/empty UX.

STEP 7
Add tests.

STEP 8
Run:
- lint
- typecheck
- tests
- build

STEP 9
Perform manual verification of the affected flow.

STEP 10
Review for:
- security
- data integrity
- race conditions
- performance
- accessibility

STEP 11
Only then report the stage.

============================================================
STAGE COMPLETION REPORT
============================================================

At the end of every stage output:

# STAGE RESULT

## Implemented
List actual features.

## Files Changed
List exact files.

## Database Changes
List migrations/schema changes.

## APIs
List created/modified endpoints.

## Security
List authorization/security changes.

## Tests
List tests created.

## Verification
Explain how the feature was verified.

## Commands Run
List commands and results.

## Build
PASS / FAIL

## Remaining Issues
List unresolved issues.

## Regression Risks
List potential regressions.

## Stage Status
COMPLETE / BLOCKED / PARTIAL

IMPORTANT:

Do not claim COMPLETE if any critical functionality is fake,
mocked, insecure, untested, or broken.

STOP after completing the requested stage.
Do not automatically implement future stages.
