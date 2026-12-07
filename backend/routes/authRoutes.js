import express from "express";

import {
    register,
    login,
    logout,
    getProfile,
    updateProfile,
    getPhoto
} from "../controllers/authController.js";

import {
    requireStudent
} from "../middleware/requireStudent.js";

import {
    noStore
} from "../middleware/noStore.js";

import {
    authRateLimit
} from "../middleware/authRateLimit.js";

const router = express.Router();

const readProfileBody = express.json({
    limit: "8mb"
});

const readLoginBody = express.json({
    limit: "16kb"
});

const loginLimiter = authRateLimit(30, 5);

const registerLimiter = authRateLimit(10, 3);

router.use(noStore);

router.post(
    "/register",
    readProfileBody,
    registerLimiter,
    register
);

router.post(
    "/login",
    readLoginBody,
    loginLimiter,
    login
);

router.post(
    "/logout",
    logout
);

router.get(
    "/me",
    getProfile
);

router.patch(
    "/me",
    requireStudent,
    readProfileBody,
    updateProfile
);

router.get(
    "/me/photo",
    requireStudent,
    getPhoto
);

export default router;