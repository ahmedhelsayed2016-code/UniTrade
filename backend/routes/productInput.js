import sharp from "sharp";
import Product from "../models/Product.js";

const maxImageBytes = 512 * 1024;

export class ProductInputError extends Error {}

function requiredText(value, label, maxLength) {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text || text.length > maxLength) {
        throw new ProductInputError(`Enter a ${label} of 1 to ${maxLength} characters.`);
    }
    return text;
}

export function productFields(body = {}) {
    const { title, description, price, category, condition } = body ?? {};
    const numericPrice = typeof price === "number" ||
        (typeof price === "string" && price.trim()) ? Number(price) : NaN;

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        throw new ProductInputError("Enter a valid non-negative price in EGP.");
    }

    if (!Product.schema.path("category").enumValues.includes(category)) {
        throw new ProductInputError("Choose a valid category.");
    }
    if (!Product.schema.path("condition").enumValues.includes(condition)) {
        throw new ProductInputError("Choose a valid condition.");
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
    if (!value) throw new ProductInputError("A product photo is required.");
    const maxEncodedLength = Math.ceil(maxImageBytes / 3) * 4 + 32;
    if (typeof value !== "string" || value.length > maxEncodedLength) {
        throw new ProductInputError("Choose an image of 512 KB or less.");
    }

    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) {
        throw new ProductInputError("Choose a JPG, PNG, or WebP image.");
    }

    const [, format, encoded] = match;
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > maxImageBytes || bytes.toString("base64") !== encoded) {
        throw new ProductInputError("Choose a valid image of 512 KB or less.");
    }

    let output;
    try {
        const image = sharp(bytes, { limitInputPixels: 16_000_000 });
        const metadata = await image.metadata();
        if (metadata.format !== format) throw new Error();
        output = await image.autoOrient()
            .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 75 })
            .toBuffer();
    } catch {
        throw new ProductInputError("Choose a valid JPG, PNG, or WebP image under 16 megapixels.");
    }

    if (output.length > maxImageBytes) {
        throw new ProductInputError("Choose a smaller image.");
    }
    return output;
}
