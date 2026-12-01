import Student from "../models/Student.js";
import jwt from "jsonwebtoken";

export async function requireStudent(req, res, next) {
    res.set("Cache-Control", "no-store");
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ message: "Please log in" });

    let session;
    try {
        //Algorithm Confusion
        session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return res.status(401).json({ message: "Session expired or invalid. Please log in again." });
    }

    const student = await Student.findById(session.id);
    // A password reset invalidates older sessions.
    if (!student || (session.version ?? 0) !== (student.sessionVersion ?? 0)) {
        return res.status(401).json({ message: "Please log in again." });
    }
    req.student = student;
    return next();
}

