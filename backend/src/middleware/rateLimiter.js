/**
 * In-memory sliding window rate limiter middleware for payment routes
 * Protects sensitive endpoints (order creation, verification, refunds)
 * from brute-force or abuse without requiring Redis.
 */
const rateLimitMap = new Map();

const rateLimiter = ({
  windowMs = 60 * 1000, // 1 minute
  max = 30, // max requests per window
  message = 'Too many payment requests from this IP or account, please try again shortly.',
} = {}) => {
  return (req, res, next) => {
    const key = req.user?.id || req.ip || req.socket?.remoteAddress || 'anonymous';
    const now = Date.now();

    let clientRecord = rateLimitMap.get(key);

    if (!clientRecord) {
      clientRecord = { count: 1, resetTime: now + windowMs };
      rateLimitMap.set(key, clientRecord);
    } else {
      if (now > clientRecord.resetTime) {
        clientRecord.count = 1;
        clientRecord.resetTime = now + windowMs;
      } else {
        clientRecord.count += 1;
      }
    }

    // Set standard rate limit headers
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - clientRecord.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(clientRecord.resetTime / 1000));

    if (clientRecord.count > max) {
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds: Math.ceil((clientRecord.resetTime - now) / 1000),
      });
    }

    next();
  };
};

// Cleanup stale map records periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    if (now > record.resetTime + 60000) {
      rateLimitMap.delete(key);
    }
  }
}, 5 * 60 * 1000);

module.exports = { rateLimiter };
