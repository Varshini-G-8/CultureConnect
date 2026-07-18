'use strict';

const http = require('http');
const fs = require('fs');
const { Router } = require('./router');

/**
 * Augments the raw Node `res` object with the handful of Express-style
 * helpers this codebase relies on (res.status().json(), res.set(), etc).
 */
function enhanceResponse(res) {
  res.status = function (code) { this.statusCode = code; return this; };
  res.set = function (field, value) { this.setHeader(field, value); return this; };
  res.json = function (body) {
    if (!this.getHeader('Content-Type')) this.setHeader('Content-Type', 'application/json; charset=utf-8');
    this.end(JSON.stringify(body));
    return this;
  };
  res.send = function (body) {
    if (typeof body === 'object') return this.json(body);
    if (!this.getHeader('Content-Type')) this.setHeader('Content-Type', 'text/html; charset=utf-8');
    this.end(body);
    return this;
  };
  res.sendFile = function (filePath) {
    if (!this.getHeader('Content-Type')) this.setHeader('Content-Type', 'text/html; charset=utf-8');
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      this.statusCode = 404;
      this.end('Not found');
    });
    stream.pipe(this);
    return this;
  };
  return res;
}

/**
 * Augments the raw Node `req` object with parsed URL/query info.
 */
function enhanceRequest(req) {
  const full = new URL(req.url, 'http://localhost');
  req.path = full.pathname;
  req._matchPath = full.pathname;
  req.query = Object.fromEntries(full.searchParams.entries());
  req.params = {};
  return req;
}

/**
 * A minimal, dependency-free stand-in for an Express `app`. Built entirely
 * on Node's core `http` module — no Express, no Connect.
 */
class App {
  constructor() {
    this.router = new Router();
  }

  use(pathOrFn, maybeFn) { this.router.use(pathOrFn, maybeFn); return this; }
  get(path, ...handlers) { this.router.get(path, ...handlers); return this; }
  post(path, ...handlers) { this.router.post(path, ...handlers); return this; }
  put(path, ...handlers) { this.router.put(path, ...handlers); return this; }
  delete(path, ...handlers) { this.router.delete(path, ...handlers); return this; }
  patch(path, ...handlers) { this.router.patch(path, ...handlers); return this; }

  handleRequest(req, res) {
    enhanceRequest(req);
    enhanceResponse(res);
    this.router.handle(req, res, (err) => {
      if (err) {
        console.error(err);
        if (!res.writableEnded) {
          res.status(err.status || 500).json({ ok: false, message: err.message || 'Internal server error' });
        }
        return;
      }
      if (!res.writableEnded) {
        res.status(404).json({ ok: false, message: 'Not found' });
      }
    });
  }

  listen(port, cb) {
    const server = http.createServer((req, res) => this.handleRequest(req, res));
    return server.listen(port, cb);
  }
}

function createApp() { return new App(); }

module.exports = { createApp, App };
