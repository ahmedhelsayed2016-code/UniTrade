import express from "express";
import mongoose from "mongoose";
import Review, { sellerRatingSummaries } from "../models/Review.js";
import PurchaseRequest, { requestProductIds } from "../models/PurchaseRequest.js";
import { requireStudent } from "./middleware/requireStudent.js";

const router = express.Router();

function validId(value) {
    return mongoose.isObjectIdOrHexString(value);
}

// Public product reviews: the product page can show its rating and comments.
router.get("/product/:productId", async (req, res, next) => {
    try {
        if (!validId(req.params.productId)) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        const reviews = await Review.find({ $or: [{ product: req.params.productId }, { additionalProducts: req.params.productId }] })
            .populate("reviewer", "firstName lastName username")
            .sort({ createdAt: -1 })
            .lean();

        const total = reviews.reduce((sum, review) => sum + review.rating, 0);
        const averageRating = reviews.length ? Math.round((total / reviews.length) * 10) / 10 : 0;

        res.set("Cache-Control", "no-store");
        return res.json({ reviews, reviewCount: reviews.length, averageRating });
    } catch (error) {
        next(error);
    }
});

router.get("/seller/:sellerId", async (req, res) => {
    const sellerId = req.params.sellerId;
    if (!validId(sellerId)) return res.status(400).json({ message: "Invalid seller ID." });
    const ratings = await sellerRatingSummaries([sellerId]);
    const summary = ratings.get(sellerId.toLowerCase()) ?? { reviewCount: 0, averageRating: null };
    if (req.query.details === "1") {
        summary.reviews = await Review.find({ seller: sellerId })
            .select("rating comment reviewer createdAt")
            .populate("reviewer", "firstName lastName")
            .sort({ createdAt: -1 }).limit(30).lean();
    }
    res.set("Cache-Control", "no-store");
    res.json(summary);
});

// All endpoints below require a valid student session.
router.use(requireStudent);

// Reviews submitted by the current buyer, used to avoid showing the form twice.
router.get("/mine", async (req, res, next) => {
    try {
        const reviews = await Review.find({ reviewer: req.student._id })
            .select("exchange rating comment createdAt")
            .sort({ createdAt: -1 })
            .lean();
        res.set("Cache-Control", "no-store");
        res.json(reviews);
    } catch (error) {
        next(error);
    }
});

// Only the buyer of a completed exchange can review it.
router.post("/", async (req, res, next) => {
    try {
        const { exchangeId, rating, comment = "" } = req.body ?? {};

        if (!validId(exchangeId)) {
            return res.status(400).json({ message: "A valid exchange ID is required." });
        }

        const numericRating = Number(rating);
        if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ message: "Rating must be a whole number from 1 to 5." });
        }

        if (typeof comment !== "string" || comment.trim().length > 500) {
            return res.status(400).json({ message: "Review comment must be 500 characters or fewer." });
        }

        const exchange = await PurchaseRequest.findOne({
            _id: exchangeId,
            buyer: req.student._id,
            status: "completed"
        });

        if (!exchange) {
            return res.status(403).json({ message: "Only the buyer of a completed exchange can submit a review." });
        }

        if (String(exchange.buyer) === String(exchange.seller)) {
            return res.status(403).json({ message: "You cannot review your own listing." });
        }

        const [product, ...additionalProducts] = requestProductIds(exchange);
        const review = await Review.create({
            exchange: exchange._id,
            product, additionalProducts: additionalProducts.length ? additionalProducts : undefined,
            reviewer: req.student._id,
            seller: exchange.seller,
            rating: numericRating,
            comment: comment.trim()
        });

        await review.populate("reviewer", "firstName lastName username");
        return res.status(201).json(review);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "You have already reviewed this exchange." });
        }
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ message: "Check the review details and try again." });
        }
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Review request failed:", error.name);
    res.status(500).json({ message: "Could not complete the review request." });
});

export default router;
