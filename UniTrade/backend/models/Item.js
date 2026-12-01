import mongoose from "mongoose";
import bcrypt from "bcryptjs";


const itemSchema = new mongoose.Schema({
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    category: {
        type: String,
        required: true,
        enum: ["electronics", "books", "summaries", "supplies"],
        lowercase: true,
        trim: true
    },
    condition: {
            type: String,
            required: true,
            enum: ["new", "like-new", "used"],
            default: "used",
            index: true
        },
    status: {
        type: String,
        enum: ["available", "sold"],
        default: "available"
    },
    imageType: {
        type: String
    },
    image: {
        type: Buffer,
        select: false 
    }
},{ timestamps: true });


// search 
itemSchema.index({ category: 1, status: 1 });
itemSchema.index({ title: "text", description: "text" });

export default mongoose.model("Item", itemSchema);