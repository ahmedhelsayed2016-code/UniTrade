import express from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import Report from "../models/Report.js";
import { requireStudent, requireModerator } from "./middleware/requireStudent.js";

const router = express.Router();
const activeStatuses = ["pending", "accepted"];

class RequestError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}
function validId(value) {
    if (!mongoose.isObjectIdOrHexString(value)) throw new RequestError(400, "Invalid ID.");
    return value;
}
function textInput(value, label) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > 500) {
        throw new RequestError(400, `Enter a ${label} of 1 to 500 characters.`);
    }
    return value.trim();
}
function sameId(a, b) { return String(a) === String(b); }

router.use(requireStudent);
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

// A contact message opens a purchase request. Seller and buyer can reply privately.
router.post("/requests", async (req, res) => {
    const productId = validId(req.body?.productId);
    const text = textInput(req.body?.message, "message");
    const buyer = req.student._id;
    const request = await mongoose.connection.transaction(async session => {
        // Write the product inside the transaction so reservation/edit/remove operations serialize with creation.
        const product = await Product.findOneAndUpdate({ _id: productId, status: "available" },
            { $inc: { __v: 1 } }, { session, returnDocument: "after", timestamps: false });
        if (!product) throw new RequestError(409, "This listing is no longer available.");
        if (sameId(product.seller, buyer)) throw new RequestError(403, "You cannot buy your own listing.");
        if (await PurchaseRequest.exists({ product: productId, buyer, status: { $in: activeStatuses } }).session(session)) {
            throw new RequestError(409, "You already have an active request for this listing.");
        }
        const [created] = await PurchaseRequest.create([{
            product: product._id, buyer, seller: product.seller, title: product.title, price: product.price,
            messages: [{ sender: buyer, text }]
        }], { session });
        return created;
    });
    res.status(201).json(request);
});

router.get("/requests", async (req, res) => {
    const id = req.student._id;
    const requests = await PurchaseRequest.find({ $or: [{ buyer: id }, { seller: id }] })
        .populate("buyer seller", "firstName lastName username")
        .populate("product", "title price status")
        .sort({ updatedAt: -1 });
    res.json(requests);
});

router.post("/requests/:id/messages", async (req, res) => {
    const id = validId(req.params.id);
    const text = textInput(req.body?.message, "message");
    const student = req.student._id;
    const updated = await PurchaseRequest.findOneAndUpdate({
        _id: id, $or: [{ buyer: student }, { seller: student }],
        status: { $in: activeStatuses }, "messages.49": { $exists: false }
    }, { $push: { messages: { sender: student, text } } }, { returnDocument: "after", runValidators: true });
    if (!updated) throw new RequestError(409, "Conversation unavailable, closed or at the 50-message limit.");
    res.json(updated);
});

// Accepted requests reserve the listing. Buyer confirms the completed exchange.
router.patch("/requests/:id", async (req, res) => {
    const id = validId(req.params.id);
    const action = req.body?.action;
    if (!["accept", "reject", "cancel", "complete"].includes(action)) throw new RequestError(400, "Invalid action.");
    const student = req.student._id;
    const request = await mongoose.connection.transaction(async session => {
        const exchange = await PurchaseRequest.findOne({ _id: id, $or: [{ buyer: student }, { seller: student }] }).session(session);
        if (!exchange) throw new RequestError(404, "Request not found.");
        const isSeller = sameId(exchange.seller, student);
        const isBuyer = sameId(exchange.buyer, student);
        if (action === "accept") {
            if (!isSeller || exchange.status !== "pending") throw new RequestError(403, "Only the seller can accept a pending request.");
            const product = await Product.findOneAndUpdate({ _id: exchange.product, seller: student, status: "available" },
                { $set: { status: "reserved" } }, { session, returnDocument: "after" });
            if (!product) throw new RequestError(409, "This listing is no longer available.");
            exchange.status = "accepted";
            await PurchaseRequest.updateMany({ product: exchange.product, _id: { $ne: exchange._id }, status: "pending" },
                { $set: { status: "rejected" } }, { session });
        } else if (action === "reject") {
            if (!isSeller || exchange.status !== "pending") throw new RequestError(403, "Only the seller can reject a pending request.");
            exchange.status = "rejected";
        } else if (action === "cancel") {
            if (exchange.status === "pending" && isBuyer) {
                exchange.status = "cancelled";
            } else if (exchange.status === "accepted") {
                const result = await Product.updateOne({ _id: exchange.product, seller: exchange.seller, status: "reserved" },
                    { $set: { status: "available" } }, { session });
                if (!result.matchedCount) throw new RequestError(409, "The reservation no longer exists.");
                exchange.status = "cancelled";
            } else throw new RequestError(403, "This request cannot be cancelled.");
        } else {
            if (!isBuyer || exchange.status !== "accepted") throw new RequestError(403, "Only the buyer can confirm an accepted exchange.");
            const result = await Product.updateOne({ _id: exchange.product, seller: exchange.seller, status: "reserved" },
                { $set: { status: "sold" } }, { session });
            if (!result.matchedCount) throw new RequestError(409, "The reservation no longer exists.");
            exchange.status = "completed";
            exchange.completedAt = new Date();
        }
        await exchange.save({ session });
        return exchange;
    });
    res.json(request);
});

