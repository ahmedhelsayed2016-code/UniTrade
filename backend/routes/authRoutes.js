import express from "express";
import Student from "../models/Student.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const router = express.Router();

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
            university,
            //otherUniversity,
            major,
            gender
        } = req.body;


        // 2. Check required fields

        if (
            !firstName ||
            !lastName ||
            !username ||
            !email ||
            !birthDate ||
            !password ||
            !confirmPassword ||
            !gender
        ) {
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

        if (university === "other" && !otherUniversity?.trim()) {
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

            student: {
                id: newStudent._id,
                firstName: newStudent.firstName,
                lastName: newStudent.lastName,
                username: newStudent.username,
                email: newStudent.email,
                birthDate: newStudent.birthDate,
                university: newStudent.university,
                otherUniversity: newStudent.otherUniversity,
                major: newStudent.major,
                gender: newStudent.gender
            }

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
                message: error.message
            });

        }


        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });

    }

});

router.post("/logout", (req, res) => {

    res.clearCookie("token", {
        httpOnly: true,
        secure: false,
        sameSite: "lax"
    });

    res.status(200).json({
        message: "Logged out successfully"
    });

});



router.post("/login", async (req, res) => {

    try {

        // 1. Get data from frontend

        const { email, password } = req.body;


        // 2. Check required fields

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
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
                expiresIn: "7d"
            }
        );


        // 8. Send success response

        res.cookie("token", token, {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            maxAge: 24 * 60 * 60 * 1000
        });

        return res.status(200).json({

            message: "Login successful",

            token,

            student: {
                id: student._id,
                firstName: student.firstName,
                lastName: student.lastName,
                username: student.username,
                email: student.email,
                birthDate: student.birthDate,
                university: student.university,
                otherUniversity: student.otherUniversity,
                major: student.major,
                gender: student.gender
            }

        });


    } catch (error) {

        console.error(error);

        return res.status(500).json({
            message: "Server error"
        });

    }

});

export default router;
