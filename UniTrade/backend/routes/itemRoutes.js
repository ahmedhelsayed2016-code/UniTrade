import express from "express";
import mongoose from "mongoose";
import Item from "../models/Item.js";
import Comment from "../models/Comment.js";
import Rating from "../models/Rating.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Favorite from "../models/Favorite.js";
import CartItem from "../models/CartItem.js";
import { requireStudent } from "./requireStudent.js";
import { authRateLimit } from "./authRateLimit.js";
import { validateItemData, validateItemUpdateData, validCategories, validConditions } from "./itemValidation.js";

const router = express.Router();

function formatItem(item, sellerStats = null) {
    const seller = item.seller && typeof item.seller === "object" && item.seller._id
        ? {
            id: item.seller._id,
            firstName: item.seller.firstName,
            lastName: item.seller.lastName,
            username: item.seller.username,
            university: item.seller.university,
            otherUniversity: item.seller.otherUniversity,
            major: item.seller.major,
            email: item.seller.email,
            ...(sellerStats ? {
                averageRating: sellerStats.averageRating,
                ratingsCount: sellerStats.ratingsCount
            } : {})
        }
        : item.seller;

    return {
        id: item._id,
        title: item.title,
        description: item.description,
        price: item.price,
        category: item.category,
        condition: item.condition || "used",
        status: item.status,
        imageUrl: item.imageType ? `/api/items/${item._id}/image?v=${item.updatedAt?.getTime() ?? 0}` : null,
        seller,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
    };
}

router.post("/", requireStudent, authRateLimit(30), express.json({ limit: "1.5mb" }), async (req, res) => {
    let data;
    try {
        data = await validateItemData(req.body ?? {});
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }

    const created = await Item.create({
        ...data,
        seller: req.student._id
    });

    await created.populate("seller", "firstName lastName username university otherUniversity major email");
    return res.status(201).json({
        message: "Item listed successfully.",
        item: formatItem(created)
    });
});

router.get("/", async (req, res) => {
    const filter = {};

    const category = typeof req.query.category === "string" ? req.query.category.trim().toLowerCase() : "";
    if (category && category !== "all") {
        if (!validCategories.includes(category)) {
            return res.status(400).json({ message: "Invalid category filter." });
        }
        filter.category = category;
    }

    const condition = typeof req.query.condition === "string" ? req.query.condition.trim().toLowerCase() : "";
    if (condition && condition !== "all") {
        if (!validConditions.includes(condition)) {
            return res.status(400).json({ message: "Invalid condition filter." });
        }
        filter.condition = condition;
    }

    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== "" ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== "" ? Number(req.query.maxPrice) : null;
    if ((minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) || (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0)) {
        filter.price = {};
        if (minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) filter.price.$gte = minPrice;
        if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0) filter.price.$lte = maxPrice;
    }

    const status = typeof req.query.status === "string" ? req.query.status.trim().toLowerCase() : "available";
    if (status && status !== "all") {
        filter.status = status;
    }

    if (typeof req.query.seller === "string" && mongoose.isValidObjectId(req.query.seller)) {
        filter.seller = req.query.seller;
    }

    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        filter.$or = [{ title: regex }, { description: regex }];
    }

    const sortParam = typeof req.query.sort === "string" ? req.query.sort.trim().toLowerCase() : "newest";
    let sortOption = { createdAt: -1 };
    if (sortParam === "price_asc") sortOption = { price: 1, createdAt: -1 };
    else if (sortParam === "price_desc") sortOption = { price: -1, createdAt: -1 };

    const items = await Item.find(filter)
        .populate("seller", "firstName lastName username university otherUniversity major email")
        .sort(sortOption)
        .limit(100);

    return res.json({ items: items.map(item => formatItem(item)) });
});

router.get("/:id/image", async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(req.params.id).select("imageType +image");
    if (!item?.image || !["image/jpeg", "image/png", "image/webp"].includes(item.imageType)) {
        return res.status(404).json({ message: "No image found for this item." });
    }

    res.set("X-Content-Type-Options", "nosniff");
    return res.type(item.imageType).send(item.image);
});

