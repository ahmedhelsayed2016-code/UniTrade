import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true,
            index: true
        },
        item: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Item",
            required: true
        },
        status: {
            type: String,
            enum: ["in-cart", "purchased"],
            default: "in-cart",
            index: true
        },
        purchasedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

cartItemSchema.index({ student: 1, item: 1 }, { unique: true });

export default mongoose.model("CartItem", cartItemSchema);