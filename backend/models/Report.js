import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema.Types;

const reportSchema = new mongoose.Schema({
    product: { type: ObjectId, ref: "Product", required: true },
    reporter: { type: ObjectId, ref: "Student", required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
    resolution: { type: String, enum: ["dismissed", "removed", "rejected"] }
}, { timestamps: true });

reportSchema.index({ product: 1, reporter: 1 }, {
    unique: true, partialFilterExpression: { status: "open" }
});
export default mongoose.model("Report", reportSchema);
