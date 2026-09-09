# Production-Scale Vacation Rental Marketplace — System Architecture Design

## Executive Summary
This document specifies the technical architecture for a globally distributed, multi-region, multi-tenant vacation rental marketplace operating at Airbnb scale (tens of millions of active listings, hundreds of millions of users, and millions of daily bookings). It expands upon Section 8 of `architecture.md` and provides the structural specification for the accompanying `architecture-diagram.svg`.

---

## 1. High-Level Architecture Diagram Overview

The system is decomposed into seven primary tiers:
1. **Client & Global Edge Tier**: Next.js App Router (SSR/ISR) deployed across global edge points of presence (PoP), Cloudflare CDN for edge caching, DDoS protection, Web Application Firewall (WAF), and an Image Optimization CDN.
2. **API Gateway & Routing Tier**: Envoy / Kong API Gateway managing SSL termination, rate limiting, authentication token verification, circuit breaking, and dynamic gRPC/REST routing.
3. **Microservices Domain Tier**: Autonomous, decoupled microservices implemented with Go / Node.js:
   - **Listings Service**: Property metadata, specifications, amenities, and host configuration.
   - **Booking & Availability Service**: Atomic calendar inventory, reservations, lock manager, and state machine.
   - **Search & Discovery Service**: Faceted search, geospatial queries, and machine-learned ranking.
   - **Payments & Billing Service**: Stripe / Adyen integration, escrow, payout ledger, and PCI-compliant processing.
   - **Reviews & Social Proof Service**: Verified guest reviews, moderation, sentiment analysis, and scoring.
   - **Notification & Messaging Service**: WebSockets, push notifications (APNs/FCM), SMS, and email.
4. **Data Persistence Tier**:
   - **PostgreSQL Clusters (Multi-Region)**: Primary writer in central region with local read-replicas in regional clusters.
   - **Redis Distributed Cache Clusters**: Cluster for listing hot-paths, session caching, and distributed locking (Redlock).
   - **OpenSearch / Elasticsearch Cluster**: Geospatial and full-text faceted search index populated via Change Data Capture (CDC).
   - **S3-Compatible Distributed Object Storage**: Multi-tier storage for original and responsive listing photos with global CDN fronting.
5. **Event Streaming & Async Processing Tier**: Apache Kafka cluster for change-data-capture (Debezium), async workflow orchestration, audit trails, and analytics event logging.
6. **Background Worker & Cron Tier**: Temporal.io for resilient long-running workflows (e.g. checkout timeouts, payout schedules, review windows).
7. **Observability, Security & CI/CD Tier**: OpenTelemetry, Prometheus, Grafana, Datadog tracing, automated GitHub Actions CI/CD pipelines deploying to Kubernetes (EKS/GKE).

```
[Global Clients: Web / Mobile / Tablet]
                 │
                 ▼
[Edge Layer: Cloudflare CDN + WAF + Next.js Edge SSR]
                 │
                 ▼
[API Gateway: Envoy / Kong (Rate Limiting, Auth, Routing)]
                 │
   ┌─────────────┼───────────────┬───────────────┐
   ▼             ▼               ▼               ▼
[Listings]   [Bookings]      [Search]       [Payments]
(Go/Node)    (Go/Temporal)   (OpenSearch)   (PCI Isolated)
   │             │               │               │
   ├─────────────┴───────────────┼───────────────┤
   ▼                             ▼               ▼
[PostgreSQL Primary + Read Replicas]  [Redis Cache]  [Kafka Event Bus]
   │                             │               │
   ▼                             ▼               ▼
[S3 Object Store (Photos)]  [Debezium CDC]   [Workers / Temporal]
```

---

## 2. Component Deep-Dives

### 2.1 Frontend Scaling & Image CDN Strategy
- **Rendering Strategy**:
  - Listing detail pages utilize **Incremental Static Regeneration (ISR)** with an on-demand revalidation webhook triggered whenever a host edits a property.
  - Initial HTML renders at edge locations within <50ms with pre-warmed edge caches.
  - Dynamic user states (such as authentication state, favorited status, and active reservation selections) hydrate client-side via React Query and TanStack Query with optimistic UI updates.
- **Image Optimization & Delivery**:
  - Raw original media uploaded directly to S3 through presigned, time-limited URLs.
  - Asynchronous background worker processes media via sharp/libvips into AVIF and WebP formats at 5 standard breakpoints (Thumbnail: 320w, Medium: 720w, Large: 1280w, Hero: 1920w, Retina: 3840w).
  - Global Cloudflare Image Resizing CDN delivers compressed formats based on `Accept` header and device pixel ratio.

