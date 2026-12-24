import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/**
 * Production-only <head> hardening and speed-up:
 * - a strict Content-Security-Policy. GitHub Pages cannot send headers, so it
 *   ships as <meta>; inline scripts are allowed by hash, computed here so the
 *   policy can never drift from the markup.
 * - a preload for data.json, so it downloads alongside the bundle instead of
 *   after it has booted.
 */
function hardenHtml() {
  let base = '/';
  return {
    name: 'harden-html',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
        );
        const policy = [
          "default-src 'none'",
          `script-src 'self' ${hashes.join(' ')}`.trim(),
          "style-src 'self'",
          "style-src-attr 'unsafe-inline'", // per-element custom properties (--i, --mx …)
          "img-src 'self' data:",
          "font-src 'self' data:",
          "connect-src 'self'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; ');
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
            injectTo: 'head-prepend',
          },
          {
            tag: 'link',
            attrs: { rel: 'preload', href: `${base}data.json`, as: 'fetch', crossorigin: '' },
            injectTo: 'head',
          },
        ];
      },
    },
  };
}

// `base` matters for GitHub Pages project sites served from /<repo>/.
// The deploy workflow sets VITE_BASE=/<repo>/. Defaults to '/' for local dev,
// user/org pages (<user>.github.io) and custom domains.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [svelte(), hardenHtml()],
  // Bound to localhost on purpose; `npm run dev -- --host` opens it to the LAN.
  server: { port: 5174 },
});
