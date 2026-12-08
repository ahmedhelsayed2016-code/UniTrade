import * as service from "../services/authService.js";

import { adminProfile, loginAdmin, adminSessionAge } from "../services/adminService.js";

export const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/"
};

export async function register(req, res) {
    const student = await service.register(req.body);

    res.status(201).json({
        message: "Account created successfully",
        student
    });
}

export async function login(req, res) {
    const { token, student } =
        await service.login(req.body);

    res.cookie("token", token, {
        ...cookieOptions,
        maxAge: service.sessionAge
    });

    res.status(200).json({
        message: "Login successful",
        student
    });
}

export async function adminLogin(req, res) {
    const { token, admin } = await loginAdmin(req.body);
    res.cookie("token", token, { ...cookieOptions, maxAge: adminSessionAge });
    res.json({ admin });
}

export function logout(req, res) {
    res.clearCookie("token", cookieOptions);
    res.clearCookie("adminReturn", { ...cookieOptions, path: "/api/auth/demo/exit" });

    res.status(200).json({
        message: "Logged out successfully"
    });
}

export async function getProfile(req, res) {
    res.json(req.admin ? { admin: adminProfile(req.admin) } : { student: service.studentProfile(req.student) });
}

export async function updateProfile(req, res) {
    const student = await service.updateProfile(
        req.student._id,
        req.body
    );

    res.status(200).json({
        student
    });
}

export async function getPhoto(req, res) {
    const result = await service.getPhoto(
        req.student._id
    );

    return res.redirect(302, result.redirect);
}
