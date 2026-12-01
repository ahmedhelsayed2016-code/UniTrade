import mongoose from 'mongoose';
const { Schema } = mongoose;

export const ratingSchema = new Schema({
  student: {
     type: Schema.Types.ObjectId, 
     ref: 'Student', 
     required: true 
    },
  rating: { 
    type: Number, 
    required: true, 
    min: 1, 
    max: 5, 
  },
  comment: { 
    type: String, 
    trim: true, 
    maxlength: 500, 
    default: '' 
  },
}, { timestamps: true });


const productSchema = new Schema({
  title: { 
    type: String, 
    required: true, 
    trim: true, 
    maxlength: 200 
  },
  description: { 
    type: String, 
    required: true, 
    trim: true, 
    maxlength: 1000 
  },
  price: { 
    type: Number, 
    required: true, 
    min: 0, 
    max: 10000000 
  },
  category: { 
    type: String, 
    required: true 
  },
  condition: { 
    type: String, 
    required: true, 
    enum: ['new', 'like-new', 'used'] 
  },
  images: [{ type: String }],
  seller: { 
    type: Schema.Types.ObjectId, 
    ref: 'Student', 
    required: true, 
    immutable: true 
  },
  amount: { 
    type: Number, 
    required: true, 
    min: 0, 
    validate: Number.isInteger 
  },
  isAvailable: { 
    type: Boolean, 
    default: true 
  },
  status: { 
    type: String, 
    enum: ['in stock', 'out of stock','removed'], 
    default: 'in stock'
   },
  ratings: [ratingSchema],
  averageRating: {
     type: Number,
      default: 0 
    },
  ratingsCount: { 
    type: Number,
     default: 0 
    },
}, { timestamps: true, optimisticConcurrency: true });

productSchema.index({ title: 'text', description: 'text' });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ seller: 1, createdAt: -1 });

productSchema.methods.updateRatingStats = function () {
  const valid = this.ratings.filter(r => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5);
  this.ratingsCount = valid.length;
  this.averageRating = valid.length ? Number((valid.reduce((sum, r) => sum + r.rating, 0) / valid.length).toFixed(1)) : 0;
};

export default mongoose.model('Product', productSchema);
