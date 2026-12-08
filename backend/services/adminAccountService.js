import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Student from "../models/Student.js";
import Admin from "../models/Admin.js";
import { fields, oneOf } from "../validators/adminValidation.js";
import { profileData, registrationData, normalizeEmail, passwordError, birthAndGender } from "../validators/authValidation.js";
import { HttpError } from "./httpError.js";

const names = ["firstName", "lastName", "username", "email"];
const academic = ["university", "otherUniversity", "major"];
const studentFields = [...names, ...academic, "birthDate", "gender", "role", "suspended"];
const adminFields = [...names, "suspended"];

function checkInput(body, allowed) {
    fields(body, allowed);
    for (const [key, value] of Object.entries(body)) {
        if (key === "suspended" ? typeof value !== "boolean" : typeof value !== "string") {
            throw new HttpError(400, "Invalid " + key + ".");
        }
    }
    if ("role" in body) oneOf(body.role, ["student", "moderator"], "role");
    if ("email" in body && !normalizeEmail(body.email)) throw new HttpError(400, "Invalid email.");
    if ("password" in body && passwordError(body.password)) throw new HttpError(400, passwordError(body.password));
}

async function adminTransaction(actor, work) {
    // Every administrator membership change writes the same lock before reading accounts.
    const locks = mongoose.connection.collection("adminlocks");
    try {
        await locks.updateOne({ _id: "membership" }, { $setOnInsert: { revision: 0 } }, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
    return mongoose.connection.transaction(async session => {
        await locks.updateOne({ _id: "membership" }, { $inc: { revision: 1 } }, { session });
        const current = await Admin.findById(actor._id).session(session);
        if (!current || current.suspended || current.sessionVersion !== actor.sessionVersion) {
            throw new HttpError(401, "Sign in again.");
        }
        return work(session);
    });
}

export async function createAccount(kind, body, actor) {
    const isAdmin = kind === "admins";
    checkInput(body, [...(isAdmin ? adminFields : studentFields), "password"]);
    if (isAdmin) {
        return adminTransaction(actor, async session => {
            const account = new Admin(body);
            await account.save({ session });
            return account._id;
        });
    }
    const data = await registrationData({ ...body, confirmPassword: body.password });
    const account = await Student.create({ ...data, role: body.role ?? "student", suspended: body.suspended ?? false });
    return account._id;
}

export async function changeAccount(kind, id, body, actor, operation, selfService = false) {
    const isAdmin = kind === "admins";
    if (operation === "password") {
        checkInput(body, selfService ? ["password", "currentPassword"] : ["password"]);
        if (typeof body.password !== "string") throw new HttpError(400, "Enter a new password.");
    } else if (operation === "edit") {
        checkInput(body, selfService ? names : isAdmin ? adminFields : studentFields);
    }
    const model = isAdmin ? Admin : Student;
    async function change(session) {
        const query = model.findById(id).session(session);
        if (selfService && operation === "password") query.select("+password");
        const account = await query;
        if (!account) throw new HttpError(404, "Account not found.");
        if (isAdmin && operation === "password" && account._id.equals(actor._id)) {
            if (!selfService) throw new HttpError(403, "Change your own password in Settings.");
            const current = body.currentPassword;
            if (typeof current !== "string" || !current || bcrypt.truncates(current) || !await account.matchPassword(current)) {
                throw new HttpError(403, "Current password is incorrect.");
            }
        }
        const removing = operation === "delete";
        if (isAdmin && (removing || body.suspended === true)) {
            if (account._id.equals(actor._id)) throw new HttpError(409, "You cannot suspend or delete your own account.");
            if (!account.suspended && !await Admin.exists({ _id: { $ne: account._id }, suspended: { $ne: true } }).session(session)) {
                throw new HttpError(409, "Keep at least one active administrator.");
            }
            if (removing) {
                await account.deleteOne({ session });
                return;
            }
        }
        if (removing) account.suspended = true;
        else if (operation === "password") account.password = body.password;
        else {
            if (!isAdmin && [...academic, "username", "firstName", "lastName"].some(key => key in body)) {
                account.set(await profileData({ ...account.toObject(), ...body }));
            }
            if (!isAdmin && ("birthDate" in body || "gender" in body)) {
                account.set(birthAndGender(body.birthDate ?? account.birthDate.toISOString().slice(0, 10), body.gender ?? account.gender));
            }
            for (const key of isAdmin ? adminFields : ["email", "role", "suspended"]) {
                if (Object.hasOwn(body, key)) account[key] = body[key];
            }
        }
        if (["email", "password", "role", "suspended"].some(key => account.isModified(key))) account.sessionVersion++;
        await account.save({ session });
        return account;
    }
    return isAdmin ? adminTransaction(actor, change) : mongoose.connection.transaction(change);
}
