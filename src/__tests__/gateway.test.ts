import { describe, it, expect } from 'vitest';
import app from '../index';
import type { Env } from '../types';

async function signHmacHex(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const TEST_ENV = (overrides: Partial<Env> = {}): Env => ({
  JWT_SECRET: 'test-jwt',
  JWT_ISSUER: 'test',
  JWT_AUDIENCE: 'test',
  SOVEREIGN_KEY_SALT: 'test-salt',
  PI_API_KEY: 'test-key',
  PI_WEBHOOK_SECRET: '',
  ENVIRONMENT: 'development',
  LOG_LEVEL: 'error',
  ...overrides,
});

describe('PAI API Gateway Unit Tests', () => {
  it('GET /health returns healthy status', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('status', 'healthy');
    expect(body).toHaveProperty('version', '1.0.0');
  });

  it('GET /health/live returns alive status', async () => {
    const res = await app.request('/health/live');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('alive', true);
  });

  it('GET /api returns gateway information', async () => {
    const res = await app.request('/api');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toHaveProperty('name', 'PAI API Gateway');
    expect(body).toHaveProperty('version', '1.0.0');
    expect(body).toHaveProperty('health', '/health');
  });

  it('GET /unknown-route returns 404', async () => {
    const res = await app.request('/unknown-route');
    expect(res.status).toBe(404);

    const body = await res.json();
    expect(body).toHaveProperty('error', 'Not found');
  });

  it('POST /api/v1/auth/login fails closed with 501 (never issues mock tokens)', async () => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'pioneer', password: 'password123' }),
    });
    expect(res.status).toBe(501);
    const body = (await res.json()) as { success: boolean; error: string };
    expect(body.success).toBe(false);
    expect(body.error).toContain('mock tokens disabled');
  });

  it('GET /api/v1/payments/stats/summary fails closed with 501 (no fake stats)', async () => {
    const res = await app.request(
      '/api/v1/payments/stats/summary',
      { headers: { Authorization: 'Bearer test-token' } },
      TEST_ENV()
    );
    expect(res.status).toBe(501);
    const body = (await res.json()) as { success: boolean; error: string };
    expect(body.success).toBe(false);
  });

  it('POST /api/v1/payments/webhook enforces HMAC-SHA256 verification (503/401/200)', async () => {
    const payload = JSON.stringify({
      paymentId: 'pay_test_1',
      status: 'completed',
      txid: 'tx_1',
      amount: 10,
      currency: 'PI',
      timestamp: '2026-12-24T12:00:00.000Z',
    });

    // 1. Missing PI_WEBHOOK_SECRET → 503
    const res503 = await app.request(
      '/api/v1/payments/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
        body: payload,
      },
      TEST_ENV({ PI_WEBHOOK_SECRET: '' })
    );
    expect(res503.status).toBe(503);

    // 2. Invalid signature → 401
    const res401 = await app.request(
      '/api/v1/payments/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
          'X-Pi-Signature': 'deadbeef',
        },
        body: payload,
      },
      TEST_ENV({ PI_WEBHOOK_SECRET: 'whsec_test_secret' })
    );
    expect(res401.status).toBe(401);

    // 3. Valid HMAC-SHA256 signature → 200
    const sig = await signHmacHex('whsec_test_secret', payload);
    const res200 = await app.request(
      '/api/v1/payments/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
          'X-Pi-Signature': sig,
        },
        body: payload,
      },
      TEST_ENV({ PI_WEBHOOK_SECRET: 'whsec_test_secret' })
    );
    expect(res200.status).toBe(200);
    const body = (await res200.json()) as { success: boolean; verified: boolean };
    expect(body.success).toBe(true);
    expect(body.verified).toBe(true);
  });
});
