export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const error = new Error(result.error.issues[0]?.message || "Invalid request body");
    error.status = 400;
    return next(error);
  }
  req.body = result.data;
  return next();
};

export const validateParams = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    const error = new Error(result.error.issues[0]?.message || "Invalid route parameters");
    error.status = 400;
    return next(error);
  }
  req.params = result.data;
  return next();
};