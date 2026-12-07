import Review, {
    sellerRatingSummaries
} from "../models/Review.js";

import PurchaseRequest, {
    requestProductIds
} from "../models/PurchaseRequest.js";

import {
    validId,
    reviewFields
} from "../validators/reviewValidation.js";

import { HttpError } from "./httpError.js";

export const getProductReviews = async ({ params }) => {
    const productId = params.productId;

    if (!validId(productId)) {
        throw new HttpError(
            400,
            "Invalid product ID."
        );
    }

    const reviews = await Review.find({
        $or: [
            { product: productId },
            { additionalProducts: productId }
        ]
    })
        .populate(
            "reviewer",
            "firstName lastName username"
        )
        .sort({ createdAt: -1 })
        .lean();

    const total = reviews.reduce(
        (sum, review) => sum + review.rating,
        0
    );

    const averageRating = reviews.length
        ? Math.round(
            (total / reviews.length) * 10
        ) / 10
        : 0;

    return {
        reviews,
        reviewCount: reviews.length,
        averageRating
    };
};

export const getSellerReviews = async ({
    params,
    query
}) => {
    const sellerId = params.sellerId;

    if (!validId(sellerId)) {
        throw new HttpError(
            400,
            "Invalid seller ID."
        );
    }

    const ratings = await sellerRatingSummaries([
        sellerId
    ]);

    const summary =
        ratings.get(sellerId.toLowerCase()) ??
        {
            reviewCount: 0,
            averageRating: null
        };

    if (query.details === "1") {
        summary.reviews = await Review.find({
            seller: sellerId
        })
            .select(
                "rating comment reviewer createdAt"
            )
            .populate(
                "reviewer",
                "firstName lastName"
            )
            .sort({ createdAt: -1 })
            .limit(30)
            .lean();
    }

    return summary;
};

export const getMyReviews = async ({ studentId }) => {
    return await Review.find({
        reviewer: studentId
    })
        .select(
            "exchange rating comment createdAt"
        )
        .sort({ createdAt: -1 })
        .lean();
};

export const createReview = async ({
    body,
    studentId
}) => {
    const {
        exchangeId,
        rating,
        comment
    } = reviewFields(body);

    const exchange = await PurchaseRequest.findOne({
        _id: exchangeId,
        buyer: studentId,
        status: "completed"
    });

    if (!exchange) {
        throw new HttpError(
            403,
            "Only the buyer of a completed exchange can submit a review."
        );
    }

    if (
        String(exchange.buyer) ===
        String(exchange.seller)
    ) {
        throw new HttpError(
            403,
            "You cannot review your own listing."
        );
    }

    const [product, ...additionalProducts] =
        requestProductIds(exchange);

    let review;

    try {
        review = await Review.create({
            exchange: exchange._id,
            product,

            additionalProducts:
                additionalProducts.length
                    ? additionalProducts
                    : undefined,

            reviewer: studentId,
            seller: exchange.seller,
            rating,
            comment
        });

    } catch (error) {
        if (error.code === 11000) {
            throw new HttpError(
                409,
                "You have already reviewed this exchange."
            );
        }

        if (
            ["ValidationError", "CastError"]
                .includes(error.name)
        ) {
            throw new HttpError(
                400,
                "Check the review details and try again."
            );
        }

        throw error;
    }

    await review.populate(
        "reviewer",
        "firstName lastName username"
    );

    return review;
};