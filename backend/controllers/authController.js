import * as service from "../services/authService.js";

const cookieOptions = {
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

export function logout(req, res) {
    res.clearCookie("token", cookieOptions);

    res.status(200).json({
        message: "Logged out successfully"
    });
}

export async function getProfile(req, res) {
    const student = await service.getProfile(
        req.cookies?.token
    );

    res.status(200).json({
        student
    });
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