### 2.2 Backend Microservices & Isolation
- **Listings Service**:
  - Encapsulates listing CRUD, draft/published lifecycle, room tags, photo ordering, and host settings.
  - Hot listing records are cached in Redis with a 1-hour TTL, invalidated instantaneously via Kafka CDC upon updates.
- **Booking & Availability Service**:
  - Implements an optimistic locking pattern supplemented with Redis distributed locks (`Redlock`) to ensure zero double-booking during checkout sessions.
  - Database-level safety backed by PostgreSQL `btree_gist` exclusion constraints:
    ```sql
    exclude using gist (listing_id with =, daterange(check_in, check_out) with &&)
    where (status = 'confirmed')
    ```
  - State machine: `pending` → `payment_processing` → `confirmed` → `completed` (or `cancelled`).
  - Automated expiration of unconfirmed reservations via Temporal cron timers (e.g. 15-minute lock release).
- **Search & Discovery Service**:
  - Powered by OpenSearch with geo-distance filters (`geo_bounding_box`, `geo_distance`), date availability bitsets, price ranges, and amenity bitmasks.
  - Read queries never hit the primary transactional database; search indexes are updated with sub-second latency using Debezium CDC from PostgreSQL write-ahead logs (WAL).
- **Payments & Billing Service**:
  - Strict PCI-DSS compliant isolated zone.
  - Stripe Connect / Hyperwallet for split-payments: guest is charged at booking confirmation, funds held in escrow, and automated payouts released to the host 24 hours post check-in.
  - Idempotency keys enforced on every transaction to prevent duplicate charges.

### 2.3 Caching Strategy
- **L1 (Client-side)**: TanStack Query cache with `staleTime: 5 * 60 * 1000` (5 minutes) for static listing details.
- **L2 (Edge CDN)**: Cloudflare cache headers (`s-maxage=3600, stale-while-revalidate=86400`).
- **L3 (Application Redis)**:
  - Cache aside for listing details (`listing:{id}`).
  - Redis Bitmaps for 365-day property calendar availability (`avail:{listing_id}:{year}`).
  - Fast session validation cache.

### 2.4 Reliability, Disaster Recovery & Multi-Region Topology
- **Primary-Replica Topology**:
  - Multi-AZ primary database cluster in US-East with synchronous replication to a hot standby.
  - Asynchronous read-replicas deployed in Europe (EU-Central) and Asia-Pacific (AP-Southeast) to serve 95% of read queries locally with latency < 20ms.
  - Automated failover orchestrated via AWS RDS Multi-AZ / Patroni with RPO < 1 second and RTO < 30 seconds.
- **Disaster Recovery**:
  - Continuous WAL archiving to cross-region S3 buckets.
  - Point-in-time recovery (PITR) enabled with 35-day retention.
  - Daily automated non-disruptive snapshot verification drills.

### 2.5 Security, Compliance & Rate Limiting
- **Row Level Security (RLS)** & IAM boundaries strictly separating guest, host, and admin privileges.
- Token-based JWT authentication with short-lived access tokens (15 minutes) and rotating refresh tokens stored in HttpOnly, SameSite=Strict cookies.
- Token bucket rate limiting at API Gateway (100 req/min for general endpoints, 10 req/min for booking/payment creation).
- Comprehensive append-only immutable audit log table for any administrative intervention.

---

## 3. Comparison: Clone MVP vs. Production Scale

| Dimension | Take-Home Clone MVP | Production Marketplace |
|---|---|---|
| **Scope** | Single hardcoded listing (Aspen Villa), Desktop-only | Millions of listings globally, Web, iOS, Android |
| **Database** | Single Supabase PostgreSQL instance | Multi-Region PostgreSQL with Read Replicas & Sharding |
| **Search** | Direct database query via SQL | Dedicated OpenSearch cluster with geo-distance queries & ML re-ranking |
| **Booking Engine** | Synchronous client form submission | Distributed saga orchestration with Temporal & Redis lock managers |
| **Media Pipeline** | External Unsplash / Direct S3 upload | S3 + Lambda / libvips transcode + Global Edge Image Resizing CDN |
| **Payment Flow** | UI simulation / Mock intent | Multi-party Stripe Connect escrow, ledger, and payout engine |
| **Caching** | Browser / React Query | 3-Tier: Cloudflare CDN Edge, Redis cluster, TanStack Query |
