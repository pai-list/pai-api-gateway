/**
 * Payments Routes
 *
 * Handles Pi Network payments webhooks with HMAC-SHA256 verification.
 * Unimplemented persistence/SDK endpoints fail closed with HTTP 501.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { Env } from '../types';

const paymentsRoutes = new Hono<{ Bindings: Env }>();

const CreatePaymentSchema = z.object({
  amount: z.number().positive(),
  currency: z.enum(['PI', 'USD', 'USDC']).default('PI'),
  recipient: z.string().min(1),
  memo: z.string().max(500).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const ApprovePaymentSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().optional(),
});

const WebhookSchema = z.object({
  paymentId: z.string().min(1),
  status: z.enum(['completed', 'failed', 'cancelled', 'pending']),
  txid: z.string().optional(),
  amount: z.number().positive(),
  currency: z.string().min(1),
  timestamp: z.string().datetime(),
});

function hexToBytes(hex: string): Uint8Array | null {
  const normalized = hex.trim().replace(/^sha256=/i, '');
  if (!/^[0-9a-f]+$/i.test(normalized) || normalized.length % 2 !== 0) {
    return null;
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < normalized.length; i += 2) {
    bytes[i / 2] = parseInt(normalized.slice(i, i + 2), 16);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

async function verifyHmacSha256(
  secret: string,
  payload: string,
  signatureHeader: string
): Promise<boolean> {
  const providedBytes = hexToBytes(signatureHeader);
  if (!providedBytes) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expectedBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return timingSafeEqualBytes(new Uint8Array(expectedBuffer), providedBytes);
}

// POST /api/v1/payments - Create a new payment (fail closed until Pi SDK wired)
paymentsRoutes.post('/', async (c) => {
  try {
    const body: unknown = await c.req.json();
    CreatePaymentSchema.parse(body);

    const user = c.get('user');
    if (!user) {
      throw new HTTPException(401, { message: 'Authentication required' });
    }

    return c.json(
      {
        success: false,
        error: 'Payment persistence/provider not configured',
      },
      501
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

// GET /api/v1/payments/stats/summary - Payment statistics (must stay before /:id)
paymentsRoutes.get('/stats/summary', async (c) => {
  return c.json(
    {
      success: false,
      error: 'Payment persistence/provider not configured',
    },
    501
  );
});

// POST /api/v1/payments/webhook - Pi Network webhook with HMAC-SHA256 verification
paymentsRoutes.post('/webhook', async (c) => {
  const secret = c.env?.PI_WEBHOOK_SECRET;
  if (!secret) {
    return c.json(
      {
        success: false,
        error: 'Webhook secret not configured',
      },
      503
    );
  }

  const signature = c.req.header('X-Pi-Signature') ?? c.req.header('x-pi-signature');
  const rawBody = await c.req.text();
  if (!signature || !(await verifyHmacSha256(secret, rawBody, signature))) {
    return c.json(
      {
        success: false,
        error: 'Invalid webhook signature',
      },
      401
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    throw new HTTPException(400, { message: 'Invalid JSON payload' });
  }

  try {
    const { paymentId, status } = WebhookSchema.parse(parsedBody);
    return c.json(
      {
        success: true,
        verified: true,
        data: {
          paymentId,
          status,
          processedAt: new Date().toISOString(),
        },
      },
      200
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

// GET /api/v1/payments/:id - Get payment status
paymentsRoutes.get('/:id', async (c) => {
  return c.json(
    {
      success: false,
      error: 'Payment persistence/provider not configured',
    },
    501
  );
});

// GET /api/v1/payments - List payments
paymentsRoutes.get('/', async (c) => {
  return c.json(
    {
      success: false,
      error: 'Payment persistence/provider not configured',
    },
    501
  );
});

// POST /api/v1/payments/:id/approve - Approve/reject a payment (merchant side)
paymentsRoutes.post('/:id/approve', async (c) => {
  try {
    const body: unknown = await c.req.json();
    ApprovePaymentSchema.parse(body);

    return c.json(
      {
        success: false,
        error: 'Payment persistence/provider not configured',
      },
      501
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

export { paymentsRoutes };
