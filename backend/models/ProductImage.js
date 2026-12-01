import mongoose from 'mongoose';

export default mongoose.model('ProductImage', new mongoose.Schema({ 
    product: {
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Product',
        required: true, 
        index: true 
    }, 
    data: { 
        type: Buffer, 
        required: true, 
        select: false 
    } 
}, { timestamps: true }));
