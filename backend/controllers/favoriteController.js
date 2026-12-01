import Favorite from '../models/Favorite.js';
import Product from '../models/Product.js';
import {fail,id,publicStudent} from '../services/market.js';
export async function list(req, res) {
  const rows = await Favorite.find({ student: req.student._id }).populate({
    path: 'product',
    select: '-ratings',
    populate: { path: 'seller', select: publicStudent }
  });
  res.json({ products: rows.map(r => r.product).filter(Boolean) });
}
export async function add(req,res){const product=id(req.params.id);
if (!await Product.exists({ _id: product, status: { $in: ['in stock', 'out of stock'] } })) fail(404, 'Product not found.');    await Favorite.updateOne(
        {student:req.student._id,product},
        {$setOnInsert:{student:req.student._id,product}},
        {upsert:true});
    res.json({message:'Saved to favorites.'});
}
export async function remove(req,res){
    await Favorite.deleteOne({
        student:req.student._id,product:id(req.params.id)});
        res.json({message:'Removed from favorites.'});
    }
