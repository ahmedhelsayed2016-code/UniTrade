import { requireAccount } from "./requireAccount.js";
import { HttpError } from "../services/httpError.js";

function studentOnly(req, res, next) {
    if (!req.student) throw new HttpError(403, "A student account is required.");
    next();
}

export const requireStudent = [requireAccount, studentOnly];
