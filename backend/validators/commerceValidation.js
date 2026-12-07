import mongoose from "mongoose";

export function validId(value) {
    return mongoose.isObjectIdOrHexString(value);
}