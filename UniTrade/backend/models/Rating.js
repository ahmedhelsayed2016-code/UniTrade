import mongoose from "mongoose";

const ratingSchema = new mongoose.Schema({
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    stars: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    review: {
        type: String,
        trim: true
    }
}, { timestamps: true });

// ratingSchema.index({ seller: 1, reviewer: 1 }, { unique: true });

export default mongoose.model("Rating", ratingSchema);