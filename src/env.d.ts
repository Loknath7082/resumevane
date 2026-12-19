// Cloudflare Workers environment bindings
// This file provides TypeScript types for the Cloudflare Workers runtime environment

/// <reference types="@cloudflare/workers-types" />

interface AuthResult {
  success: boolean;
  credits?: number;
  expiresAt?: string;
  error?: string;
  tokenHash?: string;
}

declare namespace App {
  interface Locals {
    runtime: {
      env: {
        // D1 Database
        DB: D1Database;
        // KV Namespaces
        SESSIONS: KVNamespace;
        // Rate Limiter
        RATE_LIMITER: RateLimiter;
        // AI Binding (Workers AI)
        AI: Ai;
        // Secrets (stored in Cloudflare dashboard)
        TURNSTILE_SECRET: string;
        RAZORPAY_KEY_ID: string;
        RAZORPAY_KEY_SECRET: string;
        RAZORPAY_WEBHOOK_SECRET: string;
        // Provider-agnostic AI config
        AI_BASE_URL: string;
        AI_API_KEY: string;
        AI_MODEL: string;
      };
    };
    // Auth middleware sets these
    passHash?: string;
    passCredits?: number;
    authResult?: AuthResult;
    // Turnstile middleware sets this
    turnstileVerified?: boolean;
  }
}

// Extend global crypto for timingSafeEqual (Node.js)
interface Crypto {
  timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;
}