import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const objectId = mongoose.Schema.Types.ObjectId;

const studentSchema = new mongoose.Schema({
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    username: { type: String, required: true, trim: true, unique: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    password: { type: String, required: true, minlength: 8, select: false },
    birthDate: { type: Date, required: true },
    university: { type: String, required: true, trim: true, lowercase: true },
    otherUniversity: {
        type: String,
        trim: true,
        required() { return this.university?.toLowerCase() === "other"; }
    },
    major: { type: String, required: true, trim: true },
    gender: { type: String, required: true, trim: true },
    photo: { type: Buffer, select: false },
    photoType: { type: String },
    role: { type: String, enum: ["student", "moderator"], default: "student", required: true },

    // Phase 5: persistent cart and favorites. Old student documents receive empty arrays by default.
    cart: [{ type: objectId, ref: "Product" }],
    favorites: [{ type: objectId, ref: "Product" }]
}, { timestamps: true });

studentSchema.pre("save", async function () {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, 12);
    }
});

studentSchema.methods.matchPassword = function (password) {
    return bcrypt.compare(password, this.password);
};

export default mongoose.model("Student", studentSchema);
