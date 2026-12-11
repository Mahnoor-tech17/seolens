export function notFound(req, res) {
  res.status(404).json({ message: 'Route nahi mila' });
}

export function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    message: status === 500 ? 'Server mein masla aa gaya' : err.message,
  });
}