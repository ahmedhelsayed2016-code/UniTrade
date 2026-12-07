import mongoose from "mongoose";
import { HttpError } from "../services/httpError.js";

export function validId(value) {
    return mongoose.isObjectIdOrHexString(value);
}

export function reviewFields(body = {}) {
    const {
        exchangeId,
        rating,
        comment = ""
    } = body ?? {};

    if (!validId(exchangeId)) {
        throw new HttpError(
            400,
            "A valid exchange ID is required."
        );
    }

    const numericRating =
        typeof rating === "number" ||
        (typeof rating === "string" && rating.trim())
            ? Number(rating)
            : NaN;

    if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5
    ) {
        throw new HttpError(
            400,
            "Rating must be a whole number from 1 to 5."
        );
    }

    if (
        typeof comment !== "string" ||
        comment.trim().length > 500
    ) {
        throw new HttpError(
            400,
            "Review comment must be 500 characters or fewer."
        );
    }

    return {
        exchangeId,
        rating: numericRating,
        comment: comment.trim()
    };
}