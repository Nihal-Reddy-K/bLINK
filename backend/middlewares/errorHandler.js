export const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.originalUrl}`
  });
};

export const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error'
  });
};

// Reject MongoDB operator injection (keys starting with $ or containing .)
export const sanitizeNoSql = (req, res, next) => {
  const hasDangerousKeys = (obj) => {
    if (!obj || typeof obj !== 'object') return false;
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$') || key.includes('.')) {
        return true;
      }
      if (typeof obj[key] === 'object' && hasDangerousKeys(obj[key])) {
        return true;
      }
    }
    return false;
  };

  if (hasDangerousKeys(req.body) || hasDangerousKeys(req.query) || hasDangerousKeys(req.params)) {
    return res.status(400).json({ success: false, message: 'Invalid input characters' });
  }
  next();
};
