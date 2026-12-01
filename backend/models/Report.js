import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = new Schema({ 
    product: { type: Schema.Types.ObjectId,
        ref: 'Product', 
        }, 
    student: { 
        type: Schema.Types.ObjectId, 
        ref: 'Student', 
        required: true 
    },
     reason: { 
        type: String, 
        required: true, 
        trim: true, 
        maxlength: 500 
    }, 
    status: { 
        type: String, 
        enum: ['pending','dismissed','removed'], 
        default: 'pending' 
    } 
}, { timestamps: true });
schema.index({ product: 1, student: 1 }, { unique: true });
export default mongoose.model('Report', schema);
