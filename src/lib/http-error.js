export class AppError extends Error {
  constructor(statusCode, code, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export const sendSuccess = (
  res,
  { status = 200, message = "OK", data = null } = {},
) => {
  res.status(status).json({ success: true, message, data });
};

export const sendError = (res, status, code, message, errors) => {
  const body = { success: false, message, code };
  if (errors) body.errors = errors;
  res.status(status).json(body);
};
