import Student from "../models/Student.js";
import Product from "../models/Product.js";
import { HttpError } from "./httpError.js";
import { validId } from "../validators/commerceValidation.js";

const productFields =
    "title description price category condition imageUrl seller status";

function sameId(a, b) {
    return String(a) === String(b);
}

function validateId(productId) {
    if (!validId(productId)) {
        throw new HttpError(400, "Invalid product ID.");
    }
}

async function availableProduct(productId, studentId) {
    validateId(productId);

    const product = await Product.findOne({
        _id: productId,
        status: "available"
    }).select("_id seller");

    if (!product) {
        throw new HttpError(
            404,
            "Available product not found."
        );
    }

    if (sameId(product.seller, studentId)) {
        throw new HttpError(
            403,
            "You cannot add your own listing."
        );
    }

    return product;
}

async function getItems(studentId, field, filter) {
    const student = await Student.findById(studentId)
        .select(field)
        .populate({
            path: field,
            match: filter,
            select: productFields,
            populate: {
                path: "seller",
                select: "firstName lastName username"
            }
        });

    if (!student) {
        throw new HttpError(404, "Account not found.");
    }

    return student[field].filter(Boolean);
}

async function addItem(studentId, productId, field) {
    const product = await availableProduct(
        productId,
        studentId
    );

    const result = await Student.updateOne(
        { _id: studentId },
        {
            $addToSet: {
                [field]: product._id
            }
        }
    );

    if (!result.matchedCount) {
        throw new HttpError(404, "Account not found.");
    }
}

async function removeItem(studentId, productId, field) {
    validateId(productId);

    const result = await Student.updateOne(
        { _id: studentId },
        {
            $pull: {
                [field]: productId
            }
        }
    );

    if (!result.matchedCount) {
        throw new HttpError(404, "Account not found.");
    }
}

export const getCart = async ({ studentId }) => {
    const products = await getItems(
        studentId,
        "cart",
        { status: "available" }
    );

    const items = products.filter(product =>
        !sameId(
            product.seller?._id ?? product.seller,
            studentId
        )
    );

    return { items };
};

export const addCart = async ({ params, studentId }) => {
    await addItem(
        studentId,
        params.productId,
        "cart"
    );

    return {
        message: "Product added to cart."
    };
};

export const removeCart = async ({ params, studentId }) => {
    await removeItem(
        studentId,
        params.productId,
        "cart"
    );

    return {
        message: "Product removed from cart."
    };
};

export const getFavorites = async ({ studentId }) => {
    const items = await getItems(
        studentId,
        "favorites",
        { status: { $ne: "removed" } }
    );

    return { items };
};

export const addFavorite = async ({ params, studentId }) => {
    await addItem(
        studentId,
        params.productId,
        "favorites"
    );

    return {
        message: "Product added to favorites."
    };
};

export const removeFavorite = async ({ params, studentId }) => {
    await removeItem(
        studentId,
        params.productId,
        "favorites"
    );

    return {
        message: "Product removed from favorites."
    };
};