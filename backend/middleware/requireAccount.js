import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import Student from "../models/Student.js";
import { HttpError } from "../services/httpError.js";

export async function getSessionAccount(req) {
    const token = req.cookies?.token;
    if (!token) return null;

    let claims;
    try {
        claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return null;
    }
    if (!mongoose.isObjectIdOrHexString(claims?.id)) return null;
    if (claims.accountType === "admin") {
        const admin = await Admin.findById(claims.id);
        if (!admin || admin.suspended || admin.role !== "admin" ||
            !Number.isSafeInteger(claims.sessionVersion) ||
            admin.sessionVersion !== claims.sessionVersion) return null;
        return { admin };
    }
    if (claims.accountType !== undefined && claims.accountType !== "student") return null;
    const student = await Student.findById(claims.id).select("-cart -favorites");
    if (!student || student.suspended || student.sessionVersion !== (claims.sessionVersion ?? 0) ||
        !["student", "moderator"].includes(student.role)) return null;
    return { student };
}

export async function requireAccount(req, res, next) {
    const account = await getSessionAccount(req);
    if (!account) throw new HttpError(401, "Please log in first.");
    if (account.admin) req.admin = account.admin;
    else req.student = account.student;
    next();
}
