import mongoose from "mongoose";
import Product from "../models/Product.js";
import Student from "../models/Student.js";
import Report from "../models/Report.js";

import PurchaseRequest, {
    includesProducts,
    requestProductIds
} from "../models/PurchaseRequest.js";

import {
    validId,
    textInput
} from "../validators/communityValidation.js";

import { HttpError } from "./httpError.js";

const activeStatuses = ["inquiry", "pending", "accepted"];

function sameId(a, b) {
    return String(a) === String(b);
}

function requestItems(products) {
    return {
        product: products[0]._id,

        title: products.length > 1
            ? `${products.length} items`
            : products[0].title,

        price: products.reduce(
            (sum, product) => sum + product.price,
            0
        ),

        items: products.length > 1
            ? products.map(({ _id, title, price }) => ({
                product: _id,
                title,
                price
            }))
            : undefined
    };
}

async function lockAvailableProducts(ids, session) {
    const locked = await Product.updateMany(
        {
            _id: { $in: ids },
            status: "available"
        },
        {
            $inc: { __v: 1 }
        },
        {
            session,
            timestamps: false
        }
    );

    if (locked.matchedCount !== ids.length) {
        throw new HttpError(
            409,
            "A requested listing is no longer available."
        );
    }

    return Product.find({
        _id: { $in: ids }
    })
        .select("seller title price")
        .sort({ _id: 1 })
        .session(session);
}

function sameProducts(exchange, ids) {
    const existing = requestProductIds(exchange).map(String);

    return existing.length === ids.length &&
        existing.every(id => ids.includes(id));
}

async function removePurchasedCartItems(
    buyer,
    ids,
    fromCart,
    session
) {
    const filter = { _id: buyer };

    if (fromCart) {
        filter.cart = { $all: ids };
    }

    const cart = await Student.updateOne(
        filter,
        {
            $pull: {
                cart: { $in: ids }
            }
        },
        { session }
    );

    if (!cart.matchedCount) {
        throw new HttpError(
            409,
            "Your cart changed. Refresh it and try again."
        );
    }
}

export const createRequest = async ({ body, studentId }) => {
    const kind = body?.kind ?? "purchase";

    if (!["purchase", "inquiry"].includes(kind)) {
        throw new HttpError(400, "Invalid request type.");
    }

    const fromCart = body?.productIds !== undefined;

    const input = fromCart
        ? body.productIds
        : [body?.productId];

    if (!Array.isArray(input) || !input.length) {
        throw new HttpError(
            400,
            "Choose at least one item."
        );
    }

    const ids = input.map(
        value => validId(value).toLowerCase()
    );

    if (new Set(ids).size !== ids.length) {
        throw new HttpError(
            400,
            "Each product can appear only once."
        );
    }

    const rawMessage = body?.message;

    const text =
        kind === "inquiry" ||
        (rawMessage !== undefined && rawMessage !== "")
            ? textInput(rawMessage, "message")
            : null;

    const buyer = studentId;

    const request = await mongoose.connection.transaction(
        async session => {

            const products = await lockAvailableProducts(
                ids,
                session
            );

            const seller = products[0].seller;

            if (sameId(seller, buyer)) {
                throw new HttpError(
                    403,
                    "You cannot buy or contact yourself about your own listing."
                );
            }

            if (
                products.some(
                    product => !sameId(product.seller, seller)
                )
            ) {
                throw new HttpError(
                    400,
                    "Choose items from one seller per request."
                );
            }

            const existing = await PurchaseRequest.find({
                ...includesProducts(ids),
                buyer,
                status: { $in: activeStatuses }
            }).session(session);

            if (
                existing.some(
                    exchange => exchange.status !== "inquiry"
                ) ||
                (kind === "inquiry" && existing.length)
            ) {
                throw new HttpError(
                    409,
                    "You already have a conversation or purchase request for one of these items. Open Requests to continue."
                );
            }

            if (kind === "purchase") {
                const exchange = existing.find(
                    exchange => sameProducts(exchange, ids)
                );

                if (exchange) {
                    if (text) {
                        if (exchange.messages.length >= 50) {
                            throw new HttpError(
                                409,
                                "The conversation has reached its message limit."
                            );
                        }

                        exchange.messages.push({
                            sender: buyer,
                            text
                        });
                    }

                    await removePurchasedCartItems(
                        buyer,
                        ids,
                        fromCart,
                        session
                    );

                    exchange.set(requestItems(products));

                    exchange.status = "pending";

                    await exchange.save({ session });

                    return exchange;
                }
            }

            if (fromCart && kind === "inquiry") {
                const exists = await Student.exists({
                    _id: buyer,
                    cart: { $all: ids }
                }).session(session);

                if (!exists) {
                    throw new HttpError(
                        409,
                        "Your cart changed. Refresh it and try again."
                    );
                }
            }

            if (kind === "purchase") {
                await removePurchasedCartItems(
                    buyer,
                    ids,
                    fromCart,
                    session
                );
            }

            const [created] = await PurchaseRequest.create(
                [{
                    ...requestItems(products),
                    buyer,
                    seller,

                    status: kind === "inquiry"
                        ? "inquiry"
                        : "pending",

                    messages: text
                        ? [{ sender: buyer, text }]
                        : []
                }],
                { session }
            );

            return created;
        }
    );

    return request;
};

