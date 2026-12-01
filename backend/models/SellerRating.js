import mongoose from 'mongoose';
const { Schema } = mongoose;

const schema = new Schema({ 
    seller:{
        type: Schema.Types.ObjectId,
        ref: 'Student', 
        required: true 
    }, 
    student: {
        type: Schema.Types.ObjectId,
         ref: 'Student', 
         required: true 
    }, 
    rating: {
        type: Number,
        min: 1, max: 5, 
        required: true, 
        validate: Number.isInteger 
    },
    comment: {
        type: String, 
        trim: true, 
        maxlength: 500, 
        default: '' 
    } 
}, { timestamps: true });


schema.index({ seller: 1, student: 1 }, { unique: true });

export default mongoose.model('SellerRating', schema);
