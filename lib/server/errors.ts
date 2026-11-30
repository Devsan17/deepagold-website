export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export class BadRequestException extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}

export class UnauthorizedException extends HttpError {
  constructor(message: string) {
    super(401, message);
  }
}

export class NotFoundException extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

export class ConflictException extends HttpError {
  constructor(message: string) {
    super(409, message);
  }
}
