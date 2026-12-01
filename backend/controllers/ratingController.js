import Product from '../models/Product.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import SellerRating from '../models/SellerRating.js';
import Student from '../models/Student.js';
import { fail,id,same,number,text,publicStudent } from '../services/market.js';


function values(body){return {
  rating:number(body?.rating,1,5,'rating',true),
  comment:text(body?.comment,500,'comment',true)};
}
async function change(req,res,mode){
  const productId=id(req.params.id);
  const p=await Product.findOne({_id:productId,status:'active'});
  if(!p)
    fail(404,'Product not found.');
  if(same(p.seller,req.student._id))
    fail(400,'You cannot review your own product.');
  const old=p.ratings.find(r=>same(r.student,req.student._id));
  if(mode==='create'){
    if(old)
      fail(409,'You already reviewed this product.');
    if(!await PurchaseRequest.exists({buyerId:req.student._id,status:'completed','items.product':p._id}))
      fail(403,'Complete a purchase before reviewing.');
    p.ratings.push({student:req.student._id,...values(req.body)});
  }else{
    if(!old)
      fail(404,'Review not found.');
    if(mode==='delete')
      old.deleteOne();else old.set(values(req.body));
  }
  p.updateRatingStats();await p.save();
  res.status(mode==='create'?201:200).json({averageRating:p.averageRating,ratingsCount:p.ratingsCount});
}
export const create=(req,res)=>change(req,res,'create');
export const update=(req,res)=>change(req,res,'update');
export const remove=(req,res)=>change(req,res,'delete');
export async function eligibility(req,res){
  const productId=id(req.params.id);
  const eligible=!!await PurchaseRequest.exists({buyerId:req.student._id,status:'completed','items.product':productId});
  res.json({eligible});
}
export async function sellerDetails(req,res){
  const seller=id(req.params.id);const profile=await Student.findById(seller).select(publicStudent);
  if(!profile)fail(404,'Seller not found.');
  const reviews=await SellerRating
  .find({seller})
  .populate('student',publicStudent)
  .sort({createdAt:-1});
  res.json({seller:profile,reviews,ratingsCount:reviews.length,averageRating:reviews.length?Number((reviews.reduce((s,r)=>s+r.rating,0)/reviews.length).toFixed(1)):0});
}
export async function sellerEligibility(req,res){
  res.json({eligible:!!await PurchaseRequest.exists({buyerId:req.student._id,sellerId:id(req.params.id),status:'completed'})});}
async function sellerChange(req,res,mode){
  const seller=id(req.params.id);const student=req.student._id;if(same(seller,student))fail(400,'You cannot rate yourself.');
  if(mode==='create'){
    if(!await PurchaseRequest.exists({buyerId:student,sellerId:seller,status:'completed'}))fail(403,'Complete an exchange with this seller first.');
    if(await SellerRating.exists({seller,student}))fail(409,'You already rated this seller.');
    await SellerRating.create({seller,student,...values(req.body)});
  }else if(mode==='update'){
    if(!await SellerRating.findOneAndUpdate({seller,student},values(req.body),{runValidators:true}))fail(404,'Review not found.');
  }else if(!await SellerRating.findOneAndDelete({seller,student}))fail(404,'Review not found.');
  res.status(mode==='create'?201:200).json({message:'Seller review saved.'});
}
export const sellerCreate=(req,res)=>sellerChange(req,res,'create');export const sellerUpdate=(req,res)=>sellerChange(req,res,'update');export const sellerRemove=(req,res)=>sellerChange(req,res,'delete');
