'use strict';

const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Serves static files from `rootDir`. Mirrors the slice of express.static
 * behaviour this project relies on: correct content-types, directory
 * traversal protection, and falling through to `next()` (404 territory /
 * SPA fallback) when the file doesn't exist.
 */
function staticServe(rootDir) {
  const root = path.resolve(rootDir);
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();

    const urlPath = decodeURIComponent(req._matchPath.split('?')[0]);
    const safeSuffix = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(root, safeSuffix);

    // Prevent escaping the root directory
    if (!filePath.startsWith(root)) return next();

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) return next();
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      const stream = fs.createReadStream(filePath);
      stream.on('error', () => next());
      stream.pipe(res);
    });
  };
}

module.exports = { staticServe, MIME_TYPES };
