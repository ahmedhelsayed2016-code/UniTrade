
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Report from "../models/Report.js";

import PurchaseRequest, {
    includesProducts
} from "../models/PurchaseRequest.js";

import {
    sellerRatingSummaries
} from "../models/Review.js";

import {
    productFields,
    readProductImage
} from "../validators/productInput.js";

import {
    uploadImage,
    deleteImage
} from "./imageService.js";

import { HttpError } from "./httpError.js";

const editableStatuses = [
    "pending",
    "available",
    "rejected"
];

function ownedListing(params, studentId) {
    return {
        _id: params.id,
        seller: studentId,
        status: { $ne: "removed" }
    };
}

function editableListing(params, studentId) {
    return {
        ...ownedListing(params, studentId),
        status: { $in: editableStatuses }
    };
}

async function cleanupImage(publicId) {
    if (!publicId) return;

    try {
        await deleteImage(publicId);
    } catch (error) {
        console.error(
            "Product image cleanup failed:",
            publicId,
            error.message
        );
    }
}

export const listProducts = async ({ query }) => {
    const { search = "" } = query;

    if (typeof search !== "string") {
        throw new HttpError(
            400,
            "Provide a single search term."
        );
    }

    const keyword = search.trim().replace(/\s+/g, " ");

    const filter = {
        status: "available"
    };

    const category = query.category;

    if (category !== undefined) {
        const allowedCategories =
            Product.schema.path("category").enumValues;

        if (!allowedCategories.includes(category)) {
            throw new HttpError(400, "Invalid category.");
        }

        filter.category = category;
    }

    const condition = query.condition;

    if (condition !== undefined) {
        const allowedConditions =
            Product.schema.path("condition").enumValues;

        if (!allowedConditions.includes(condition)) {
            throw new HttpError(400, "Invalid condition.");
        }

        filter.condition = condition;
    }

    const rawMaxPrice = query.maxPrice;

    if (rawMaxPrice !== undefined) {
        const maxPrice = Number(rawMaxPrice);

        if (
            typeof rawMaxPrice !== "string" ||
            rawMaxPrice.trim() === "" ||
            !Number.isFinite(maxPrice) ||
            maxPrice < 0
        ) {
            throw new HttpError(
                400,
                "Maximum price must be a valid non-negative number."
            );
        }

        filter.price = { $lte: maxPrice };
    }

    const rawMinPrice = query.minPrice;

    if (rawMinPrice !== undefined) {
        const minPrice = Number(rawMinPrice);

        if (
            typeof rawMinPrice !== "string" ||
            rawMinPrice.trim() === "" ||
            !Number.isFinite(minPrice) ||
            minPrice < 0
        ) {
            throw new HttpError(
                400,
                "Minimum price must be a valid non-negative number."
            );
        }

        if (
            filter.price &&
            minPrice > filter.price.$lte
        ) {
            throw new HttpError(
                400,
                "Minimum price cannot be higher than maximum price."
            );
        }

        filter.price = {
            ...filter.price,
            $gte: minPrice
        };
    }

    if (keyword) {
        const escaped = keyword.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        const match = {
            $regex: escaped,
            $options: "i"
        };

        filter.$or = [
            { title: match },
            { description: match }
        ];
    }

    const { sort = "newest" } = query;

    const sortOptions = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        "price-asc": { price: 1 },
        "price-desc": { price: -1 }
    };

    if (
        typeof sort !== "string" ||
        !Object.hasOwn(sortOptions, sort)
    ) {
        throw new HttpError(400, "Invalid sort option.");
    }

    const rawPage = query.page;
    const page = rawPage === undefined ? 1 : Number(rawPage);

    if (
        rawPage !== undefined &&
        (
            typeof rawPage !== "string" ||
            !Number.isSafeInteger(page) ||
            page < 1
        )
    ) {
        throw new HttpError(
            400,
            "Page must be a positive whole number."
        );
    }

    const rawLimit = query.limit;
    const limit =
        rawLimit === undefined ? 0 : Number(rawLimit);

    if (
        rawLimit !== undefined &&
        (
            typeof rawLimit !== "string" ||
            !Number.isSafeInteger(limit) ||
            limit < 1
        )
    ) {
        throw new HttpError(
            400,
            "Limit must be a positive whole number."
        );
    }

    if (page > 1 && !limit) {
        throw new HttpError(
            400,
            "A limit is required when requesting a page after the first page."
        );
    }

    const skip = limit ? (page - 1) * limit : 0;

    if (!Number.isSafeInteger(skip)) {
        throw new HttpError(
            400,
            "Requested page is too large."
        );
    }

    const sortDirection = Object.values(sortOptions[sort])[0];

    const stableSort = {
        ...sortOptions[sort],
        _id: sortDirection
    };

    let productsQuery = Product
        .find(filter)
        .sort(stableSort);

    if (limit) {
        productsQuery = productsQuery
            .skip(skip)
            .limit(limit);
    }

    const products = await productsQuery
        .populate("seller", "firstName lastName");

    const total = limit
        ? await Product.countDocuments(filter)
        : products.length;

    const sellerIds = products
        .filter(product => product.seller)
        .map(product => product.seller._id);

    const ratings = await sellerRatingSummaries(sellerIds);

    return {
        total,
        products: products.map(product => ({
            ...product.toJSON(),

            sellerRating:
                ratings.get(String(product.seller?._id)) ??
                {
                    reviewCount: 0,
                    averageRating: null
                }
        }))
    };
};

