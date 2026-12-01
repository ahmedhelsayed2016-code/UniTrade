import sharp from "sharp";

const maxImageBytes = 1024 * 1024; // أقصى حجم للصورة 1 ميجا
export const validCategories = ["electronics", "books", "summaries", "supplies"];
export const validConditions = ["new", "like-new", "used"];
export const validStatuses = ["available", "sold"];

// دالة معالجة وضغط صورة المنتج
async function readItemImage(value) {
    if (value == null || value === "") return {};
    if (typeof value !== "string" || value.length > Math.ceil(maxImageBytes / 3) * 4 + 32) {
        throw new Error("Choose an image of 1 MB or less.");
    }
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) throw new Error("Choose a valid JPG, PNG, or WebP image.");

    const [, mediaType, encoded] = match;
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > maxImageBytes) throw new Error("Choose an image of 1 MB or less.");
    if (bytes.toString("base64") !== encoded) throw new Error("Choose a valid JPG, PNG, or WebP image.");

    try {
        const imageProcessor = sharp(bytes, { limitInputPixels: 20_000_000 });
        if (`image/${(await imageProcessor.metadata()).format}` !== mediaType) throw new Error();
        const image = await imageProcessor
            .autoOrient()
            .resize(900, 900, { fit: "inside", withoutEnlargement: true })
            .webp()
            .toBuffer();
        return { image, imageType: "image/webp" };
    } catch {
        throw new Error("Choose a valid JPG, PNG, or WebP image under 20 megapixels.");
    }
}

// دالة التحقق من البيانات عند إضافة منتج جديد
export async function validateItemData(body) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 3 || title.length > 100) {
        throw new Error("Enter a title between 3 and 100 characters.");
    }

    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (description.length < 5 || description.length > 1000) {
        throw new Error("Enter a description between 5 and 1000 characters.");
    }

    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
        throw new Error("Enter a valid price (0 or more).");
    }

    const category = typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
    if (!validCategories.includes(category)) {
        throw new Error("Select a valid category: electronics, books, summaries, or supplies.");
    }

    const condition = typeof body.condition === "string" ? body.condition.trim().toLowerCase() : "used";
    if (!validConditions.includes(condition)) {
        throw new Error("Select a valid condition: new, like-new, or used.");
    }

    const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "available";
    if (!validStatuses.includes(status)) {
        throw new Error("Select a valid status: available or sold.");
    }

    const imageData = await readItemImage(body.image);

    return {
        title,
        description,
        price,
        category,
        condition,
        status,
        ...imageData
    };
}

// دالة التحقق من البيانات عند تعديل منتج موجود
export async function validateItemUpdateData(body) {
    const updates = {};

    if (body.title !== undefined) {
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (title.length < 3 || title.length > 100) {
            throw new Error("Enter a title between 3 and 100 characters.");
        }
        updates.title = title;
    }

    if (body.description !== undefined) {
        const description = typeof body.description === "string" ? body.description.trim() : "";
        if (description.length < 5 || description.length > 1000) {
            throw new Error("Enter a description between 5 and 1000 characters.");
        }
        updates.description = description;
    }

    if (body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
            throw new Error("Enter a valid price (0 or more).");
        }
        updates.price = price;
    }

    if (body.category !== undefined) {
        const category = typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
        if (!validCategories.includes(category)) {
            throw new Error("Select a valid category: electronics, books, summaries, or supplies.");
        }
        updates.category = category;
    }

    if (body.condition !== undefined) {
        const condition = typeof body.condition === "string" ? body.condition.trim().toLowerCase() : "";
        if (!validConditions.includes(condition)) {
            throw new Error("Select a valid condition: new, like-new, or used.");
        }
        updates.condition = condition;
    }

    if (body.status !== undefined) {
        const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
        if (!validStatuses.includes(status)) {
            throw new Error("Select a valid status: available or sold.");
        }
        updates.status = status;
    }

    if (body.image !== undefined && body.image !== "") {
        const imageData = await readItemImage(body.image);
        Object.assign(updates, imageData);
    }

    return updates;
}