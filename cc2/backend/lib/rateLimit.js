'use strict';

/**
 * Minimal in-memory fixed-window rate limiter, keyed by client IP.
 * Good enough for a single-process Node deployment; swap for a shared
 * store (Redis, etc.) if you ever run multiple instances behind a
 * load balancer.
 */
function rateLimit({ windowMs = 15 * 60 * 1000, max = 30, message = { ok: false, message: 'Too many requests' } } = {}) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Periodically sweep expired entries so the map doesn't grow forever
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) if (entry.resetAt <= now) hits.delete(ip);
  }, windowMs).unref();

  return (req, res, next) => {
    const ip = req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count++;
    if (entry.count > max) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(message));
      return;
    }
    next();
  };
}

module.exports = { rateLimit };
