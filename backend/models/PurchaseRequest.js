import mongoose from 'mongoose';
const { Schema } = mongoose;

const item = new Schema({ 
  product: {
    type: Schema.Types.ObjectId,
    ref: 'Product', 
    required: true 
  }, 
  title: { 
    type: String, 
    required: true 
  }, 
  price: { 
    type: Number, 
    required: true 
  }, 
  quantity: { 
    type: Number, 
    required: true 
  }, 
  image: String 
}, { _id: false });


const schema = new Schema({
  buyerId: { 
    type: Schema.Types.ObjectId, 
    ref: 'Student', 
    required: true 
  }, 
  sellerId: { 
    type: Schema.Types.ObjectId, 
    ref: 'Student', 
    required: true 
  },
  items: { 
    type: [item], 
    validate: a => a.length > 0 
  }, 
  total: { 
    type: Number, 
    required: true 
  },
  status: { 
    type: String, 
    enum: ['pending','accepted','rejected','completed','cancelled'], 
    default: 'pending' 
  },
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ buyerId: 1, createdAt: -1 });
schema.index({ sellerId: 1, createdAt: -1 });
export default mongoose.model('PurchaseRequest', schema);
