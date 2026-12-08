import Student from "../models/Student.js";
import Admin from "../models/Admin.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import {
    registrationData,
    profileData,
    normalizeEmail
} from "../validators/authValidation.js";

import {
    uploadImage,
    deleteImage
} from "./imageService.js";

import { HttpError } from "./httpError.js";
import { adminProfile, signAdminSession } from "./adminService.js";

export const sessionAge = 24 * 60 * 60 * 1000;

export function studentProfile(student) {
    return {
        id: student._id,
        firstName: student.firstName,
        lastName: student.lastName,
        username: student.username,
        email: student.email,
        birthDate: student.birthDate,
        university: student.university,
        otherUniversity: student.otherUniversity,
        major: student.major,
        gender: student.gender,
        role: student.role ?? "student",
        photoUrl: student.photoUrl || null
    };
}

async function photoFields(photo) {
    if (!photo) return {};

    const { url, publicId } = await uploadImage(
        photo,
        "profiles"
    );

    return {
        photoUrl: url,
        photoPublicId: publicId
    };
}

async function cleanupImage(publicId) {
    if (!publicId) return;

    try {
        await deleteImage(publicId);
    } catch (error) {
        console.error(
            "Profile image cleanup failed:",
            publicId,
            error.message
        );
    }
}

export async function register(body) {
    const { photo, ...fields } =
        await registrationData(body);

    const existing = await Student.findOne({
        $or: [
            { email: fields.email },
            { username: fields.username }
        ]
    });

    if (existing) {
        throw new HttpError(
            409,
            existing.email === fields.email
                ? "Email already registered."
                : "Username already taken."
        );
    }

    const uploaded = await photoFields(photo);

    let student;

    try {
        student = await Student.create({
            ...fields,
            ...uploaded
        });

    } catch (error) {
        await cleanupImage(uploaded.photoPublicId);

        if (error.code === 11000) {
            throw new HttpError(
                409,
                error.keyPattern?.email
                    ? "Email already registered."
                    : "Username already taken."
            );
        }

        if (
            ["ValidationError", "CastError"].includes(error.name)
        ) {
            throw new HttpError(
                400,
                "Check the registration fields and try again."
            );
        }

        throw error;
    }

    return studentProfile(student);
}

export async function login(body) {
    const { email, password } = body ?? {};

    const normalizedEmail = normalizeEmail(email);

    if (
        !normalizedEmail ||
        typeof password !== "string" ||
        !password
    ) {
        throw new HttpError(
            400,
            "Enter a valid email and password."
        );
    }

    if (bcrypt.truncates(password)) {
        throw new HttpError(
            401,
            "Invalid email or password."
        );
    }

    const admin = await Admin
        .findOne({ email: normalizedEmail })
        .select("+password");

    if (admin && await admin.matchPassword(password)) {
        if (admin.suspended) {
            throw new HttpError(403, "Your administrator account is suspended.");
        }
        return { token: signAdminSession(admin), admin: adminProfile(admin) };
    }

    const student = await Student
        .findOne({ email: normalizedEmail })
        .select("+password");

    if (
        !student || student.suspended ||
        !(await student.matchPassword(password))
    ) {
        throw new HttpError(
            401,
            "Invalid email or password."
        );
    }

    const token = jwt.sign(
        { id: student._id, accountType: "student", sessionVersion: student.sessionVersion },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: sessionAge / 1000
        }
    );

    return {
        token,
        student: studentProfile(student)
    };
}

export async function updateProfile(studentId, body) {
    const { photo, ...fields } =
        await profileData(body);

    const uploaded = await photoFields(photo);

    let previous;

    try {
        previous = await Student.findByIdAndUpdate(
            studentId,
            {
                $set: {
                    ...fields,
                    ...uploaded
                }
            },
            {
                returnDocument: "before",
                runValidators: true
            }
        ).select("+photoPublicId");

    } catch (error) {
        await cleanupImage(uploaded.photoPublicId);

        if (error.code === 11000) {
            throw new HttpError(
                409,
                "Username already taken."
            );
        }

        if (
            ["ValidationError", "CastError"].includes(error.name)
        ) {
            throw new HttpError(
                400,
                "Check your profile fields and try again."
            );
        }

        throw error;
    }

    if (!previous) {
        await cleanupImage(uploaded.photoPublicId);

        throw new HttpError(
            404,
            "Account not found."
        );
    }

    if (photo) {
        await cleanupImage(previous.photoPublicId);
    }

    const student = await Student.findById(studentId);

    if (!student) {
        throw new HttpError(
            404,
            "Account not found."
        );
    }

    return studentProfile(student);
}

export async function getPhoto(studentId) {
    const student = await Student
        .findById(studentId)
        .select("photoUrl");

    if (!student?.photoUrl) {
        throw new HttpError(
            404,
            "Profile photo not found."
        );
    }

    return {
        redirect: student.photoUrl
    };
}
