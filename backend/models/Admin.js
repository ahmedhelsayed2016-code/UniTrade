import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import { normalizeEmail } from "../validators/authValidation.js";

const adminSchema = new mongoose.Schema({
    firstName: {
        type: String,
        maxlength: 60,
        required: true,
        trim: true
    },

    lastName: {
        type: String,
        maxlength: 60,
        required: true,
        trim: true
    },

    username: {
        type: String,
        match: /^[A-Za-z0-9_.-]{3,30}$/,
        required: true,
        trim: true,
        unique: true
    },

    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        validate: value => Boolean(normalizeEmail(value)),
        unique: true
    },

    password: {
        type: String,
        required: true,
        minlength: 8,
        validate: value => !bcrypt.truncates(value),
        select: false
    },

    role: {
        type: String,
        enum: ["admin"],
        default: "admin",
        immutable: true
    },

    suspended: {
        type: Boolean,
        default: false
    },

    sessionVersion: {
        type: Number,
        min: 0,
        validate: Number.isSafeInteger,
        default: 0
    }

}, {
    collection: "admins",
    timestamps: true,
    toJSON: { transform(_doc, result) { delete result.password; return result; } }
});

adminSchema.pre("save", async function () {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(
            this.password,
            12
        );
    }
});

adminSchema.methods.matchPassword = function (password) {
    return bcrypt.compare(password, this.password);
};

export default mongoose.model("Admin", adminSchema);