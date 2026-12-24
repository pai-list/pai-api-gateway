/**
 * Auth Routes
 *
 * Handles authentication endpoints for the PAI API Gateway.
 * Mock token issuance is disabled; unconfigured identity endpoints fail closed with HTTP 501.
 */

import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { Env } from '../types';

const authRoutes = new Hono<{ Bindings: Env }>();

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(8),
  remember: z.boolean().optional(),
});

const RegisterSchema = z.object({
  username: z.string().min(3).max(30),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  inviteCode: z.string().optional(),
});

const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

const PiCallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1).optional(),
});

const MOCK_DISABLED_RESPONSE = {
  success: false,
  error: 'Identity provider integration required; mock tokens disabled',
} as const;

// POST /api/v1/auth/login
authRoutes.post('/login', async (c) => {
  try {
    const body: unknown = await c.req.json();
    LoginSchema.parse(body);
    return c.json(MOCK_DISABLED_RESPONSE, 501);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

// POST /api/v1/auth/register
authRoutes.post('/register', async (c) => {
  try {
    const body: unknown = await c.req.json();
    RegisterSchema.parse(body);
    return c.json(MOCK_DISABLED_RESPONSE, 501);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

// POST /api/v1/auth/refresh
authRoutes.post('/refresh', async (c) => {
  try {
    const body: unknown = await c.req.json();
    RefreshTokenSchema.parse(body);
    return c.json(MOCK_DISABLED_RESPONSE, 501);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

// POST /api/v1/auth/logout
authRoutes.post('/logout', async (c) => {
  return c.json(
    {
      success: true,
      message: 'Logged out successfully',
    },
    200
  );
});

// GET /api/v1/auth/me
authRoutes.get('/me', async (c) => {
  const user = c.get('user');

  if (!user) {
    throw new HTTPException(401, { message: 'Not authenticated' });
  }

  return c.json(
    {
      success: true,
      data: user,
    },
    200
  );
});

// POST /api/v1/auth/pi/callback
authRoutes.post('/pi/callback', async (c) => {
  try {
    const body: unknown = await c.req.json();
    PiCallbackSchema.parse(body);
    return c.json(MOCK_DISABLED_RESPONSE, 501);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, { message: 'Validation error', cause: error.errors });
    }
    throw error;
  }
});

export { authRoutes };
