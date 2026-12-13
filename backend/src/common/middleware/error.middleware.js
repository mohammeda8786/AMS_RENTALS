export const errorHandler = (error, _req, res, _next) => {
  const status = Number(error.status ?? error.statusCode)
    || (error.code === 11000 ? 409 : error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  const message = status >= 500
    ? "An unexpected server error occurred"
    : error.code === 11000
      ? "A record with these details already exists"
      : error.message;
  if (status >= 500) console.error(error);
  res.status(status).json({ success: false, message });
};