router.get("/:id", async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(req.params.id)
        .populate("seller", "firstName lastName username university otherUniversity major email");

    if (!item) {
        return res.status(404).json({ message: "Item not found." });
    }

    const ratings = await Rating.find({ seller: item.seller._id }).select("stars");
    const ratingsCount = ratings.length;
    const averageRating = ratingsCount > 0
        ? Number((ratings.reduce((sum, r) => sum + r.stars, 0) / ratingsCount).toFixed(1))
        : 0;

    const comments = await Comment.find({ item: item._id })
        .populate("author", "firstName lastName username")
        .sort({ createdAt: -1 });

    return res.json({
        item: formatItem(item, { averageRating, ratingsCount }),
        comments: comments.map(c => ({
            id: c._id,
            text: c.text,
            author: c.author ? {
                id: c.author._id,
                firstName: c.author.firstName,
                lastName: c.author.lastName,
                username: c.author.username
            } : null,
            createdAt: c.createdAt
        }))
    });
});

// 5. تعديل منتج (لصاحب المنتج فقط)
router.patch("/:id", requireStudent, authRateLimit(40), express.json({ limit: "1.5mb" }), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
        return res.status(404).json({ message: "Item not found." });
    }

    if (!item.seller.equals(req.student._id)) {
        return res.status(403).json({ message: "You can only edit your own items." });
    }

    let updates;
    try {
        updates = await validateItemUpdateData(req.body ?? {});
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }

    Object.assign(item, updates);
    await item.save();
    await item.populate("seller", "firstName lastName username university otherUniversity major email");

    return res.json({
        message: "Item updated successfully.",
        item: formatItem(item)
    });
});

router.delete("/:id", requireStudent, authRateLimit(30), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
        return res.status(404).json({ message: "Item not found." });
    }

    if (!item.seller.equals(req.student._id)) {
        return res.status(403).json({ message: "You can only delete your own items." });
    }

    const conversations = await Conversation.find({ item: item._id }).select("_id");
    const conversationIds = conversations.map(c => c._id);

    await Promise.all([
        Comment.deleteMany({ item: item._id }),
        Favorite.deleteMany({ item: item._id }),
        CartItem.deleteMany({ item: item._id }),
        Message.deleteMany({ conversation: { $in: conversationIds } }),
        Conversation.deleteMany({ item: item._id })
    ]);
    await item.deleteOne();

    return res.json({ message: "Item deleted successfully." });
});

router.post("/:id/comments", requireStudent, authRateLimit(40), express.json({ limit: "16kb" }), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text || text.length > 500) {
        return res.status(400).json({ message: "Enter a comment between 1 and 500 characters." });
    }

    const itemExists = await Item.exists({ _id: req.params.id });
    if (!itemExists) {
        return res.status(404).json({ message: "Item not found." });
    }

    const comment = await Comment.create({
        item: req.params.id,
        author: req.student._id,
        text
    });

    await comment.populate("author", "firstName lastName username");

    return res.status(201).json({
        message: "Comment added.",
        comment: {
            id: comment._id,
            text: comment.text,
            author: {
                id: comment.author._id,
                firstName: comment.author.firstName,
                lastName: comment.author.lastName,
                username: comment.author.username
            },
            createdAt: comment.createdAt
        }
    });
});

// 8. تقييم البائع (من 1 لـ 5 نجوم)
router.post("/sellers/:sellerId/ratings", requireStudent, authRateLimit(30), express.json({ limit: "16kb" }), async (req, res) => {
    const { sellerId } = req.params;
    if (!mongoose.isValidObjectId(sellerId)) {
        return res.status(400).json({ message: "Invalid seller ID." });
    }

    if (sellerId === req.student._id.toString()) {
        return res.status(400).json({ message: "You cannot rate yourself." });
    }

    const stars = Number(req.body?.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
        return res.status(400).json({ message: "Rating must be a whole number between 1 and 5." });
    }

    const review = typeof req.body?.review === "string" ? req.body.review.trim() : "";
    if (review.length > 300) {
        return res.status(400).json({ message: "Review must be 300 characters or less." });
    }

    await Rating.findOneAndUpdate(
        { seller: sellerId, reviewer: req.student._id },
        { $set: { stars, review } },
        { upsert: true, returnDocument: "after", runValidators: true }
    );

    const allRatings = await Rating.find({ seller: sellerId }).select("stars");
    const ratingsCount = allRatings.length;
    const averageRating = Number((allRatings.reduce((sum, r) => sum + r.stars, 0) / ratingsCount).toFixed(1));

    return res.json({
        message: "Rating submitted.",
        averageRating,
        ratingsCount
    });
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.too.large") {
        return res.status(413).json({ message: "The image is too large. Choose an image under 1 MB." });
    }
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ message: "We couldn't read your request. Please try again." });
    }
    console.error("UniTrade item route error:", error);
    return res.status(500).json({ message: "Something went wrong. Please try again." });
});

export default router;