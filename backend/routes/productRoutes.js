import express from "express";
import Product from "../models/Product.js";

const router = express.Router();

router.get("/", async (req, res) => {
    const { search = "" } = req.query;

    if (typeof search !== "string") {
        return res.status(400).json({ message: "Provide a single search term." });
    }

    const keyword = search.trim().replace(/\s+/g, " ");
    const filter = { status: "available" };
    const category = req.query.category;

    if (category !== undefined) {
        const allowedCategories = Product.schema.path("category").enumValues;

        if (!allowedCategories.includes(category)) {
            return res.status(400).json({ message: "Invalid category." });
        }

        filter.category = category;
    }
    const condition = req.query.condition;

    if (condition !== undefined) {
        const allowedConditions = Product.schema.path("condition").enumValues;

        if (!allowedConditions.includes(condition)) {
            return res.status(400).json({ message: "Invalid condition." });
        }

        filter.condition = condition;
    }
    const rawMaxPrice = req.query.maxPrice;

    if (rawMaxPrice !== undefined) {
        const maxPrice = Number(rawMaxPrice);

        if (typeof rawMaxPrice !== "string" || rawMaxPrice.trim() === "" ||
            !Number.isFinite(maxPrice) || maxPrice < 0) {
            return res.status(400).json({
                message: "Maximum price must be a number greater than or equal to zero."
            });
        }

        filter.price = { $lte: maxPrice };
    }
    const rawMinPrice = req.query.minPrice;

    if (rawMinPrice !== undefined) {
        const minPrice = Number(rawMinPrice);

        if (typeof rawMinPrice !== "string" || rawMinPrice.trim() === "" ||
            !Number.isFinite(minPrice) || minPrice < 0) {
            return res.status(400).json({
                message: "Minimum price must be a number greater than or equal to zero."
            });
        }

        if (filter.price && minPrice > filter.price.$lte) {
            return res.status(400).json({
                message: "Minimum price cannot be higher than maximum price."
            });
        }

        filter.price = { ...filter.price, $gte: minPrice };
    }

    if (keyword) {
        const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const match = { $regex: escaped, $options: "i" };
        filter.$or = [{ title: match }, { description: match }];
    }
    const { sort = "newest" } = req.query;

    const sortOptions = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        "price-asc": { price: 1 },
        "price-desc": { price: -1 }
    };

    if (typeof sort !== "string" || !Object.hasOwn(sortOptions, sort)) {
        return res.status(400).json({ message: "Invalid sort option." });
    }

    const rawLimit = req.query.limit;
    const limit = rawLimit === undefined ? 0 : Number(rawLimit);
    if (rawLimit !== undefined && (typeof rawLimit !== "string" || !Number.isSafeInteger(limit) || limit < 1)) {
        return res.status(400).json({ message: "Limit must be a positive whole number." });
    }

    try {
        const products = await Product.find(filter)
            .sort(sortOptions[sort])
            .limit(limit)
            .populate("seller", "firstName lastName");
        res.json(products);
    } catch (error) {
        console.error("Failed to load products:", error.message);
        res.status(500).json({ message: "Could not load products." });
    }
});

export default router;
