import { HttpError } from "../services/httpError.js";

export function notFound(req, res, next) {
    next(new HttpError(404, "Endpoint not found."));
}