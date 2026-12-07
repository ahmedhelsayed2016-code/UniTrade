import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },

    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },

    category: {
        type: String,
        required: true,
        enum: [
            "textbooks",
            "electronics",
            "university-supplies",
            "accessories",
            "others"
        ]
    },

    condition: {
        type: String,
        required: true,
        enum: [
            "new",
            "like-new",
            "used"
        ]
    },

    imageUrl: {
        type: String,
        trim: true,
        required: true
    },

    imagePublicId: {
        type: String,
        required: true,
        trim: true,
        select: false
    },

    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },

    status: {
        type: String,
        enum: [
            "pending",
            "available",
            "reserved",
            "sold",
            "rejected",
            "removed"
        ],
        default: "pending",
        required: true
    }

}, {
    timestamps: true,

    toJSON: {
        transform(_document, listing) {
            delete listing.imagePublicId;
            return listing;
        }
    }
});

export default mongoose.model("Product", productSchema);