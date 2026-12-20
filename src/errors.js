export class AppError extends Error {
  constructor(status, message, code = 'bad_request', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, code = 'bad_request') {
  return new AppError(400, message, code);
}

export function unauthorized(message = '请先登录') {
  return new AppError(401, message, 'unauthorized');
}

export function notFound(message = '资源不存在') {
  return new AppError(404, message, 'not_found');
}

export function conflict(message) {
  return new AppError(409, message, 'conflict');
}

export function upstreamError(message, details) {
  return new AppError(502, message, 'upstream_error', details);
}

export function isAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 'ABORT_ERR';
}
