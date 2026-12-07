import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import { HttpError } from "../services/httpError.js";

export async function getSessionStudent(req) {
    const token = req.cookies?.token;

    if (!token) return null;

    let session;

    try {
        session = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

    } catch {
        return null;
    }

    if (!mongoose.isObjectIdOrHexString(session?.id)) {
        return null;
    }

    return Student.findById(session.id)
        .select("_id role");
}

export async function requireStudent(req, res, next) {
    try {
        const student = await getSessionStudent(req);

        if (!student) {
            throw new HttpError(
                401,
                "Please log in first."
            );
        }

        req.student = student;

        next();

    } catch (error) {
        next(error);
    }
}

export { requireModerator } from "./requireModerator.js";