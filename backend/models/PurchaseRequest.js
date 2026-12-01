import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema.Types;

const messageSchema = new mongoose.Schema({
    sender: { type: ObjectId, ref: "Student", required: true },
    text: { type: String, required: true, trim: true, maxlength: 500 }
}, { timestamps: true });

const purchaseRequestSchema = new mongoose.Schema({
    product: { type: ObjectId, ref: "Product", required: true },
    buyer: { type: ObjectId, ref: "Student", required: true },
    seller: { type: ObjectId, ref: "Student", required: true },
    title: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    status: {
        type: String, enum: ["pending", "accepted", "rejected", "completed", "cancelled"],
        default: "pending", required: true
    },
    messages: { type: [messageSchema], default: [] },
    completedAt: Date
}, { timestamps: true });
purchaseRequestSchema.index({ product: 1, status: 1 });
purchaseRequestSchema.index({ buyer: 1, createdAt: -1 });
purchaseRequestSchema.index({ seller: 1, createdAt: -1 });
export default mongoose.model("PurchaseRequest", purchaseRequestSchema);
