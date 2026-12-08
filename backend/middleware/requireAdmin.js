import { HttpError } from "../services/httpError.js";

export function requireAdmin(req, res, next) {
    if (!req.admin) throw new HttpError(403, "Administrator access required.");
    next();
}
