import sharp from "sharp";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import { HttpError } from "../services/httpError.js";

const maxImageBytes = 5 * 1024 * 1024;

function requiredText(value, label, maxLength) {
    const text =
        typeof value === "string" ? value.trim() : "";

    if (!text || text.length > maxLength) {
        throw new HttpError(
            400,
            `Enter a ${label} of 1 to ${maxLength} characters.`
        );
    }

    return text;
}

export function productFields(body = {}) {
    const {
        title,
        description,
        price,
        category,
        condition
    } = body ?? {};

    const numericPrice =
        typeof price === "number" ||
        (typeof price === "string" && price.trim())
            ? Number(price)
            : NaN;

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        throw new HttpError(
            400,
            "Enter a valid non-negative price in EGP."
        );
    }

    if (
        !Product.schema.path("category").enumValues.includes(category)
    ) {
        throw new HttpError(
            400,
            "Choose a valid category."
        );
    }

    if (
        !Product.schema.path("condition").enumValues.includes(condition)
    ) {
        throw new HttpError(
            400,
            "Choose a valid condition."
        );
    }

    return {
        title: requiredText(title, "title", 120),
        description: requiredText(description, "description", 2000),
        price: numericPrice,
        category,
        condition
    };
}

export async function readProductImage(value) {
    if (!value) {
        throw new HttpError(
            400,
            "A product photo is required."
        );
    }

    const maxEncodedLength =
        Math.ceil(maxImageBytes / 3) * 4 + 32;

    if (
        typeof value !== "string" ||
        value.length > maxEncodedLength
    ) {
        throw new HttpError(
            400,
            "Choose an image of 5 MB or less."
        );
    }

    const match =
        /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);

    if (!match) {
        throw new HttpError(
            400,
            "Choose a valid JPG, PNG, or WebP image."
        );
    }

    const [, format, encoded] = match;

    const bytes = Buffer.from(encoded, "base64");

    if (bytes.length > maxImageBytes) {
        throw new HttpError(
            400,
            "Choose an image of 5 MB or less."
        );
    }

    if (bytes.toString("base64") !== encoded) {
        throw new HttpError(
            400,
            "Choose a valid JPG, PNG, or WebP image."
        );
    }

    try {
        const image = sharp(bytes, {
            limitInputPixels: 20_000_000
        });

        const metadata = await image.metadata();

        if (metadata.format !== format) {
            throw new Error();
        }

        const output = await image
            .autoOrient()
            .resize(1000, 1000, {
                fit: "inside",
                withoutEnlargement: true
            })
            .webp({ quality: 80 })
            .toBuffer();

        return output;

    } catch {
        throw new HttpError(
            400,
            "Choose a valid JPG, PNG, or WebP image under 20 megapixels."
        );
    }
}

export function validateProductId(req, res, next) {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return next(
            new HttpError(400, "Invalid listing ID.")
        );
    }

    next();
}