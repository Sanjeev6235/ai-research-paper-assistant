export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.expose = true;
  }
}
export const badRequest = (m) => new HttpError(400, m);
export const notFoundError = (m) => new HttpError(404, m);
