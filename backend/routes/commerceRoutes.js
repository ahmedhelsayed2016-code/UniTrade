import express from "express";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Product from "../models/Product.js";
import { requireStudent } from "./middleware/requireStudent.js";

const router = express.Router();
const productFields = "title description price category condition imageUrl seller status";

function validId(value) {
    return mongoose.isObjectIdOrHexString(value);
}

function sameId(a, b) {
    return String(a) === String(b);
}

router.use(requireStudent);
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

// Return available cart products with seller information.
router.get("/cart", async (req, res, next) => {
    try {
        const student = await Student.findById(req.student._id).populate({
            path: "cart",
            match: { status: "available" },
            select: productFields,
            populate: { path: "seller", select: "firstName lastName username" }
        });

        const items = (student?.cart ?? []).filter(product =>
            product && !sameId(product.seller?._id ?? product.seller, req.student._id)
        );

        res.json({ items });
    } catch (error) {
        next(error);
    }
});

// Add an available product to the current student's cart.
router.post("/cart/:productId", async (req, res, next) => {
    try {
        if (!validId(req.params.productId)) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        const product = await Product.findOne({
            _id: req.params.productId,
            status: "available"
        }).select("_id seller");

        if (!product) {
            return res.status(404).json({ message: "Available product not found." });
        }
        if (sameId(product.seller, req.student._id)) {
            return res.status(403).json({ message: "You cannot add your own listing to the cart." });
        }

        await Student.updateOne(
            { _id: req.student._id },
            { $addToSet: { cart: product._id } }
        );

        res.json({ message: "Product added to cart." });
    } catch (error) {
        next(error);
    }
});

// Remove one product from the current student's cart.
router.delete("/cart/:productId", async (req, res, next) => {
    try {
        if (!validId(req.params.productId)) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        await Student.updateOne(
            { _id: req.student._id },
            { $pull: { cart: req.params.productId } }
        );

        res.json({ message: "Product removed from cart." });
    } catch (error) {
        next(error);
    }
});

// Return saved products that have not been removed by a seller or moderator.
router.get("/favorites", async (req, res, next) => {
    try {
        const student = await Student.findById(req.student._id).populate({
            path: "favorites",
            match: { status: { $ne: "removed" } },
            select: productFields,
            populate: { path: "seller", select: "firstName lastName username" }
        });

        res.json({ items: (student?.favorites ?? []).filter(Boolean) });
    } catch (error) {
        next(error);
    }
});

// Save an available listing to favorites. $addToSet prevents duplicates.
router.post("/favorites/:productId", async (req, res, next) => {
    try {
        if (!validId(req.params.productId)) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        const product = await Product.findOne({
            _id: req.params.productId,
            status: "available"
        }).select("_id seller");

        if (!product) {
            return res.status(404).json({ message: "Available product not found." });
        }
        if (sameId(product.seller, req.student._id)) {
            return res.status(403).json({ message: "You cannot save your own listing." });
        }

        await Student.updateOne(
            { _id: req.student._id },
            { $addToSet: { favorites: product._id } }
        );

        res.json({ message: "Product added to favorites." });
    } catch (error) {
        next(error);
    }
});

// Remove one product from favorites.
router.delete("/favorites/:productId", async (req, res, next) => {
    try {
        if (!validId(req.params.productId)) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        await Student.updateOne(
            { _id: req.student._id },
            { $pull: { favorites: req.params.productId } }
        );

        res.json({ message: "Product removed from favorites." });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.name === "CastError" || error.name === "ValidationError") {
        return res.status(400).json({ message: "Invalid request." });
    }
    console.error("Cart/favorites request failed:", error.name);
    res.status(500).json({ message: "Could not complete this request." });
});

export default router;
