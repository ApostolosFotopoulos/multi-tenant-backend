export class AppError extends Error {
    constructor(
        message: string,
        public statusCode: number,
    ) {
        super(message);
        this.name = 'AppError';
    }
}

export class NotFoundError extends AppError {
    constructor(msg = 'not found') {
        super(msg, 404);
    }
}

export class ValidationError extends AppError {
    constructor(msg: string) {
        super(msg, 400);
    }
}

export class ForbiddenError extends AppError {
    constructor(msg = 'forbidden') {
        super(msg, 403);
    }
}

export class ConflictError extends AppError {
    constructor(msg: string) {
        super(msg, 409);
    }
}
