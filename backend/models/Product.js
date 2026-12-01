import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    category: {
        type: String,
        required: true,
        enum: ["textbooks", "electronics", "university-supplies", "accessories", "others"]
    },
    condition: {
        type: String,
        required: true,
        enum: ["new", "like-new", "used"]
    },
    imageUrl: { type: String, trim: true },
    image: { type: Buffer, select: false },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "available", "sold", "removed"],
        default: "pending",
        required: true
    }
}, {
    timestamps: true,
    toJSON: {
        transform(_document, listing) {
            delete listing.image;
            return listing;
        }
    }
});
export default mongoose.model("Product", productSchema);