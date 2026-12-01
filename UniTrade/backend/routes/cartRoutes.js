import express from "express";
import mongoose from "mongoose";
import CartItem from "../models/CartItem.js";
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
    const records = await CartItem.find({ student: req.student._id })
        .populate({
            path: "item",
            populate: {
                path: "seller",
                select: "firstName lastName username university otherUniversity major email"
            }
        })
        .sort({ updatedAt: -1 });

    const validRecords = records.filter(entry => entry.item !== null);

    const inCart = validRecords
        .filter(entry => entry.status === "in-cart")
        .map(entry => ({
            ...formatItem(entry.item),
            addedAt: entry.createdAt
        }));

    const purchased = validRecords
        .filter(entry => entry.status === "purchased")
        .sort((a, b) => new Date(b.purchasedAt || b.updatedAt) - new Date(a.purchasedAt || a.updatedAt))
        .map(entry => ({
            ...formatItem(entry.item),
            purchasedAt: entry.purchasedAt || entry.updatedAt
        }));

    return res.json({
        inCart,
        purchased,
        inCartIds: inCart.map(item => item.id),
        purchasedIds: purchased.map(item => item.id)
    });
});

router.post("/:itemId", requireStudent, authRateLimit(60), async (req, res) => {
    const { itemId } = req.params;
    if (!mongoose.isValidObjectId(itemId)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(itemId);
    if (!item) {
        return res.status(404).json({ message: "Item not found." });
    }

    if (item.seller.equals(req.student._id)) {
        return res.status(400).json({ message: "You cannot add your own item to the cart." });
    }

    const existing = await CartItem.findOne({ student: req.student._id, item: item._id });
    if (existing) {
        if (existing.status === "purchased") {
            return res.status(400).json({ message: "You already purchased this item." });
        }
        return res.json({ message: "Item is already in your cart.", inCart: true });
    }

    if (item.status === "sold") {
        return res.status(400).json({ message: "This item has already been sold." });
    }

    await CartItem.create({
        student: req.student._id,
        item: item._id,
        status: "in-cart"
    });

    return res.status(201).json({ message: "Added to cart.", inCart: true });
});
router.delete("/:itemId", requireStudent, authRateLimit(60), async (req, res) => {
    const { itemId } = req.params;
    if (!mongoose.isValidObjectId(itemId)) {
        return res.status(400).json({ message: "Invalid item ID." });
    }

    await CartItem.findOneAndDelete({
        student: req.student._id,
        item: itemId,
        status: "in-cart"
    });

    return res.json({ message: "Removed from cart.", inCart: false });
});

router.post("/checkout", requireStudent, authRateLimit(20), async (req, res) => {
    const entries = await CartItem.find({
        student: req.student._id,
        status: "in-cart"
    }).populate("item");

    if (entries.length === 0) {
        return res.status(400).json({ message: "Your cart is empty." });
    }

    const availableEntries = entries.filter(entry => entry.item && entry.item.status === "available");
    if (availableEntries.length === 0) {
        return res.status(400).json({ message: "The items in your cart are no longer available." });
    }

    const now = new Date();
    for (const entry of availableEntries) {
        entry.status = "purchased";
        entry.purchasedAt = now;
        await entry.save();

        entry.item.status = "sold";
        await entry.item.save();
    }

    return res.json({
        message: "Purchase completed! Your items are now saved in Purchased Items.",
        purchasedCount: availableEntries.length
    });
});

export default router;