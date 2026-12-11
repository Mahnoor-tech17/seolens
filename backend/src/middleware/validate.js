// Express 5 mein req.query sirf parhne ke liye hai, is liye defineProperty se value set karte hain
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      return res.status(400).json({
        message: 'Invalid data',
        details: error.details.map((d) => d.message),
      });
    }
    Object.defineProperty(req, source, {
      value,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    next();
  };
}