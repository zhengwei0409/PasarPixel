import type { ErrorRequestHandler } from "express";
import { ServiceError } from "../../../../shared/utils/serviceError";

export const handleServiceError: ErrorRequestHandler = (error, _req, res, next) => {
    if (!(error instanceof ServiceError) || res.headersSent) {
        next(error);
        return;
    }
    if (error.details?.lockedUntil && error.status === 429) {
        const delay = Math.ceil((error.details.lockedUntil.getTime() - Date.now()) / 1000);
        res.set("Retry-After", String(Math.max(1, delay)));
    }
    if (error.details) res.status(error.status).json(error.details);
    else res.status(error.status).end();
};
