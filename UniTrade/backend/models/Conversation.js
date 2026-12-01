import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
    {
        item: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Item",
            required: true
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true,
            index: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true,
            index: true
        },
        lastMessageText: {
            type: String,
            default: ""
        },
        lastMessageAt: {
            type: Date,
            default: Date.now,
            index: true
        }
    },
    { timestamps: true }
);

conversationSchema.index({ item: 1, buyer: 1, seller: 1 }, { unique: true });

export default mongoose.model("Conversation", conversationSchema);