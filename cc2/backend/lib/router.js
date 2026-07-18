'use strict';

const { compilePath } = require('./pathMatch');

const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'];

/**
 * A tiny, dependency-free stand-in for express.Router().
 * Supports: router.get/post/put/delete/patch(path, ...handlers)
 *           router.use([path,] middleware)
 *           router.use([path,] otherRouter)
 *           error-handling middleware: (err, req, res, next) => {}
 */
class Router {
  constructor() {
    this.stack = []; // { method, path, regex, keys, handlers, isErrorHandler, subRouter }
  }

  _register(method, path, handlers) {
    const { regex, keys } = compilePath(path);
    this.stack.push({ method, path, regex, keys, handlers });
  }

  get(path, ...handlers)    { this._register('GET', path, handlers); return this; }
  post(path, ...handlers)   { this._register('POST', path, handlers); return this; }
  put(path, ...handlers)    { this._register('PUT', path, handlers); return this; }
  delete(path, ...handlers) { this._register('DELETE', path, handlers); return this; }
  patch(path, ...handlers)  { this._register('PATCH', path, handlers); return this; }

  // use(fn) | use(path, fn) | use(path, subRouter) | use(errorHandlerFn)
  use(pathOrFn, maybeFn) {
    let path = '*';
    let handler = pathOrFn;
    if (typeof pathOrFn === 'string') { path = pathOrFn; handler = maybeFn; }

    if (handler instanceof Router) {
      this.stack.push({ method: null, path, mount: true, subRouter: handler });
      return this;
    }
    const isErrorHandler = typeof handler === 'function' && handler.length === 4;
    this.stack.push({
      method: null,
      path,
      handlers: [handler],
      isErrorHandler,
      isMiddleware: true,
    });
    return this;
  }

  /**
   * Dispatch req against this router's stack.
   * `basePath` has already been stripped from req._matchPath by the caller.
   * Calls `done(err)` when nothing in this router matched (or after error
   * bubbles past everything), so the parent can continue/404.
   */
  handle(req, res, done) {
    const fullPath = req._matchPath;
    let idx = 0;
    const stack = this.stack;

    const next = (err) => {
      if (res.writableEnded) return;
      const layer = stack[idx++];
      if (!layer) return done(err);

      // Error handling middleware only runs when an error is being propagated
      if (err) {
        if (layer.isErrorHandler) {
          try { layer.handlers[0](err, req, res, next); }
          catch (e) { next(e); }
        } else {
          next(err);
        }
        return;
      }
      if (layer.isErrorHandler) return next(); // skip error handlers on normal flow

      // Mounted sub-router
      if (layer.mount) {
        const prefix = layer.path === '*' ? '' : layer.path;
        if (fullPath === prefix || fullPath.startsWith(prefix + '/') || prefix === '') {
          const remainder = fullPath.slice(prefix.length) || '/';
          const savedMatchPath = req._matchPath;
          req._matchPath = remainder.startsWith('/') ? remainder : '/' + remainder;
          layer.subRouter.handle(req, res, (subErr) => {
            req._matchPath = savedMatchPath;
            next(subErr);
          });
          return;
        }
        return next();
      }

      // Generic middleware (use()) — matches any method
      if (layer.isMiddleware) {
        const prefix = layer.path === '*' ? '' : layer.path;
        if (prefix === '' || fullPath === prefix || fullPath.startsWith(prefix + '/')) {
          const savedMatchPath = req._matchPath;
          if (prefix !== '') {
            const remainder = fullPath.slice(prefix.length) || '/';
            req._matchPath = remainder.startsWith('/') ? remainder : '/' + remainder;
          }
          const wrappedNext = (err) => { req._matchPath = savedMatchPath; next(err); };
          try { layer.handlers[0](req, res, wrappedNext); }
          catch (e) { req._matchPath = savedMatchPath; next(e); }
        } else {
          next();
        }
        return;
      }

      // Regular route: method + path must match
      if (layer.method && layer.method !== req.method) return next();
      const m = layer.regex.exec(fullPath);
      if (!m) return next();

      req.params = {};
      layer.keys.forEach((key, i) => { req.params[key] = decodeURIComponent(m[i + 1]); });

      let hIdx = 0;
      const runHandlers = (err) => {
        if (err) return next(err);
        const h = layer.handlers[hIdx++];
        if (!h) return next();
        try { h(req, res, runHandlers); }
        catch (e) { next(e); }
      };
      runHandlers();
    };

    next();
  }
}

module.exports = { Router, METHODS };
