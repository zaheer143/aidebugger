const buckets = new Map();

/**
 * In-memory rate limit (good enough for MVP).
 * Key: IP + route.
 */
export function rateLimit({ windowMs = 60_000, max = 30 } = {}) {
  return function (req, res, next) {
    try {
      const ip =
        req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
        req.socket.remoteAddress ||
        "unknown";
      const key = `${ip}:${req.path}`;

      const now = Date.now();
      const item = buckets.get(key) || { start: now, count: 0 };

      if (now - item.start > windowMs) {
        item.start = now;
        item.count = 0;
      }

      item.count += 1;
      buckets.set(key, item);

      if (item.count > max) {
        return res.status(429).json({
          message: "Too many requests. Please wait a bit and try again."
        });
      }

      return next();
    } catch (e) {
      return next(e);
    }
  };
}
