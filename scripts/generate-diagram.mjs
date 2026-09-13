import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Airbnb Marketplace — System Architecture</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #090D16;
      color: #F1F5F9;
      width: 1680px;
      height: 1220px;
      padding: 32px 40px;
      overflow: hidden;
      position: relative;
    }

    /* Ambient background glows */
    .glow-1 {
      position: absolute;
      top: -100px;
      left: 20%;
      width: 500px;
      height: 300px;
      background: radial-gradient(circle, rgba(255, 56, 92, 0.12) 0%, rgba(0,0,0,0) 70%);
      pointer-events: none;
    }
    .glow-2 {
      position: absolute;
      bottom: -50px;
      right: 15%;
      width: 600px;
      height: 350px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, rgba(0,0,0,0) 70%);
      pointer-events: none;
    }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: linear-gradient(135deg, #161F30 0%, #0F172A 100%);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 14px;
      padding: 16px 28px;
      margin-bottom: 22px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .logo-badge {
      width: 44px;
      height: 44px;
      background: linear-gradient(135deg, #FF385C, #E00B41);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      font-size: 22px;
      color: white;
      box-shadow: 0 4px 12px rgba(255, 56, 92, 0.4);
    }
    .header-title h1 {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .header-title p {
      font-size: 13px;
      color: #94A3B8;
      margin-top: 3px;
    }
    .tech-badges {
      display: flex;
      gap: 8px;
    }
    .badge {
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #CBD5E1;
    }
    .badge.accent {
      background: rgba(255, 56, 92, 0.15);
      border-color: rgba(255, 56, 92, 0.3);
      color: #FFA4B2;
    }

    /* Main Grid Structure */
    .grid-container {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    /* Layer Containers */
    .layer-card {
      background: #111827;
      border: 1px solid #1E293B;
      border-radius: 12px;
      padding: 14px 20px;
      position: relative;
    }
    .layer-title-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      padding-bottom: 8px;
    }
    .layer-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #94A3B8;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .layer-indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }

    /* Tier 1: User / Browser */
    .clients-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 16px;
    }
    .client-card {
      background: #172033;
      border: 1px solid #2B384E;
      border-radius: 10px;
      padding: 12px 16px;
    }
    .client-card.guest { border-top: 3px solid #FF385C; }
    .client-card.host { border-top: 3px solid #38BDF8; }
    .client-card.admin { border-top: 3px solid #A855F7; }

    .card-header-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .card-heading {
      font-size: 13px;
      font-weight: 700;
      color: #F8FAFC;
    }
    .card-tag {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.05);
      color: #94A3B8;
    }
    .client-features {
      font-size: 11px;
      color: #94A3B8;
      line-height: 1.5;
    }
    .client-features strong {
      color: #CBD5E1;
    }

    /* Tier 2: Next.js App Router & Auth Boundary */
    .app-router-layout {
      display: grid;
      grid-template-columns: 1.2fr 0.9fr 1.5fr;
      gap: 16px;
    }
    .router-box {
      background: #141D2E;
      border: 1px solid #253349;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .box-title {
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .box-title.blue { color: #38BDF8; }
    .box-title.amber { color: #FBBF24; }
    .box-title.green { color: #34D399; }
    .box-title.purple { color: #C084FC; }
    .box-content {
      font-size: 11px;
      color: #94A3B8;
      line-height: 1.45;
    }

    /* Tier 3: API Routes */
    .api-routes-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
    }
    .api-col {
      background: #131B2B;
      border: 1px solid #1E293B;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .api-col-title {
      font-size: 11px;
      font-weight: 700;
      color: #E2E8F0;
      margin-bottom: 6px;
      border-bottom: 1px solid #243044;
      padding-bottom: 4px;
      display: flex;
      justify-content: space-between;
    }
    .api-route-pill {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10px;
      color: #93C5FD;
      background: rgba(59, 130, 246, 0.1);
      border-radius: 4px;
      padding: 2px 4px;
      margin-bottom: 4px;
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .api-subtext {
      font-size: 10px;
      color: #64748B;
      line-height: 1.3;
    }

    /* Tier 4: Domain & Business Services */
    .services-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 12px;
    }
    .service-card {
      background: #141C2E;
      border: 1px solid #253349;
      border-radius: 8px;
      padding: 10px 12px;
      position: relative;
    }
    .service-card.booking { border-left: 3px solid #F43F5E; }
    .service-card.host { border-left: 3px solid #38BDF8; }
    .service-card.payment { border-left: 3px solid #10B981; }
    .service-card.email { border-left: 3px solid #818CF8; }
    .service-card.cache { border-left: 3px solid #EF4444; }
    .service-card.admin { border-left: 3px solid #A855F7; }

    .service-title {
      font-size: 12px;
      font-weight: 700;
      color: #F1F5F9;
      margin-bottom: 4px;
    }
    .service-badge {
      font-size: 9px;
      font-weight: 600;
      color: #94A3B8;
      background: rgba(255, 255, 255, 0.05);
      padding: 2px 5px;
      border-radius: 3px;
      margin-bottom: 6px;
      display: inline-block;
    }
    .service-list {
      font-size: 10px;
      color: #94A3B8;
      line-height: 1.4;
      list-style: none;
    }
    .service-list li {
      margin-bottom: 2px;
    }
    .service-list li::before {
      content: "• ";
      color: #64748B;
    }

    /* Tier 5: Persistence & External Integrations */
    .persistence-grid {
      display: grid;
      grid-template-columns: 2.2fr 1fr 1fr 1fr 1fr;
      gap: 14px;
    }
    .persist-card {
      background: #131A29;
      border: 1px solid #233045;
      border-radius: 10px;
      padding: 12px 14px;
    }
    .persist-card.postgres {
      border-top: 3px solid #34D399;
      background: linear-gradient(180deg, #132225 0%, #111A27 100%);
    }
    .persist-card.auth { border-top: 3px solid #38BDF8; }
    .persist-card.storage { border-top: 3px solid #F59E0B; }
    .persist-card.redis { border-top: 3px solid #EF4444; }
    .persist-card.stripe { border-top: 3px solid #6366F1; }

    .persist-title {
      font-size: 12px;
      font-weight: 700;
      color: #F8FAFC;
      margin-bottom: 4px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .persist-subtitle {
      font-size: 10px;
      color: #64748B;
      margin-bottom: 8px;
    }
    .tables-chip-cloud {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-bottom: 8px;
    }
    .table-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9px;
      background: rgba(52, 211, 153, 0.1);
      border: 1px solid rgba(52, 211, 153, 0.2);
      color: #6EE7B7;
      padding: 2px 5px;
      border-radius: 4px;
    }
    .constraint-pill {
      font-size: 9.5px;
      background: rgba(244, 63, 94, 0.12);
      border: 1px solid rgba(244, 63, 94, 0.25);
      color: #FDA4AF;
      padding: 4px 6px;
      border-radius: 4px;
      line-height: 1.3;
      margin-top: 4px;
    }

    /* Workflows Footer Legend */
    .footer-workflows {
      background: #0E1524;
      border: 1px solid #1E293B;
      border-radius: 10px;
      padding: 12px 20px;
      display: grid;
      grid-template-columns: 1fr 1.2fr 1fr 1fr;
      gap: 16px;
    }
    .flow-item {
      font-size: 10.5px;
      line-height: 1.45;
    }
    .flow-title {
      font-weight: 700;
      color: #E2E8F0;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .flow-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .flow-steps {
      color: #94A3B8;
    }
    .flow-steps code {
      font-family: ui-monospace, monospace;
      font-size: 9.5px;
      color: #CBD5E1;
      background: rgba(255,255,255,0.06);
      padding: 1px 3px;
      border-radius: 2px;
    }

  </style>
</head>
<body>

  <div class="glow-1"></div>
  <div class="glow-2"></div>

  <!-- HEADER -->
  <div class="header">
    <div class="header-left">
      <div class="logo-badge">P</div>
      <div class="header-title">
        <h1>Playpower Airbnb Marketplace — System Architecture</h1>
        <p>Production-Grade Implementation Diagram · Next.js 15 App Router + Supabase + Upstash + Stripe + Resend</p>
      </div>
    </div>
    <div class="tech-badges">
      <span class="badge accent">Next.js 15.2 (React 19)</span>
      <span class="badge">Supabase Auth &amp; PostgreSQL</span>
      <span class="badge">Drizzle ORM</span>
      <span class="badge">Upstash Redis</span>
      <span class="badge">Stripe + Demo Mode</span>
      <span class="badge">Resend Email</span>
    </div>
  </div>

  <div class="grid-container">

    <!-- 1. CLIENT & BROWSER TIER -->
    <div class="layer-card">
      <div class="layer-title-bar">
        <div class="layer-title">
          <span class="layer-indicator" style="background: #FF385C;"></span>
          Tier 1: Client &amp; Web Browser
        </div>
        <div style="font-size: 11px; color: #64748B;">Client-Side Execution · TanStack React Query · React Hook Form + Zod</div>
      </div>
      <div class="clients-grid">
        <div class="client-card guest">
          <div class="card-header-line">
            <span class="card-heading">Guest User Experience</span>
            <span class="card-tag">Role: guest</span>
          </div>
          <p class="client-features">
            <strong>Discovery &amp; Search:</strong> Faceted search bar, location &amp; date filters, price slider.<br>
            <strong>Listing Page:</strong> 5-tile photo grid, interactive PhotoTour overlay &amp; Lightbox modal.<br>
            <strong>Booking Widget:</strong> Sticky BookingCard with dynamic price quote &amp; guest count picker.<br>
            <strong>Trips &amp; Reviews:</strong> Active reservations overview, cancellation, review authoring.
          </p>
        </div>

        <div class="client-card host">
          <div class="card-header-line">
            <span class="card-heading">Host Portal &amp; Management</span>
            <span class="card-tag">Role: host</span>
          </div>
          <p class="client-features">
            <strong>Listing Wizard:</strong> Multi-step creation (/become-host) with amenities &amp; room specs.<br>
            <strong>Photo Manager:</strong> Direct-to-Supabase Storage image uploader with room tagging.<br>
            <strong>Calendar &amp; Pricing:</strong> Base night pricing, cleaning fee configuration.<br>
            <strong>Host Operations:</strong> Incoming guest reservations, check-in schedules, earnings ledger.
          </p>
        </div>

        <div class="client-card admin">
          <div class="card-header-line">
            <span class="card-heading">Admin &amp; Operations Control</span>
            <span class="card-tag">Role: admin</span>
          </div>
          <p class="client-features">
            <strong>Platform Dashboard:</strong> Live marketplace metrics, total listings, bookings, GMV.<br>
            <strong>Moderation Console:</strong> Review listing submissions, approve/reject/suspend status.<br>
            <strong>Reports Center:</strong> User report triage, resolution workflows, policy enforcement.<br>
            <strong>Audit Log Viewer:</strong> Immutable event stream of all administrative actions.
          </p>
        </div>
      </div>
    </div>

    <!-- 2. NEXT.JS APP ROUTER & AUTH LAYER -->
    <div class="layer-card">
      <div class="layer-title-bar">
        <div class="layer-title">
          <span class="layer-indicator" style="background: #38BDF8;"></span>
          Tier 2: Next.js 15 App Router &amp; Security Boundary
        </div>
        <div style="font-size: 11px; color: #64748B;">Edge/Server Execution · Zero Client Secrets · HttpOnly Cookies</div>
      </div>
      <div class="app-router-layout">
        <div class="router-box">
          <div class="box-title blue">
            <span>Server Components (RSC)</span>
          </div>
          <div class="box-content">
            • Initial HTML streaming &amp; server data prefetching<br>
            • Routes: <code>/</code>, <code>/listing/[id]</code>, <code>/search</code>, <code>/trips</code>, <code>/host</code>, <code>/admin</code><br>
            • Direct pooled database queries for sub-50ms TTFB<br>
            • SEO metadata: OpenGraph, sitemap.ts, robots.ts
          </div>
        </div>

        <div class="router-box">
          <div class="box-title amber">
            <span>Auth &amp; RBAC Boundary</span>
          </div>
          <div class="box-content">
            • <code>requireAuth()</code> &amp; <code>requireRole(['guest','host','admin'])</code><br>
            • Session tokens via <code>@supabase/ssr</code> HttpOnly cookies<br>
            • Role escalation prevention via Postgres triggers<br>
            • Server-authoritative session extraction (no client trusting)
          </div>
        </div>

        <div class="router-box">
          <div class="box-title green">
            <span>Cross-Cutting Gateway Logic</span>
          </div>
          <div class="box-content">
            • <strong>Upstash Rate Limiter:</strong> Sliding-window protection on auth, booking &amp; payments<br>
            • <strong>Schema Validation:</strong> Shared Zod schemas on all API inputs before domain execution<br>
            • <strong>Observability &amp; SRE:</strong> Structured sanitized logs &amp; health check (<code>/api/health</code>)
          </div>
        </div>
      </div>
    </div>

    <!-- 3. API ROUTE HANDLERS -->
    <div class="layer-card">
      <div class="layer-title-bar">
        <div class="layer-title">
          <span class="layer-indicator" style="background: #818CF8;"></span>
          Tier 3: API Route Handlers (src/app/api/*)
        </div>
        <div style="font-size: 11px; color: #64748B;">REST Endpoints · Node.js Serverless Runtime · Authoritative Mutation Guard</div>
      </div>
      <div class="api-routes-grid">
        <div class="api-col">
          <div class="api-col-title"><span>Auth &amp; Users</span> <span style="color:#38BDF8">5 routes</span></div>
          <span class="api-route-pill">POST /api/auth/login</span>
          <span class="api-route-pill">POST /api/auth/signup</span>
          <span class="api-route-pill">GET  /api/auth/session</span>
          <span class="api-route-pill">POST /api/auth/logout</span>
          <div class="api-subtext">Supabase session cookie sync, user profile provisioning</div>
        </div>

        <div class="api-col">
          <div class="api-col-title"><span>Search &amp; Listings</span> <span style="color:#FBBF24">6 routes</span></div>
          <span class="api-route-pill">GET  /api/search</span>
          <span class="api-route-pill">GET  /api/listings</span>
          <span class="api-route-pill">POST /api/listings</span>
          <span class="api-route-pill">GET  /api/listing/[id]</span>
          <div class="api-subtext">Faceted queries, date range exclusion, room photos, publish flow</div>
        </div>

        <div class="api-col">
          <div class="api-col-title"><span>Bookings &amp; Pricing</span> <span style="color:#F43F5E">4 routes</span></div>
          <span class="api-route-pill">POST /api/bookings/quote</span>
          <span class="api-route-pill">POST /api/bookings</span>
          <span class="api-route-pill">GET  /api/bookings</span>
          <span class="api-route-pill">PATCH /api/bookings/[id]</span>
          <div class="api-subtext">Authoritative price quotes, conflict check, pending reservation</div>
        </div>

        <div class="api-col">
          <div class="api-col-title"><span>Payments &amp; Webhook</span> <span style="color:#10B981">4 routes</span></div>
          <span class="api-route-pill">POST /api/payments/intent</span>
          <span class="api-route-pill">POST /api/payments/demo</span>
          <span class="api-route-pill">POST /api/webhooks/stripe</span>
          <span class="api-route-pill">GET  /api/payments/[id]</span>
          <div class="api-subtext">Stripe PaymentIntent, signature check, demo fallback confirmation</div>
        </div>

        <div class="api-col">
          <div class="api-col-title"><span>Host, Admin &amp; Social</span> <span style="color:#C084FC">8 routes</span></div>
          <span class="api-route-pill">GET  /api/host/reservations</span>
          <span class="api-route-pill">GET  /api/admin/metrics</span>
          <span class="api-route-pill">POST /api/reviews</span>
          <span class="api-route-pill">GET  /api/health</span>
          <div class="api-subtext">Host calendar, moderation actions, reviews, system health probe</div>
        </div>
      </div>
    </div>

    <!-- 4. DOMAIN & BUSINESS SERVICES -->
    <div class="layer-card">
      <div class="layer-title-bar">
        <div class="layer-title">
          <span class="layer-indicator" style="background: #10B981;"></span>
          Tier 4: Domain &amp; Business Services (src/lib/*)
        </div>
        <div style="font-size: 11px; color: #64748B;">Isolated Business Logic · Pure TypeScript Domain Modules</div>
      </div>
      <div class="services-grid">
        <div class="service-card booking">
          <div class="service-title">Booking &amp; Pricing</div>
          <span class="service-badge">src/lib/booking</span>
          <ul class="service-list">
            <li>Authoritative price quote</li>
            <li>Nights x Rate + Fees + Taxes</li>
            <li>Date range overlap check</li>
            <li>Status state machine</li>
            <li>Idempotency key registry</li>
          </ul>
        </div>

        <div class="service-card host">
          <div class="service-title">Host &amp; Listings</div>
          <span class="service-badge">src/lib/data</span>
          <ul class="service-list">
            <li>Listing onboarding lifecycle</li>
            <li>Draft &rarr; Published gate</li>
            <li>Room photo classification</li>
            <li>Host calendar management</li>
            <li>Host earnings ledger</li>
          </ul>
        </div>

        <div class="service-card payment">
          <div class="service-title">Payments &amp; Ledger</div>
          <span class="service-badge">src/lib/payments</span>
          <ul class="service-list">
            <li>Stripe SDK PaymentIntent</li>
            <li>Webhook signature verify</li>
            <li><strong>Demo Payment Engine</strong></li>
            <li>Zero duplicate charge check</li>
            <li>Audit ledger recording</li>
          </ul>
        </div>

        <div class="service-card email">
          <div class="service-title">Transactional Email</div>
          <span class="service-badge">src/lib/email</span>
          <ul class="service-list">
            <li>Resend Email API SDK</li>
            <li>Guest booking confirmation</li>
            <li>Host reservation alert</li>
            <li>Cancellation notice</li>
            <li>Graceful delivery fallback</li>
          </ul>
        </div>

        <div class="service-card cache">
          <div class="service-title">Cache &amp; Rate Limit</div>
          <span class="service-badge">src/lib/redis.ts</span>
          <ul class="service-list">
            <li>Upstash Redis REST client</li>
            <li>Sliding window rate limit</li>
            <li>Hot listing detail cache</li>
            <li>Search filter cache</li>
            <li>In-memory safety fallback</li>
          </ul>
        </div>

        <div class="service-card admin">
          <div class="service-title">Admin &amp; Security</div>
          <span class="service-badge">src/lib/observability</span>
          <ul class="service-list">
            <li>Platform KPI aggregation</li>
            <li>Listing suspension engine</li>
            <li>User report triage</li>
            <li>Immutable audit logging</li>
            <li>Sensitive token scrubbing</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 5. PERSISTENCE & EXTERNAL INTEGRATIONS -->
    <div class="layer-card">
      <div class="layer-title-bar">
        <div class="layer-title">
          <span class="layer-indicator" style="background: #F59E0B;"></span>
          Tier 5: Persistence Layer &amp; External Cloud Integrations
        </div>
        <div style="font-size: 11px; color: #64748B;">Managed Cloud Infrastructure · Authoritative PostgreSQL Storage</div>
      </div>
      <div class="persistence-grid">
        
        <!-- PostgreSQL -->
        <div class="persist-card postgres">
          <div class="persist-title">
            <span>Supabase PostgreSQL + Drizzle ORM</span>
          </div>
          <div class="persist-subtitle">Authoritative Relational Database with Row Level Security</div>
          <div class="tables-chip-cloud">
            <span class="table-chip">users</span>
            <span class="table-chip">listings</span>
            <span class="table-chip">photos</span>
            <span class="table-chip">amenities</span>
            <span class="table-chip">bookings</span>
            <span class="table-chip">payments</span>
            <span class="table-chip">reviews</span>
            <span class="table-chip">conversations</span>
            <span class="table-chip">messages</span>
            <span class="table-chip">notifications</span>
            <span class="table-chip">wishlists</span>
            <span class="table-chip">reports</span>
            <span class="table-chip">audit_logs</span>
          </div>
          <div class="constraint-pill">
            <strong>PostgreSQL Exclusion Constraint:</strong><br>
            <code>EXCLUDE USING gist (listing_id WITH =, daterange(check_in, check_out) WITH &amp;&amp;) WHERE (status = 'confirmed')</code>
          </div>
        </div>

        <!-- Supabase Auth -->
        <div class="persist-card auth">
          <div class="persist-title">Supabase Auth</div>
          <div class="persist-subtitle">Identity &amp; Tokens</div>
          <div style="font-size: 10px; color: #94A3B8; line-height: 1.45;">
            • GoTrue identity service<br>
            • JWT tokens &amp; session rotation<br>
            • Synced to public.users table<br>
            • Role trigger validation
          </div>
        </div>

        <!-- Supabase Storage -->
        <div class="persist-card storage">
          <div class="persist-title">Supabase Storage</div>
          <div class="persist-subtitle">Object Storage Bucket</div>
          <div style="font-size: 10px; color: #94A3B8; line-height: 1.45;">
            • Bucket: <code>listing-images</code><br>
            • Property photo galleries<br>
            • Host &amp; guest profile avatars<br>
            • Public CDN edge URLs
          </div>
        </div>

        <!-- Upstash Redis -->
        <div class="persist-card redis">
          <div class="persist-title">Upstash Redis</div>
          <div class="persist-subtitle">Serverless Cache &amp; Rate</div>
          <div style="font-size: 10px; color: #94A3B8; line-height: 1.45;">
            • REST-based Redis client<br>
            • Sliding window rate limiter<br>
            • Hot listing cache (1-hr TTL)<br>
            • In-memory local fallback
          </div>
        </div>

        <!-- Stripe & Resend -->
        <div class="persist-card stripe">
          <div class="persist-title">Stripe &amp; Resend</div>
          <div class="persist-subtitle">External Cloud APIs</div>
          <div style="font-size: 10px; color: #94A3B8; line-height: 1.45;">
            • <strong>Stripe:</strong> PaymentIntents &amp; Webhook events<br>
            • <strong>Resend:</strong> Transactional HTML emails<br>
            • Demo mode allows test runs without live secrets
          </div>
        </div>

      </div>
    </div>

    <!-- WORKFLOWS FOOTER -->
    <div class="footer-workflows">
      <div class="flow-item">
        <div class="flow-title">
          <span class="flow-dot" style="background: #FF385C;"></span>
          1. Booking &amp; Quote Flow
        </div>
        <div class="flow-steps">
          Guest picks dates &rarr; <code>/api/bookings/quote</code> calculates authoritative server price &rarr; <code>/api/bookings</code> creates 'pending' record.
        </div>
      </div>

      <div class="flow-item">
        <div class="flow-title">
          <span class="flow-dot" style="background: #10B981;"></span>
          2. Payment &amp; Confirmation
        </div>
        <div class="flow-steps">
          Stripe PaymentIntent OR Demo Mode &rarr; <code>/api/webhooks/stripe</code> or demo confirm &rarr; Sets status 'confirmed' &rarr; Triggers Resend email.
        </div>
      </div>

      <div class="flow-item">
        <div class="flow-title">
          <span class="flow-dot" style="background: #38BDF8;"></span>
          3. Host &amp; Listing Flow
        </div>
        <div class="flow-steps">
          Host wizard &rarr; Upload photos to Supabase Storage &rarr; Set room tags &amp; base pricing &rarr; <code>POST /api/listings</code> &rarr; Instant searchability.
        </div>
      </div>

      <div class="flow-item">
        <div class="flow-title">
          <span class="flow-dot" style="background: #A855F7;"></span>
          4. Admin &amp; Moderation
        </div>
        <div class="flow-steps">
          Admin console &rarr; <code>requireRole(['admin'])</code> &rarr; Moderate listings / resolve reports &rarr; Appends immutable record to <code>audit_logs</code>.
        </div>
      </div>
    </div>

  </div>

</body>
</html>`;

async function run() {
  const docsDir = path.resolve('docs');
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  // Save HTML version as well for reference
  const htmlPath = path.join(docsDir, 'architecture-diagram.html');
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8');
  console.log('Wrote architecture-diagram.html');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1680, height: 1220 },
    deviceScaleFactor: 2, // 2x retina scale for crystal-clear render
  });
  const page = await context.newPage();
  await page.setContent(htmlContent, { waitUntil: 'networkidle' });

  const pngPath = path.join(docsDir, 'architecture-diagram.png');
  await page.screenshot({
    path: pngPath,
    clip: { x: 0, y: 0, width: 1680, height: 1220 },
  });

  console.log(`Successfully generated: ${pngPath}`);
  await browser.close();
}

run().catch((err) => {
  console.error('Error generating diagram:', err);
  process.exit(1);
});
