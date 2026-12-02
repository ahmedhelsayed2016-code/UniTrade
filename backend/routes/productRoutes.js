import express from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import PurchaseRequest, { includesProducts } from "../models/PurchaseRequest.js";
import { sellerRatingSummaries } from "../models/Review.js";
import Report from "../models/Report.js";
import { getSessionStudent, requireStudent } from "./middleware/requireStudent.js";
import { ProductInputError, productFields, readProductImage } from "./productInput.js";

const router = express.Router();
const readProductBody = express.json({ limit: "750kb" });
const editableStatuses = ["pending", "available", "rejected"];

function validateProductId(req, res, next) {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({ message: "Invalid listing ID." });
    }
    next();
}
function ownedListing(req) {
    return { _id: req.params.id, seller: req.student._id, status: { $ne: "removed" } };
}
function editableListing(req) {
    return { ...ownedListing(req), status: { $in: editableStatuses } };
}

// Phase 1: public search, filters and sorting.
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
        if (!allowedCategories.includes(category)) return res.status(400).json({ message: "Invalid category." });
        filter.category = category;
    }
    const condition = req.query.condition;
    if (condition !== undefined) {
        const allowedConditions = Product.schema.path("condition").enumValues;
        if (!allowedConditions.includes(condition)) return res.status(400).json({ message: "Invalid condition." });
        filter.condition = condition;
    }
    const rawMaxPrice = req.query.maxPrice;
    if (rawMaxPrice !== undefined) {
        const maxPrice = Number(rawMaxPrice);
        if (typeof rawMaxPrice !== "string" || rawMaxPrice.trim() === "" || !Number.isFinite(maxPrice) || maxPrice < 0) {
            return res.status(400).json({ message: "Maximum price must be a number greater than or equal to zero." });
        }
        filter.price = { $lte: maxPrice };
    }
    const rawMinPrice = req.query.minPrice;
    if (rawMinPrice !== undefined) {
        const minPrice = Number(rawMinPrice);
        if (typeof rawMinPrice !== "string" || rawMinPrice.trim() === "" || !Number.isFinite(minPrice) || minPrice < 0) {
            return res.status(400).json({ message: "Minimum price must be a number greater than or equal to zero." });
        }
        if (filter.price && minPrice > filter.price.$lte) return res.status(400).json({ message: "Minimum price cannot be higher than maximum price." });
        filter.price = { ...filter.price, $gte: minPrice };
    }
    if (keyword) {
        const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const match = { $regex: escaped, $options: "i" };
        filter.$or = [{ title: match }, { description: match }];
    }
    const { sort = "newest" } = req.query;
    const sortOptions = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, "price-asc": { price: 1 }, "price-desc": { price: -1 } };
    if (typeof sort !== "string" || !Object.hasOwn(sortOptions, sort)) return res.status(400).json({ message: "Invalid sort option." });
    const rawLimit = req.query.limit;
    const limit = rawLimit === undefined ? 0 : Number(rawLimit);
    if (rawLimit !== undefined && (typeof rawLimit !== "string" || !Number.isSafeInteger(limit) || limit < 1)) {
        return res.status(400).json({ message: "Limit must be a positive whole number." });
    }
    const products = await Product.find(filter).sort(sortOptions[sort]).limit(limit).populate("seller", "firstName lastName");
    const total = limit && products.length === limit ? await Product.countDocuments(filter) : products.length;
    const ratings = await sellerRatingSummaries(products.filter(product => product.seller).map(product => product.seller._id));
    res.set("X-Total-Count", String(total));
    res.json(products.map(product => ({ ...product.toJSON(), sellerRating: ratings.get(String(product.seller?._id)) ?? { reviewCount: 0, averageRating: null } })));
});

router.get("/mine", requireStudent, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const products = await Product.find({ seller: req.student._id, status: { $ne: "removed" } }).sort({ createdAt: -1 });
    res.json(products);
});
router.get("/mine/:id", requireStudent, validateProductId, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const product = await Product.findOne(ownedListing(req));
    if (!product) return res.status(404).json({ message: "Listing not found." });
    res.json(product);
});

// Owners can see their pending images; moderators can review non-public images.
router.get("/:id/image", validateProductId, async (req, res) => {
    res.set("Cache-Control", "no-store");
    let product = await Product.findOne({ _id: req.params.id, status: "available" }).select("+image");
    if (!product) {
        const student = await getSessionStudent(req);
        if (student) {
            const filter = student.role === "moderator"
                ? { _id: req.params.id }
                : { _id: req.params.id, seller: student._id, status: { $ne: "removed" } };
            product = await Product.findOne(filter).select("+image");
        }
    }
    if (!product?.image?.length) return res.status(404).json({ message: "Listing image not found." });
    return res.type("image/webp").send(product.image);
});
router.get("/:id", validateProductId, async (req, res) => {
    const product = await Product.findOne({ _id: req.params.id, status: "available" }).populate("seller", "firstName lastName");
    if (!product) return res.status(404).json({ message: "Listing not found." });
    res.json(product);
});
router.post("/", requireStudent, readProductBody, async (req, res) => {
    const fields = productFields(req.body);
    const image = await readProductImage(req.body?.imageData);
    const product = new Product({ ...fields, seller: req.student._id, image });
    product.imageUrl = `/api/products/${product.id}/image`;
    await product.save();
    res.status(201).json(product);
});

// Editing sends the listing back for approval and closes outdated requests.
router.patch("/:id", requireStudent, validateProductId, readProductBody, async (req, res) => {
    const updates = { ...productFields(req.body), status: "pending" };
    if (req.body?.imageData !== undefined) {
        updates.image = await readProductImage(req.body.imageData);
        updates.imageUrl = `/api/products/${req.params.id}/image`;
    }
    const product = await mongoose.connection.transaction(async session => {
        const listing = await Product.findOneAndUpdate(editableListing(req), { $set: updates }, {
            returnDocument: "after", runValidators: true, session
        });
        if (!listing) return null;
        if (!listing.imageUrl) throw new ProductInputError("Add a product photo before saving this listing.");
        await PurchaseRequest.updateMany({ ...includesProducts([listing._id]), status: { $in: ["pending", "inquiry"] } }, { $set: { status: "cancelled" } }, { session });
        return listing;
    });
    if (!product) return res.status(404).json({ message: "Editable listing not found. Reserved or sold listings cannot be edited." });
    res.json(product);
});

router.delete("/:id", requireStudent, validateProductId, async (req, res) => {
    const removed = await mongoose.connection.transaction(async session => {
        const result = await Product.updateOne(editableListing(req), { $set: { status: "removed" } }, { session });
        if (!result.matchedCount) return false;
        await PurchaseRequest.updateMany({ ...includesProducts([req.params.id]), status: { $in: ["pending", "inquiry"] } }, { $set: { status: "cancelled" } }, { session });
        await Report.updateMany({ product: req.params.id, status: "open" }, { $set: { status: "resolved", resolution: "removed" } }, { session });
        return true;
    });
    if (!removed) return res.status(404).json({ message: "Removable listing not found. Reserved or sold listings cannot be deleted." });
    res.sendStatus(204);
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.too.large") return res.status(413).json({ message: "The listing request is too large." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Send a valid JSON request." });
    if (error instanceof ProductInputError) return res.status(400).json({ message: error.message });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Check the listing fields and try again." });
    console.error("Product request failed:", error.name);
    res.status(500).json({ message: "Could not complete the listing request." });
});
export default router;
