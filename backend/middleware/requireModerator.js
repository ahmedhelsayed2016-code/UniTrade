import { HttpError } from "../services/httpError.js";

export function requireModerator(req, res, next) {
    if (!req.admin && req.student?.role !== "moderator") {
        throw new HttpError(403, "Moderator access required.");
    }
    next();
}
