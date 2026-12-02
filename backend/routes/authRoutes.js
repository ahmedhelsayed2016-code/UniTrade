import express from "express";
import Student from "../models/Student.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { passwordError, profileData, readPhoto } from "./authValidation.js";
import { requireStudent } from "./middleware/requireStudent.js";

const router = express.Router();
const readProfileBody = express.json({ limit: "750kb" });
const sessionAge = 24 * 60 * 60 * 1000;
const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};

function studentProfile(student) {
    const { _id, firstName, lastName, username, email, birthDate, university, otherUniversity, major, gender, role } = student;
    const photoUrl = student.photoType ? `/api/auth/me/photo?user=${_id}&v=${student.updatedAt?.getTime() ?? 0}` : null;
    return { id: _id, firstName, lastName, username, email, birthDate, university, otherUniversity, major, gender, role: role ?? "student", photoUrl };
}

router.post("/register", readProfileBody, async (req, res) => {
    try {
        const {
            firstName, lastName, username, email, birthDate, password, confirmPassword,
            university: universityInput, otherUniversity, major, gender
        } = req.body ?? {};
        const requiredFields = [firstName, lastName, username, email, birthDate, password,
            confirmPassword, universityInput, major, gender];
        if (requiredFields.some(value => typeof value !== "string" || !value.trim())) {
            return res.status(400).json({ message: "All required fields must be provided" });
        }
        const normalizedEmail = email.trim().toLowerCase();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(normalizedEmail)) {
            return res.status(400).json({ message: "Invalid email address" });
        }
        const invalidPassword = passwordError(password);
        if (invalidPassword) return res.status(400).json({ message: invalidPassword });
        if (password !== confirmPassword) {
            return res.status(400).json({ message: "Passwords do not match" });
        }
        const parsedBirthDate = new Date(birthDate);
        if (isNaN(parsedBirthDate.getTime())) {
            return res.status(400).json({ message: "Invalid birth date" });
        }
        const university = universityInput.trim().toLowerCase();
        if (university === "other" && (typeof otherUniversity !== "string" || !otherUniversity.trim())) {
            return res.status(400).json({ message: "Please enter your university name" });
        }
        const existingStudent = await Student.findOne({
            $or: [{ email: normalizedEmail }, { username: username.trim() }]
        });
        if (existingStudent) {
            if (existingStudent.email === normalizedEmail) {
                return res.status(409).json({ message: "Email already registered" });
            }
            return res.status(409).json({ message: "Username already taken" });
        }
        // role is deliberately not accepted from the registration request.
        let photo;
        try { photo = await readPhoto(req.body.photo); }
        catch (error) { return res.status(400).json({ message: error.message }); }
        const newStudent = await Student.create({
            firstName, lastName, username, email: normalizedEmail, birthDate: parsedBirthDate, password,
            university, otherUniversity: university === "other" ? otherUniversity : undefined,
            major, gender, ...photo
        });
        return res.status(201).json({ message: "Account created successfully", student: studentProfile(newStudent) });
    } catch (error) {
        if (error.code === 11000) {
            const duplicatedField = Object.keys(error.keyPattern || {})[0];
            return res.status(409).json({ message: duplicatedField === "email" ? "Email already registered" : "Username already taken" });
        }
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ message: "Check the registration fields and try again." });
        }
        console.error("Registration failed:", error.name);
        return res.status(500).json({ message: "Server error" });
    }
});

router.get("/me", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ message: "Sign in to view your profile." });
    let session;
    try { session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }); }
    catch (error) {
        const message = error.name === "TokenExpiredError"
            ? "Your session has expired. Please sign in again."
            : "Your session is invalid. Please sign in again.";
        return res.status(401).json({ message });
    }
    if (!mongoose.isObjectIdOrHexString(session.id)) {
        return res.status(401).json({ message: "Your session is invalid. Please sign in again." });
    }
    try {
        const student = await Student.findById(session.id);
        if (!student) return res.status(401).json({ message: "Your account is no longer available." });
        return res.json({ student: studentProfile(student) });
    } catch (error) {
        console.error("Session lookup failed:", error.name);
        return res.status(500).json({ message: "Could not check your session." });
    }
});

router.patch("/me", requireStudent, readProfileBody, async (req, res) => {
    let updates;
    try { updates = await profileData(req.body ?? {}); }
    catch (error) { return res.status(400).json({ message: error.message }); }
    try {
        const student = await Student.findByIdAndUpdate(req.student._id, { $set: updates }, {
            returnDocument: "after", runValidators: true
        });
        if (!student) return res.status(404).json({ message: "Account not found." });
        res.json({ student: studentProfile(student) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: "Username already taken." });
        res.status(500).json({ message: "Could not save your profile." });
    }
});

router.get("/me/photo", requireStudent, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const student = await Student.findById(req.student._id).select("+photo photoType");
    if (!student?.photo?.length) return res.sendStatus(404);
    res.type("image/webp").send(Buffer.from(student.photo));
});

router.post("/logout", (req, res) => {
    res.clearCookie("token", cookieOptions);
    res.status(200).json({ message: "Logged out successfully" });
});

router.post("/login", express.json(), async (req, res) => {
    try {
        const { email, password } = req.body ?? {};
        if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }
        if (bcrypt.truncates(password)) {
            return res.status(401).json({ message: "Invalid email or password" });
        }
        const normalizedEmail = email.trim().toLowerCase();
        const student = await Student.findOne({ email: normalizedEmail }).select("+password");
        if (!student || !(await student.matchPassword(password))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }
        const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: sessionAge / 1000 });
        res.cookie("token", token, { ...cookieOptions, maxAge: sessionAge });
        return res.status(200).json({ message: "Login successful", student: studentProfile(student) });
    } catch (error) {
        console.error("Login failed:", error.name);
        return res.status(500).json({ message: "Server error" });
    }
});
export default router;
