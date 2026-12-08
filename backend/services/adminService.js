import Admin from "../models/Admin.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import {
    normalizeEmail
} from "../validators/authValidation.js";

import { HttpError } from "./httpError.js";

export const adminSessionAge = 24 * 60 * 60 * 1000;

export function adminProfile(admin) {
    return {
        id: admin._id,
        firstName: admin.firstName,
        lastName: admin.lastName,
        username: admin.username,
        email: admin.email,
        role: "admin",
        accountType: "admin"
    };
}

export async function loginAdmin(body) {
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

    if (
        !admin ||
        !(await admin.matchPassword(password))
    ) {
        throw new HttpError(
            401,
            "Invalid email or password."
        );
    }

    if (admin.suspended) {
        throw new HttpError(
            403,
            "Your administrator account is suspended."
        );
    }

    return { token: signAdminSession(admin), admin: adminProfile(admin) };
}

export function signAdminSession(admin) {
    return jwt.sign(
        {
            id: admin._id,
            accountType: "admin",
            sessionVersion: admin.sessionVersion
        },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: adminSessionAge / 1000
        }
    );

}
