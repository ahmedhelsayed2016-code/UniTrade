import Product from '../models/Product.js';
import ProductImage from '../models/ProductImage.js';
import Category from '../models/Category.js';
import Report from '../models/Report.js';
import { fail, id, same, text, number, money, publicStudent, transaction } from '../services/market.js';
import { decodeImages } from '../middleware/uploadImages.js';

const active = { status: { $in: ['in stock', 'out of stock'] } };
const imageUrl = doc => `/api/products/images/${doc._id}`;

async function fields(body, partial = false) {
  const data = {};
  for (const [key, max] of [['title',200],['description',1000]])
     if (!partial || Object.hasOwn(body,key))
       data[key] = text(body[key],max,key);
  if (!partial || Object.hasOwn(body,'price'))
     data.price = money(number(body.price,0,10000000,'price'));
  if (!partial || Object.hasOwn(body,'amount'))
     data.amount = number(body.amount,0,100000,'quantity',true);
  if (!partial || Object.hasOwn(body,'category')) {
    const slug = text(body.category,80,'category');
    if (!await Category.exists({ slug })) 
      fail(400,'Unknown category.'); 
    data.category = slug;
  }
  if (!partial || Object.hasOwn(body,'condition')) {
    if (!['new','like-new','used'].includes(body.condition)) 
      fail(400,'Select a condition.'); data.condition = body.condition;
  }
  return data;
}
export async function list(req,res) {
  const q = { ...active, isAvailable: true, amount: { $gt: 0 } };
  const { search, category, minPrice, maxPrice, sort } = req.query;
  if (search !== undefined && text(search,120,'search',true)) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    q.$or = [{ title: { $regex: escaped, $options:'i' } }, { description: { $regex: escaped, $options:'i' } }];
  }
  if (category) q.category = text(category,80,'category');
  if (minPrice !== undefined || maxPrice !== undefined) {
    q.price = {};
    if (minPrice !== undefined)
       q.price.$gte = number(minPrice,0,10000000,'minimum price');
    if (maxPrice !== undefined) 
      q.price.$lte = number(maxPrice,0,10000000,'maximum price');
    if (q.price.$gte > q.price.$lte) fail(400,'Minimum price exceeds maximum.');
  }
  const sorts = {
     newest:{createdAt:-1}, 
     oldest:{createdAt:1},
      priceAsc:{price:1}, 
      priceDesc:{price:-1}, 
      rating:{averageRating:-1} 
    };
  const page = number(req.query.page ?? 1,1,10000,'page',true);
  const limit = 24;
  const [products,total] = await Promise
  .all([Product.find(q)
    .select('-ratings')
    .populate('seller',publicStudent)
    .sort({ ...(Object.hasOwn(sorts,sort) ? sorts[sort] : sorts.newest), _id:1 })
    .skip((page-1)*limit)
    .limit(limit),Product
    .countDocuments(q)]);
  res.json({ products,total,page,pages:Math.ceil(total/limit) });
}
export async function mine(req,res) { 
  res.json({ products: await Product
    .find({ seller:req.student._id, ...active })
    .select('-ratings').sort({createdAt:-1}) }); 
  }
export async function details(req,res) {
  const product = await Product.findOne({ _id:id(req.params.id), ...active })
  .populate('seller',publicStudent)
  .populate('ratings.student',publicStudent);
  if (!product) fail(404,'Product not found.'); 
  res.json({ product });
}
export async function image(req,res) {
  const photo = await ProductImage
  .findById(id(req.params.imageId))
  .select('+data');
  if (!photo) fail(404,'Image not found.');
  res.set('X-Content-Type-Options','nosniff')
  .set('Cache-Control','public, max-age=86400')
  .type('image/webp')
  .send(photo.data);
}
export async function create(req,res) {
  const data = await fields(req.body ?? {}); const photos = await decodeImages(req.body.images);
  if (!photos.length) fail(400,'Upload at least one product photo.');
  const product = await transaction(async session => {
    const p = new Product({ ...data, seller:req.student._id, isAvailable:data.amount>0 });
    const docs = await ProductImage.create(photos.map(data=>({ product:p._id,data })),{session,ordered:true});
    p.images = docs.map(imageUrl); await p.save({session}); return p;
  }); res.status(201).json({ product });
}
export async function update(req,res) {
  const productId=id(req.params.id); 
  const data=await fields(req.body ?? {},true); 
  const photos=await decodeImages(req.body?.images);
  const product=await transaction(async session=>{
    const p=await Product.findOne({_id:productId,...active})
    .session(session); if(!p) fail(404,'Product not found.'); 
    if(!same(p.seller,req.student._id))
       fail(403,'You can only edit your own listings.');
    const keep=req.body?.keepImages ?? p.images; 
    if(!Array.isArray(keep)||keep.some(v=>!p.images.includes(v))||new Set(keep).size!==keep.length||keep.length+photos.length>5||keep.length+photos.length<1)
       fail(400,'Keep or upload one to five images.');
    const docs=photos.length ? await ProductImage.create(photos.map(data=>({product:p._id,data})),{session,ordered:true}) : [];
    // Retain old image documents so purchase snapshots stay usable.
    p.set(data); p.images=[...keep,...docs.map(imageUrl)]; p.isAvailable=p.amount>0; await p.save({session}); return p;
  });
   res.json({product});
}
export async function remove(req,res) {
  const p=await Product.findOne({_id:id(req.params.id),...active}); 
  if(!p) fail(404,'Product not found.'); 
  if(!same(p.seller,req.student._id))
     fail(403,'You can only delete your own listings.');
  p.status='removed';p.isAvailable=false;
  await p.save();
  res.json({message:'Listing removed.'});
}
export async function report(req,res) {
  const p=await Product.findOne({_id:id(req.params.id),...active});
  if(!p)fail(404,'Product not found.');
  if(same(p.seller,req.student._id))
    fail(400,'You cannot report your own product.');
  const report=await Report.create({product:p._id,student:req.student._id,reason:text(req.body?.reason,500,'reason')});
  res.status(201).json({report});
}