export const listMine = async ({ studentId }) => {
    return await Product.find({
        seller: studentId,
        status: { $ne: "removed" }
    }).sort({ createdAt: -1 });
};

export const getMine = async ({ params, studentId }) => {
    const product = await Product.findOne(
        ownedListing(params, studentId)
    );

    if (!product) {
        throw new HttpError(404, "Listing not found.");
    }

    return product;
};

export const getImage = async ({
    params,
    sessionStudent
}) => {
    let product = await Product.findOne({
        _id: params.id,
        status: "available"
    }).select("imageUrl");

    if (!product) {
        const student = await sessionStudent();

        if (student) {
            const filter =
                student.role === "moderator"
                    ? { _id: params.id }
                    : {
                        _id: params.id,
                        seller: student._id,
                        status: { $ne: "removed" }
                    };

            product = await Product
                .findOne(filter)
                .select("imageUrl");
        }
    }

    if (!product?.imageUrl) {
        throw new HttpError(
            404,
            "Listing image not found."
        );
    }

    return {
        redirect: product.imageUrl
    };
};

export const getProduct = async ({ params }) => {
    const product = await Product.findOne({
        _id: params.id,
        status: "available"
    }).populate("seller", "firstName lastName");

    if (!product) {
        throw new HttpError(404, "Listing not found.");
    }

    return product;
};

export const createProduct = async ({
    body,
    studentId
}) => {
    const fields = productFields(body);

    const image = await readProductImage(
        body?.imageData
    );

    const uploaded = await uploadImage(
        image,
        "products"
    );

    let product;

    try {
        product = await Product.create({
            ...fields,
            seller: studentId,
            imageUrl: uploaded.url,
            imagePublicId: uploaded.publicId
        });

    } catch (error) {
        await cleanupImage(uploaded.publicId);
        throw error;
    }

    return product;
};

export const updateProduct = async ({
    params,
    body,
    studentId
}) => {
    const updates = {
        ...productFields(body),
        status: "pending"
    };

    let uploaded;

    const exists = await Product.exists(
        editableListing(params, studentId)
    );

    if (!exists) {
        throw new HttpError(
            404,
            "Editable listing not found. Reserved or sold listings cannot be edited."
        );
    }

    if (body?.imageData !== undefined) {
        const image = await readProductImage(
            body.imageData
        );

        uploaded = await uploadImage(
            image,
            "products"
        );

        updates.imageUrl = uploaded.url;
        updates.imagePublicId = uploaded.publicId;
    }

    let result;

    try {
        result = await mongoose.connection.transaction(
            async session => {

                const previous = await Product
                    .findOne(
                        editableListing(params, studentId)
                    )
                    .select("+imagePublicId")
                    .session(session);

                if (!previous) return null;

                const listing =
                    await Product.findOneAndUpdate(
                        editableListing(params, studentId),
                        { $set: updates },
                        {
                            returnDocument: "after",
                            runValidators: true,
                            session
                        }
                    );

                if (!listing) return null;

                await PurchaseRequest.updateMany(
                    {
                        ...includesProducts([listing._id]),
                        status: {
                            $in: ["pending", "inquiry"]
                        }
                    },
                    {
                        $set: {
                            status: "cancelled"
                        }
                    },
                    { session }
                );

                return {
                    listing,
                    oldPublicId: previous.imagePublicId
                };
            }
        );

    } catch (error) {
        await cleanupImage(uploaded?.publicId);
        throw error;
    }

    if (!result) {
        await cleanupImage(uploaded?.publicId);

        throw new HttpError(
            404,
            "Editable listing not found."
        );
    }

    if (uploaded) {
        await cleanupImage(result.oldPublicId);
    }

    return result.listing;
};

export const deleteProduct = async ({
    params,
    studentId
}) => {
    const removed = await mongoose.connection.transaction(
        async session => {

            const result = await Product.updateOne(
                editableListing(params, studentId),
                {
                    $set: {
                        status: "removed"
                    }
                },
                { session }
            );

            if (!result.matchedCount) {
                return false;
            }

            await PurchaseRequest.updateMany(
                {
                    ...includesProducts([params.id]),
                    status: {
                        $in: ["pending", "inquiry"]
                    }
                },
                {
                    $set: {
                        status: "cancelled"
                    }
                },
                { session }
            );

            await Report.updateMany(
                {
                    product: params.id,
                    status: "open"
                },
                {
                    $set: {
                        status: "resolved",
                        resolution: "removed"
                    }
                },
                { session }
            );

            return true;
        }
    );

    if (!removed) {
        throw new HttpError(
            404,
            "Removable listing not found. Reserved or sold listings cannot be deleted."
        );
    }
};
