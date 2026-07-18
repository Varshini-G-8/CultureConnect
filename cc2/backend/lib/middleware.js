'use strict';

// -- Security headers (replaces helmet, minus the CSP the app had disabled anyway) --
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
  res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  res.removeHeader('X-Powered-By');
  next();
}

// -- CORS (replaces the `cors` package) --
function cors({ origin = '*', credentials = true } = {}) {
  return (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', origin);
    if (credentials) res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,PATCH,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    next();
  };
}

// -- Request logger (replaces morgan('dev')) --
const COLORS = { GET: '32', POST: '33', PUT: '34', DELETE: '31', PATCH: '35' };
function logger(req, res, next) {
  const start = process.hrtime.bigint();
  const color = COLORS[req.method] || '36';
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const statusColor = res.statusCode >= 500 ? '31' : res.statusCode >= 400 ? '33' : '32';
    console.log(
      `\x1b[${color}m${req.method}\x1b[0m ${req.url} \x1b[${statusColor}m${res.statusCode}\x1b[0m ${ms.toFixed(1)}ms`
    );
  });
  next();
}

module.exports = { securityHeaders, cors, logger };
