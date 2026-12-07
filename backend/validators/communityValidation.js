import mongoose from "mongoose";
import { HttpError } from "../services/httpError.js";

export function validId(value) {
    if (
        typeof value !== "string" ||
        !mongoose.isObjectIdOrHexString(value)
    ) {
        throw new HttpError(400, "Invalid ID.");
    }

    return value;
}

export function textInput(value, label) {
    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > 500
    ) {
        throw new HttpError(
            400,
            `Enter a ${label} of 1 to 500 characters.`
        );
    }

    return value.trim();
}