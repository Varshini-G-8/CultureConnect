'use strict';

const querystring = require('querystring');

const MAX_BODY_SIZE = 2 * 1024 * 1024; // 2MB — plenty for JSON payloads (files go through multipart.js)

/**
 * Parses JSON and urlencoded bodies onto req.body.
 * Multipart requests are left completely untouched (stream not consumed) so
 * that the upload middleware further down the chain can read them.
 */
function bodyParser(req, res, next) {
  const contentType = (req.headers['content-type'] || '').split(';')[0].trim();

  if (contentType === 'multipart/form-data') return next();
  if (req.method === 'GET' || req.method === 'DELETE') { req.body = req.body || {}; return next(); }
  if (contentType !== 'application/json' && contentType !== 'application/x-www-form-urlencoded') {
    req.body = req.body || {};
    return next();
  }

  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY_SIZE) {
      req.destroy();
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, message: 'Request body too large' }));
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    try {
      if (!raw) { req.body = {}; }
      else if (contentType === 'application/json') { req.body = JSON.parse(raw); }
      else { req.body = querystring.parse(raw); }
      next();
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, message: 'Invalid request body' }));
    }
  });
  req.on('error', next);
}

module.exports = bodyParser;
