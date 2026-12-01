import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const commentSchema = new mongoose.Schema({
    item: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Item",
        required: true
    },
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    text: {
        type: String,
        required: true,
        trim: true
    }
}, { timestamps: true });

export default mongoose.model("Comment", commentSchema);