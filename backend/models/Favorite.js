import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = new Schema({
    student: { type: Schema.Types.ObjectId,
         ref: 'Student', 
         required: true 
        },
    product: {
        type: Schema.Types.ObjectId, 
        ref: 'Product', 
        required: true 
    } 
}, { timestamps: true });

schema.index({ student: 1, product: 1 }, { unique: true });

export default mongoose.model('Favorite', schema);
