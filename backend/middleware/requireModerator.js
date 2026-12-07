import { HttpError } from "../services/httpError.js";

export function requireModerator(req, res, next) {
    if (!req.student) {
        return next(
            new HttpError(401, "Please log in first.")
        );
    }

    if (req.student.role !== "moderator") {
        return next(
            new HttpError(403, "Moderator access required.")
        );
    }

    next();
}