import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { cookieOptions } from "../controllers/authController.js";
import { getSessionAccount } from "./requireAccount.js";
import { adminProfile } from "../services/adminService.js";
import { demoProfile, previewRead } from "../services/demoPreview.js";
import { HttpError } from "../services/httpError.js";

const returnPath = "/api/auth/demo/exit";
const lifetime = 60 * 60;
const roles = ["student", "moderator"];
const fingerprint = token => createHash("sha256").update(token).digest("hex");

function claims(token) {
    try {
        return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return null;
    }
}

export function enterDemo(req, res) {
    const role = req.body?.role;
    if (!roles.includes(role)) throw new HttpError(400, "Choose a valid demo role.");
    const original = req.cookies.token;
    const remaining = claims(original)?.exp - Math.floor(Date.now() / 1000);
    if (!(remaining > 0)) throw new HttpError(401, "Sign in again.");
    const expiresIn = Math.min(lifetime, remaining);
    const token = jwt.sign({ accountType: "demo", role, original: fingerprint(original) },
        process.env.JWT_SECRET, { algorithm: "HS256", expiresIn });
    res.cookie("adminReturn", original, { ...cookieOptions, path: returnPath, maxAge: expiresIn * 1000 });
    res.cookie("token", token, { ...cookieOptions, maxAge: expiresIn * 1000 });
    res.json({ student: demoProfile(role) });
}

export async function exitDemo(req, res) {
    const demo = req.demo;
    const original = req.cookies?.adminReturn;
    if (!demo || !original || fingerprint(original) !== demo.original) {
        throw new HttpError(401, "No active administrator session to restore.");
    }
    const account = await getSessionAccount({ cookies: { token: original } });
    if (!account?.admin) throw new HttpError(401, "Administrator session expired. Log out and sign in again.");
    const remaining = claims(original)?.exp - Math.floor(Date.now() / 1000);
    if (!(remaining > 0)) throw new HttpError(401, "Administrator session expired.");
    res.clearCookie("adminReturn", { ...cookieOptions, path: returnPath });
    res.cookie("token", original, { ...cookieOptions, maxAge: remaining * 1000 });
    res.json({ admin: adminProfile(account.admin) });
}

export function protectDemo(req, res, next) {
    const token = req.cookies?.token;
    if (!token || jwt.decode(token)?.accountType !== "demo") return next();
    res.set("Cache-Control", "no-store");
    const demo = claims(token);
    if (!demo || !roles.includes(demo.role)) throw new HttpError(401, "Demo session expired.");
    req.demo = demo;
    const path = req.path.replace(/\/+$/, "").toLowerCase();
    if (req.method === "POST" && ["/auth/logout", "/auth/demo/exit"].includes(path)) return next();
    if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(403, "Demo Mode is read-only.");
    const preview = previewRead(path, demo.role);
    if (preview !== undefined) return res.json(preview);
    if (path === "/products" || /^\/products\/[a-f0-9]{24}(\/image)?$/.test(path) ||
        /^\/reviews\/(product|seller)\/[a-f0-9]{24}$/.test(path)) return next();
    throw new HttpError(403, "This resource is unavailable in Demo Mode.");
}
