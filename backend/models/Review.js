import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const reviewSchema = new mongoose.Schema({
    exchange: { type: ObjectId, ref: "PurchaseRequest", required: true, unique: true },
    product: { type: ObjectId, ref: "Product", required: true, index: true },
    additionalProducts: { type: [{ type: ObjectId, ref: "Product" }], default: undefined, index: true },
    reviewer: { type: ObjectId, ref: "Student", required: true },
    seller: { type: ObjectId, ref: "Student", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, trim: true, maxlength: 500, default: "" }
}, { timestamps: true });

// One buyer can submit only one review for each completed exchange.
reviewSchema.index({ product: 1, createdAt: -1 });
reviewSchema.index({ seller: 1, createdAt: -1 });

const Review = mongoose.model("Review", reviewSchema);

export async function sellerRatingSummaries(sellerIds) {
    const ids = [...new Set(sellerIds.map(String))].map(id => new mongoose.Types.ObjectId(id));
    if (!ids.length) return new Map();
    const rows = await Review.aggregate([
        { $match: { seller: { $in: ids } } },
        { $group: { _id: "$seller", reviewCount: { $sum: 1 }, averageRating: { $avg: "$rating" } } }
    ]);
    return new Map(rows.map(({ _id, reviewCount, averageRating }) => [String(_id), { reviewCount, averageRating }]));
}

export default Review;
