import express from "express";
import mongoose from "mongoose";
import Favorite from "../models/Favorite.js";
import Item from "../models/Item.js";
import { requireStudent } from "./requireStudent.js";
import { authRateLimit } from "./authRateLimit.js";

const router = express.Router();

function formatItem(item) {
    const seller = item.seller && typeof item.seller === "object" && item.seller._id
        ? {
            id: item.seller._id,
            firstName: item.seller.firstName,
            lastName: item.seller.lastName,
            username: item.seller.username,
            university: item.seller.university,
            otherUniversity: item.seller.otherUniversity,
            major: item.seller.major,
            email: item.seller.email
        }
        : item.seller;

    return {
        id: item._id,
        title: item.title,
        description: item.description,
        price: item.price,
        category: item.category,
        condition: item.condition,
        status: item.status,
        imageUrl: item.imageType ? `/api/items/${item._id}/image?v=${item.updatedAt?.getTime() ?? 0}` : null,
        seller,
        createdAt: item.createdAt
    };
}
router.get("/", requireStudent, async (req, res) => {
    const favorites = await Favorite.find({ student: req.student._id })
        .populate({
            path: "item",
            populate: {
                path: "seller",
                select: "firstName lastName username university otherUniversity major email"
            }
        })
        .sort({ createdAt: -1 });

    const validFavorites = favorites.filter(fav => fav.item !== null);
    const items = validFavorites.map(fav => ({
        ...formatItem(fav.item),
        favoritedAt: fav.createdAt
    }));

    return res.json({
        items,
        favoriteIds: items.map(item => item.id)
    });
});
router.post("/:itemId/toggle", requireStudent, authRateLimit(60), async (req, res) => {
    const { itemId } = req.params;
    if (!mongoose.isValidObjectId(itemId)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const itemExists = await Item.exists({ _id: itemId });
    if (!itemExists) {
        return res.status(404).json({ message: "Item not found." });
    }

    const existing = await Favorite.findOne({ student: req.student._id, item: itemId });
    if (existing) {
        await existing.deleteOne();
        return res.json({ favorited: false, message: "Removed from favorites." });
    }

    await Favorite.create({ student: req.student._id, item: itemId });
    return res.status(201).json({ favorited: true, message: "Added to favorites." });
});

export default router;