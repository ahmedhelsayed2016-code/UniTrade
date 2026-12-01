import mongoose from 'mongoose';
const schema = new mongoose.Schema({ 
  name: { 
    type: String, 
    required: true 
  }, 
  slug: { 
    type: String, 
    required: true, 
    unique: true 
  } 
},{ timestamps: true });

const Category = mongoose.model('Category', schema);
export const defaultCategories = [['Books','books'],
                                  ['Summaries','summaries'], 
                                  ['Electronics','electronics'], 
                                  ['Calculators','calculators'], 
                                  ['University supplies','supplies']];
export async function seedCategories() {
  await Category.init();
  for (const [name, slug] of defaultCategories) await Category.updateOne({ slug }, { $setOnInsert: { name, slug } }, { upsert: true });
}
export default Category;
