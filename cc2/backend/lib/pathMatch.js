'use strict';

/**
 * Compiles an Express-style path ("/users/:id", "/files/*", "/") into a
 * regular expression plus the ordered list of param names it captures.
 * Supports:
 *   :name        -> named param, matches one path segment
 *   *            -> wildcard, matches the remainder of the path
 * No external dependency — replaces path-to-regexp used internally by Express.
 */
function compilePath(path) {
  const keys = [];
  const pattern = path
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // escape regex specials except : * /
    .replace(/\\\*/g, '*') // undo escaping of our own wildcard token
    .replace(/:([A-Za-z0-9_]+)/g, (_, name) => {
      keys.push(name);
      return '([^/]+)';
    })
    .replace(/\*/g, () => {
      keys.push('wildcard');
      return '(.*)';
    });
  const regex = new RegExp(`^${pattern}\\/?$`);
  return { regex, keys };
}

module.exports = { compilePath };
