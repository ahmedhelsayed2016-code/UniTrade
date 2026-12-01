import mongoose from 'mongoose';
const { Schema } = mongoose;

const item = new Schema({ 
    product: { 
        type: Schema.Types.ObjectId, 
        ref: 'Product', 
        required: true 
    }, 
    quantity: { 
        type: Number, 
        min: 1, 
        required: true, 
        validate: Number.isInteger 
    } 
}, { _id: false });

export default mongoose.model('Cart', new Schema({
     userId: { type: Schema.Types.ObjectId, 
        ref: 'Student', 
        required: true, 
        unique: true }, 
        items: [item] },
         { timestamps: true, optimisticConcurrency: true }));
