import mongoose from "mongoose";

const favoriteSchema = new mongoose.Schema(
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
        }
    },
    { timestamps: true }
);

favoriteSchema.index({ student: 1, item: 1 }, { unique: true });

export default mongoose.model("Favorite", favoriteSchema);