const express = require('express');
const path = require('node:path');

function serveFrontendAssets(root) {
  const builtAssets = path.join(root, 'assets');
  const setCache = (res, filename) => {
    if (path.dirname(filename) === builtAssets && /-[\w-]{8}\.(?:m?js|css)$/.test(path.basename(filename))) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  };

  const plain = express.static(root, { setHeaders: setCache });
  const compressed = express.static(root, {
    acceptRanges: false,
    index: false,
    redirect: false,
    setHeaders(res, filename) {
      const original = filename.slice(0, -3);
      res.setHeader('Content-Encoding', 'gzip');
      res.type(path.extname(original));
      setCache(res, original);
    },
  });

  return (req, res, next) => {
    const servePlain = () => plain(req, res, next);
    const pathname = req.path;
    if (!/\.(?:m?js|css)$/.test(pathname)) return servePlain();

    res.vary('Accept-Encoding');
    if (req.headers.range || req.acceptsEncodings('gzip', 'identity') !== 'gzip') {
      return servePlain();
    }

    const originalUrl = req.url;
    req.url = pathname + '.gz';
    return compressed(req, res, error => {
      req.url = originalUrl;
      if (error) return next(error);
      return servePlain();
    });
  };
}

module.exports = { serveFrontendAssets };