router.post("/reports", async (req, res) => {
    const productId = validId(req.body?.productId);
    const reason = textInput(req.body?.reason, "report reason");
    const reporter = req.student._id;
    const report = await mongoose.connection.transaction(async session => {
        const product = await Product.findOneAndUpdate({ _id: productId, status: "available" },
            { $inc: { __v: 1 } }, { session, returnDocument: "after", timestamps: false });
        if (!product) throw new RequestError(404, "Available listing not found.");
        if (sameId(product.seller, reporter)) throw new RequestError(403, "You cannot report your own listing.");
        if (await Report.exists({ product: productId, reporter, status: "open" }).session(session)) {
            throw new RequestError(409, "You already reported this listing.");
        }
        const [created] = await Report.create([{ product: productId, reporter, reason }], { session });
        return created;
    });
    res.status(201).json(report);
});

// Moderator-only APIs. Role is read from the database, not from the browser.
router.get("/moderation", requireModerator, async (req, res) => {

    const [pending, available, reports] = await Promise.all([

        Product.find({ status: "pending" })
            .populate("seller", "firstName lastName")
            .sort({ createdAt: 1 }),

        Product.find({ status: "available" })
            .populate("seller", "firstName lastName")
            .sort({ createdAt: -1 }),

        Report.find({ status: "open" })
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

    res.json({
        pending,
        available,
        reports
    });

});

router.patch("/moderation/products/:id", requireModerator, async (req, res) => {
    const id = validId(req.params.id);
    const action = req.body?.action;
    if (!["approve", "reject", "remove"].includes(action)) throw new RequestError(400, "Invalid moderation action.");
    const status = { approve: "available", reject: "rejected", remove: "removed" }[action];
    const allowed = action === "remove" ? ["pending", "available", "reserved", "rejected"] : ["pending"];
    const filter = { _id: id, status: { $in: allowed } };
    if (action !== "remove") {
        const reviewedAt = req.body?.updatedAt;
        const timestamp = new Date(typeof reviewedAt === "string" ? reviewedAt : "invalid");
        if (Number.isNaN(timestamp.getTime())) throw new RequestError(400, "Refresh the listing before reviewing it.");
        filter.updatedAt = timestamp;
    }
    const product = await mongoose.connection.transaction(async session => {
        const listing = await Product.findOneAndUpdate(filter,
            { $set: { status } }, { session, returnDocument: "after", runValidators: true });
        if (!listing) throw new RequestError(409, "This listing changed or is no longer eligible. Refresh and review again.");
        if (action !== "approve") {
            await PurchaseRequest.updateMany({ product: id, status: { $in: activeStatuses } },
                { $set: { status: "cancelled" } }, { session });
            await Report.updateMany({ product: id, status: "open" },
                { $set: { status: "resolved", resolution: status } }, { session });
        }
        return listing;
    });
    res.json(product);
});

router.patch("/moderation/reports/:id", requireModerator, async (req, res) => {
    const id = validId(req.params.id);
    const report = await Report.findOneAndUpdate({ _id: id, status: "open" },
        { $set: { status: "resolved", resolution: "dismissed" } }, { returnDocument: "after" });
    if (!report) throw new RequestError(404, "Open report not found.");
    res.json(report);
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof RequestError) return res.status(error.status).json({ message: error.message });
    if (error.code === 11000) return res.status(409).json({ message: "This action has already been submitted." });
    if (error.name === "ValidationError" || error.name === "CastError") return res.status(400).json({ message: "Invalid request." });
    console.error("Community request failed:", error.name);
    res.status(500).json({ message: "Could not complete this action." });
});
export default router;
