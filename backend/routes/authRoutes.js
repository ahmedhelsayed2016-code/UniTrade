import express from "express";
import Student from "../models/Student.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const router = express.Router();
const sessionAge = 24 * 60 * 60 * 1000;
const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};

function studentProfile(student) {
    const { _id, firstName, lastName, username, email, birthDate, university, otherUniversity, major, gender } = student;
    return { id: _id, firstName, lastName, username, email, birthDate, university, otherUniversity, major, gender };
}

router.post("/register", async (req, res) => {

    try {

        // 1. Get data from frontend

        const {
            firstName,
            lastName,
            username,
            email,
            birthDate,
            password,
            confirmPassword,
            university: universityInput,
            otherUniversity,
            major,
            gender
        } = req.body ?? {};


        // 2. Check required fields

        const requiredFields = [firstName, lastName, username, email, birthDate, password,
            confirmPassword, universityInput, major, gender];
        if (requiredFields.some(value => typeof value !== "string" || !value.trim())) {
            return res.status(400).json({
                message: "All required fields must be provided"
            });
        }


        // 3. Validate email

        const normalizedEmail = email.trim().toLowerCase();

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Invalid email address"
            });
        }


        // 4. Check password length

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters"
            });
        }
        if (bcrypt.truncates(password)) {
            return res.status(400).json({ message: "Password must be at most 72 bytes." });
        }


        // 5. Check password confirmation

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match"
            });
        }


        // 6. Validate birth date

        const parsedBirthDate = new Date(birthDate);

        if (isNaN(parsedBirthDate.getTime())) {
            return res.status(400).json({
                message: "Invalid birth date"
            });
        }


        // 7. Check if university is other

        const university = universityInput.trim().toLowerCase();
        if (university === "other" && (typeof otherUniversity !== "string" || !otherUniversity.trim())) {
            return res.status(400).json({
                message: "Please enter your university name"
            });
        }


        // 8. Check if email or username already exists

        const existingStudent = await Student.findOne({
            $or: [
                { email: normalizedEmail },
                { username: username.trim() }
            ]
        });

        if (existingStudent) {

            if (existingStudent.email === normalizedEmail) {
                return res.status(409).json({
                    message: "Email already registered"
                });
            }

            return res.status(409).json({
                message: "Username already taken"
            });
        }


        // 9. Create new student

        const newStudent = await Student.create({

            firstName,
            lastName,
            username,
            email: normalizedEmail,
            birthDate: parsedBirthDate,
            password,

            university,
            otherUniversity: university === "other"
                ? otherUniversity
                : undefined,

            major,
            gender

        });


        // 10. Send success response

        return res.status(201).json({

            message: "Account created successfully",

            student: studentProfile(newStudent)

        });


    } catch (error) {

        // Handle duplicate email or username

        if (error.code === 11000) {

            const duplicatedField = Object.keys(error.keyPattern || {})[0];

            return res.status(409).json({
                message: duplicatedField === "email"
                    ? "Email already registered"
                    : "Username already taken"
            });

        }


        // Handle Mongoose validation errors

        if (error.name === "ValidationError" || error.name === "CastError") {

            return res.status(400).json({
                message: "Check the registration fields and try again."
            });

        }


        console.error("Registration failed:", error.name);

        return res.status(500).json({
            message: "Server error"
        });

    }

});

router.get("/me", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const token = req.cookies.token;
    if (!token) {
        return res.status(401).json({ message: "Sign in to view your profile." });
    }

    let session;
    try {
        session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch (error) {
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
        if (!student) {
            return res.status(401).json({ message: "Your account is no longer available." });
        }
        return res.json({ student: studentProfile(student) });
    } catch (error) {
        console.error("Session lookup failed:", error.name);
        return res.status(500).json({ message: "Could not check your session." });
    }
});

router.post("/logout", (req, res) => {
    res.clearCookie("token", cookieOptions);

    res.status(200).json({
        message: "Logged out successfully"
    });

});



router.post("/login", async (req, res) => {

    try {

        // 1. Get data from frontend

        const { email, password } = req.body ?? {};


        // 2. Check required fields

        if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }
        if (bcrypt.truncates(password)) {
            return res.status(401).json({ message: "Invalid email or password" });
        }


        // 3. Normalize email

        const normalizedEmail = email.trim().toLowerCase();


        // 4. Find student in database

        // Password is excluded by default (select: false)
        // So we explicitly include it using +password

        const student = await Student.findOne({
            email: normalizedEmail
        }).select("+password");


        // 5. Check if student exists

        if (!student) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }


        // 6. Compare entered password with hashed password

        const isPasswordMatch = await student.matchPassword(password);

        if (!isPasswordMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }


        // 7. Generate JWT Token

        const token = jwt.sign(
            {
                id: student._id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: sessionAge / 1000
            }
        );


        // 8. Send success response

        res.cookie("token", token, {
            ...cookieOptions,
            maxAge: sessionAge
        });

        return res.status(200).json({

            message: "Login successful",

            student: studentProfile(student)

        });


    } catch (error) {

        console.error("Login failed:", error.name);

        return res.status(500).json({
            message: "Server error"
        });

    }

});

export default router;