export const listRequests = async ({ studentId }) => {
    const id = studentId;

    const requests = await PurchaseRequest.find({
        $or: [
            { buyer: id },
            { seller: id }
        ]
    })
        .populate(
            "buyer seller",
            "firstName lastName username"
        )
        .populate("product", "title price status")
        .sort({ updatedAt: -1 });

    return requests;
};

export const sendMessage = async ({
    params,
    body,
    studentId
}) => {
    const id = validId(params.id);

    const text = textInput(body?.message, "message");

    const student = studentId;

    const updated = await PurchaseRequest.findOneAndUpdate(
        {
            _id: id,

            $or: [
                { buyer: student },
                { seller: student }
            ],

            status: { $in: activeStatuses },

            "messages.49": { $exists: false }
        },
        {
            $push: {
                messages: {
                    sender: student,
                    text
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!updated) {
        throw new HttpError(
            409,
            "Conversation unavailable, closed or at the 50-message limit."
        );
    }

    return updated;
};

export const updateRequest = async ({
    params,
    body,
    studentId
}) => {
    const id = validId(params.id);

    const action = body?.action;

    if (
        ![
            "request",
            "accept",
            "reject",
            "cancel",
            "complete"
        ].includes(action)
    ) {
        throw new HttpError(400, "Invalid action.");
    }

    const student = studentId;

    const request = await mongoose.connection.transaction(
        async session => {

            const exchange = await PurchaseRequest.findOne({
                _id: id,

                $or: [
                    { buyer: student },
                    { seller: student }
                ]
            }).session(session);

            if (!exchange) {
                throw new HttpError(
                    404,
                    "Request not found."
                );
            }

            const isSeller = sameId(
                exchange.seller,
                student
            );

            const isBuyer = sameId(
                exchange.buyer,
                student
            );

            const ids = requestProductIds(exchange);

            async function changeStatus(from, to) {
                const result = await Product.updateMany(
                    {
                        _id: { $in: ids },
                        seller: exchange.seller,
                        status: from
                    },
                    {
                        $set: {
                            status: to
                        }
                    },
                    { session }
                );

                if (result.matchedCount !== ids.length) {
                    throw new HttpError(
                        409,
                        "One or more items are no longer eligible for this action."
                    );
                }
            }

            if (action === "request") {
                if (!isBuyer || exchange.status !== "inquiry") {
                    throw new HttpError(
                        403,
                        "Only the buyer can turn an inquiry into a purchase request."
                    );
                }

                const products = await lockAvailableProducts(
                    ids,
                    session
                );

                if (
                    products.some(
                        product => !sameId(
                            product.seller,
                            exchange.seller
                        )
                    )
                ) {
                    throw new HttpError(
                        409,
                        "The seller of an item has changed."
                    );
                }

                const existing = await PurchaseRequest.exists({
                    ...includesProducts(ids),

                    buyer: student,

                    _id: { $ne: exchange._id },

                    status: {
                        $in: ["pending", "accepted"]
                    }
                }).session(session);

                if (existing) {
                    throw new HttpError(
                        409,
                        "You already have a purchase request for one of these items."
                    );
                }

                await removePurchasedCartItems(
                    student,
                    ids,
                    false,
                    session
                );

                exchange.set(requestItems(products));

                exchange.status = "pending";

            } else if (action === "accept") {

                if (!isSeller || exchange.status !== "pending") {
                    throw new HttpError(
                        403,
                        "Only the seller can accept a pending request."
                    );
                }

                await changeStatus("available", "reserved");

                exchange.status = "accepted";

                await PurchaseRequest.updateMany(
                    {
                        ...includesProducts(ids),

                        _id: { $ne: exchange._id },

                        status: "pending"
                    },
                    {
                        $set: {
                            status: "rejected"
                        }
                    },
                    { session }
                );

                await PurchaseRequest.updateMany(
                    {
                        ...includesProducts(ids),

                        _id: { $ne: exchange._id },

                        status: "inquiry"
                    },
                    {
                        $set: {
                            status: "cancelled"
                        }
                    },
                    { session }
                );

            } else if (action === "reject") {

                if (!isSeller || exchange.status !== "pending") {
                    throw new HttpError(
                        403,
                        "Only the seller can reject a pending request."
                    );
                }

                exchange.status = "rejected";

            } else if (action === "cancel") {

                if (
                    exchange.status === "inquiry" ||
                    (exchange.status === "pending" && isBuyer)
                ) {
                    exchange.status = "cancelled";

                } else if (exchange.status === "accepted") {

                    await changeStatus(
                        "reserved",
                        "available"
                    );

                    exchange.status = "cancelled";

                } else {
                    throw new HttpError(
                        403,
                        "This request cannot be cancelled."
                    );
                }

            } else {

                if (!isBuyer || exchange.status !== "accepted") {
                    throw new HttpError(
                        403,
                        "Only the buyer can confirm an accepted exchange."
                    );
                }

                await changeStatus("reserved", "sold");

                exchange.status = "completed";

                exchange.completedAt = new Date();
            }

            await exchange.save({ session });

            return exchange;
        }
    );

    return request;
};

export const createReport = async ({
    body,
    studentId
}) => {
    const productId = validId(body?.productId);

    const reason = textInput(
        body?.reason,
        "report reason"
    );

    const reporter = studentId;

    const report = await mongoose.connection.transaction(
        async session => {

            const product = await Product.findOneAndUpdate(
                {
                    _id: productId,
                    status: "available"
                },
                {
                    $inc: { __v: 1 }
                },
                {
                    session,
                    returnDocument: "after",
                    timestamps: false
                }
            );

            if (!product) {
                throw new HttpError(
                    404,
                    "Available listing not found."
                );
            }

            if (sameId(product.seller, reporter)) {
                throw new HttpError(
                    403,
                    "You cannot report your own listing."
                );
            }

            const existing = await Report.exists({
                product: productId,
                reporter,
                status: "open"
            }).session(session);

            if (existing) {
                throw new HttpError(
                    409,
                    "You already reported this listing."
                );
            }

            const [created] = await Report.create(
                [{
                    product: productId,
                    reporter,
                    reason
                }],
                { session }
            );

            return created;
        }
    );

    return report;
};

export const getModeration = async () => {
    const [pending, available, reports] = await Promise.all([
        Product.find({
            status: "pending"
        })
            .populate("seller", "firstName lastName")
            .sort({ createdAt: 1 }),

        Product.find({
            status: "available"
        })
            .populate("seller", "firstName lastName")
            .sort({ createdAt: -1 }),

        Report.find({
            status: "open"
        })
            .populate("reporter", "firstName lastName")
            .populate({
                path: "product",

                populate: {
                    path: "seller",
                    select: "firstName lastName"
                }
            })
            .sort({ createdAt: 1 })
    ]);

    return {
        pending,
        available,
        reports
    };
};

export const moderateProduct = async ({
    params,
    body,
    sourceReportId
}) => {
    const id = validId(params.id);

    const action = body?.action;

    if (!["approve", "reject", "remove"].includes(action)) {
        throw new HttpError(
            400,
            "Invalid moderation action."
        );
    }

    const status = {
        approve: "available",
        reject: "rejected",
        remove: "removed"
    }[action];

    const allowed =
        action === "remove"
            ? ["pending", "available", "reserved", "rejected"]
            : ["pending"];

    const filter = {
        _id: id,

        status: { $in: allowed }
    };

    if (action !== "remove") {
        const reviewedAt = body?.updatedAt;

        const timestamp = new Date(
            typeof reviewedAt === "string"
                ? reviewedAt
                : "invalid"
        );

        if (Number.isNaN(timestamp.getTime())) {
            throw new HttpError(
                400,
                "Refresh the listing before reviewing it."
            );
        }

        filter.updatedAt = timestamp;
    }

    const product = await mongoose.connection.transaction(
        async session => {

            if (sourceReportId) {
                const open = await Report.updateOne(
                    { _id: sourceReportId, product: id, status: "open" },
                    { $inc: { __v: 1 } }, { session, timestamps: false }
                );
                if (!open.matchedCount) throw new HttpError(409, "Report already resolved.");
            }
            const listing = await Product.findOneAndUpdate(
                filter,
                {
                    $set: { status }
                },
                {
                    session,
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!listing) {
                throw new HttpError(
                    409,
                    "This listing changed or is no longer eligible. Refresh and review again."
                );
            }

            if (action === "approve" && !listing.imageUrl) {
                throw new HttpError(
                    409,
                    "The seller must add a product photo before approval."
                );
            }

            if (action !== "approve") {
                const affected = includesProducts([id]);

                if (action === "remove") {
                    const reserved = await PurchaseRequest.findOne({
                        ...affected,
                        status: "accepted"
                    }).session(session);

                    if (reserved?.items?.length) {
                        await Product.updateMany(
                            {
                                _id: {
                                    $in: requestProductIds(reserved)
                                },

                                status: "reserved",

                                seller: reserved.seller
                            },
                            {
                                $set: {
                                    status: "available"
                                }
                            },
                            { session }
                        );
                    }
                }

                await PurchaseRequest.updateMany(
                    {
                        ...affected,

                        status: { $in: activeStatuses }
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
                        product: id,

                        status: "open"
                    },
                    {
                        $set: {
                            status: "resolved",

                            resolution: status
                        }
                    },
                    { session }
                );
            }

            return listing;
        }
    );

    return product;
};

export const moderateReport = async ({ params }) => {
    const id = validId(params.id);

    const report = await Report.findOneAndUpdate(
        {
            _id: id,

            status: "open"
        },
        {
            $set: {
                status: "resolved",

                resolution: "dismissed"
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!report) {
        throw new HttpError(
            404,
            "Open report not found."
        );
    }

    return report;
};