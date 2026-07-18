'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif)$/i;
const IMAGE_MIME_RE = /^image\/(jpeg|png|webp|gif)$/i;

function randomFilename(originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  const unique = Date.now() + '-' + crypto.randomBytes(4).toString('hex');
  return unique + ext;
}

function parseContentDisposition(value) {
  const out = {};
  value.split(';').slice(1).forEach((part) => {
    const [k, v] = part.trim().split('=');
    if (k && v) out[k] = v.replace(/^"|"$/g, '');
  });
  return out;
}

/**
 * Parses a fully-buffered multipart/form-data body.
 * Returns { fields: {name: value|value[]}, files: {fieldname: fileMeta[]} }
 */
function parseMultipart(buffer, boundary) {
  const fields = {};
  const files = {};
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const parts = splitBuffer(buffer, boundaryBuf);

  for (const part of parts) {
    if (part.length === 0) continue;
    // Each part: <headers>\r\n\r\n<body>\r\n (trailing CRLF trimmed by caller)
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd === -1) continue;
    const rawHeaders = part.slice(0, headerEnd).toString('utf8');
    let body = part.slice(headerEnd + 4);
    // strip trailing CRLF before next boundary
    if (body.slice(-2).toString() === '\r\n') body = body.slice(0, -2);

    const headerLines = rawHeaders.split('\r\n').filter(Boolean);
    let disposition = null;
    let contentType = null;
    for (const line of headerLines) {
      const idx = line.indexOf(':');
      const name = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();
      if (name === 'content-disposition') disposition = val;
      if (name === 'content-type') contentType = val;
    }
    if (!disposition) continue;
    const meta = parseContentDisposition(disposition);
    if (!meta.name) continue;

    if (meta.filename !== undefined) {
      if (meta.filename === '') continue; // empty file input
      const entry = {
        fieldname: meta.name,
        originalname: meta.filename,
        mimetype: contentType || 'application/octet-stream',
        buffer: body,
        size: body.length,
      };
      if (!files[meta.name]) files[meta.name] = [];
      files[meta.name].push(entry);
    } else {
      const val = body.toString('utf8');
      if (fields[meta.name] === undefined) {
        fields[meta.name] = val;
      } else if (Array.isArray(fields[meta.name])) {
        fields[meta.name].push(val);
      } else {
        fields[meta.name] = [fields[meta.name], val];
      }
    }
  }
  return { fields, files };
}

function splitBuffer(buffer, boundaryBuf) {
  const parts = [];
  let start = buffer.indexOf(boundaryBuf);
  while (start !== -1) {
    const next = buffer.indexOf(boundaryBuf, start + boundaryBuf.length);
    if (next === -1) break;
    let chunk = buffer.slice(start + boundaryBuf.length, next);
    // drop leading CRLF and the trailing "--" + CRLF markers if present
    if (chunk.slice(0, 2).toString() === '\r\n') chunk = chunk.slice(2);
    parts.push(chunk);
    start = next;
  }
  return parts;
}

function saveFileToDisk(file, uploadDir) {
  const filename = randomFilename(file.originalname);
  const dest = path.join(uploadDir, filename);
  fs.writeFileSync(dest, file.buffer);
  return {
    filename,
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    path: dest,
  };
}

function isAllowedImage(file) {
  return IMAGE_EXT_RE.test(file.originalname || '') && IMAGE_MIME_RE.test(file.mimetype || '');
}

/**
 * Factory mirroring the tiny slice of the multer API this project uses:
 *   upload.single('field')      -> req.file
 *   upload.array('field', max)  -> req.files
 * Non-multipart requests are passed through untouched (fields already parsed
 * by the JSON/urlencoded body parser upstream).
 */
function createUploader({ uploadDir, maxFileSize = 8 * 1024 * 1024 }) {
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  function handleMultipart(req, res, next, { field, isArray, maxCount }) {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.startsWith('multipart/form-data')) return next();
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/);
    if (!boundaryMatch) return next();
    const boundary = boundaryMatch[1] || boundaryMatch[2];

    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxFileSize * (isArray ? maxCount || 10 : 1) + 1024 * 1024) {
        aborted = true;
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, message: 'File too large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const buffer = Buffer.concat(chunks);
        const { fields, files } = parseMultipart(buffer, boundary);
        req.body = fields;

        const fieldFiles = files[field] || [];
        for (const f of fieldFiles) {
          if (!isAllowedImage(f)) {
            return next(new Error('Images only (jpg, png, webp, gif)'));
          }
          if (f.size > maxFileSize) {
            return next(new Error('Image exceeds 8MB size limit'));
          }
        }

        if (isArray) {
          req.files = fieldFiles.slice(0, maxCount || 10).map((f) => saveFileToDisk(f, uploadDir));
        } else {
          req.file = fieldFiles.length ? saveFileToDisk(fieldFiles[0], uploadDir) : undefined;
        }
        next();
      } catch (e) {
        next(e);
      }
    });
    req.on('error', (e) => next(e));
  }

  return {
    single(field) {
      return (req, res, next) => handleMultipart(req, res, next, { field, isArray: false });
    },
    array(field, maxCount) {
      return (req, res, next) => handleMultipart(req, res, next, { field, isArray: true, maxCount });
    },
  };
}

module.exports = { createUploader };
