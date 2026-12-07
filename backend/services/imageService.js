import cloudinary, {
    isCloudinaryConfigured
} from "../config/cloudinary.js";

import { HttpError } from "./httpError.js";

export async function uploadImage(buffer, folder) {
    if (!isCloudinaryConfigured()) {
        throw new HttpError(
            503,
            "Image storage is not configured."
        );
    }

    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        throw new HttpError(
            400,
            "Invalid image."
        );
    }

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `unitrade/${folder}`,
                resource_type: "image",
                format: "webp",
                overwrite: false
            },
            (error, result) => {
                if (error || !result?.secure_url || !result?.public_id) {
                    return reject(
                        new HttpError(502, "Could not upload image.")
                    );
                }

                resolve({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }
        );

        stream.on("error", () => {
            reject(
                new HttpError(502, "Could not upload image.")
            );
        });

        stream.end(buffer);
    });
}

export async function deleteImage(publicId) {
    if (!publicId) return;

    if (!isCloudinaryConfigured()) {
        throw new HttpError(
            503,
            "Image storage is not configured."
        );
    }

    try {
        const result = await cloudinary.uploader.destroy(
            publicId,
            {
                resource_type: "image",
                invalidate: true
            }
        );

        if (!["ok", "not found"].includes(result.result)) {
            throw new Error("Deletion failed");
        }

        return result;

    } catch {
        throw new HttpError(
            502,
            "Could not delete image."
        );
    }
}