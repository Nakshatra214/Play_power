import { test, expect } from '@playwright/test';

test.describe('Stage 7 Admin, Security & Production Hardening E2E', () => {
  test('1. Unauthenticated access to /admin redirects to login with returnUrl', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/login\?returnUrl=%2Fadmin/, { timeout: 15000 });
    expect(page.url()).toContain('/login?returnUrl=%2Fadmin');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('2. Unauthenticated access to /admin/users redirects to login', async ({ page }) => {
    await page.goto('/admin/users');
    await page.waitForURL(/\/login/, { timeout: 15000 });
    expect(page.url()).toContain('/login');
  });

  test('3. Unauthenticated access to /admin/listings redirects to login', async ({ page }) => {
    await page.goto('/admin/listings');
    await page.waitForURL(/\/login/, { timeout: 15000 });
    expect(page.url()).toContain('/login');
  });

  test('4. Unauthenticated access to /admin/reports redirects to login', async ({ page }) => {
    await page.goto('/admin/reports');
    await page.waitForURL(/\/login/, { timeout: 15000 });
    expect(page.url()).toContain('/login');
  });

  test('5. Health checks safely respond without exposing internal secrets', async ({ request }) => {
    const healthRes = await request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    const healthBody = await healthRes.json();
    expect(['healthy', 'ok']).toContain(healthBody.status);
    expect(healthBody.timestamp).toBeDefined();
    // Ensure no secrets leaked
    expect(JSON.stringify(healthBody)).not.toContain('service_role');
    expect(JSON.stringify(healthBody)).not.toContain('sk_');
    expect(JSON.stringify(healthBody)).not.toContain('DATABASE_URL');

    const liveRes = await request.get('/api/health/live');
    expect(liveRes.status()).toBe(200);
    const liveBody = await liveRes.json();
    expect(['live', 'alive']).toContain(liveBody.status);

    const readyRes = await request.get('/api/health/ready');
    expect(readyRes.status()).toBe(200);
    const readyBody = await readyRes.json();
    expect(readyBody.status).toBe('ready');
    expect(readyBody.database).toBe('connected');
  });

  test('6. robots.txt protects private and administrative paths', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain('Disallow: /admin');
    expect(text).toContain('Disallow: /api');
    expect(text).toContain('Disallow: /messages');
    expect(text).toContain('Disallow: /wishlist');
    expect(text).toContain('Disallow: /account');
  });

  test('7. sitemap.xml generates valid dynamic sitemap with public URLs', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain('<urlset');
    expect(text).toContain('<loc>');
    expect(text).not.toContain('/admin');
    expect(text).not.toContain('/account');
  });
});
