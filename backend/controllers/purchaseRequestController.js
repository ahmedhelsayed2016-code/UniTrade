import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import { fail,id,same,money,transaction,publicStudent } from '../services/market.js';
export async function checkout(req,res) {
  const requests=await transaction(async session=>{
    const cart=await Cart.findOne({userId:req.student._id}).session(session); if(!cart?.items.length)fail(400,'Your cart is empty.');
    const groups=new Map();
    for(const i of cart.items){
      const p=await Product.findOne({_id:i.product,status:'active',isAvailable:true}).session(session);
      if(!p||p.amount<i.quantity)fail(409,'An item is no longer available in the requested quantity. Update your cart.');
      if(same(p.seller,req.student._id))fail(400,'You cannot buy your own product.');
      const seller=String(p.seller); if(!groups.has(seller))groups.set(seller,[]);
      groups.get(seller).push({product:p._id,title:p.title,price:p.price,quantity:i.quantity,image:p.images[0]});
    }
    const result=await PurchaseRequest.create([...groups].map(([sellerId,items])=>({buyerId:req.student._id,sellerId,items,total:money(items.reduce((sum,i)=>sum+i.price*i.quantity,0))})),{session,ordered:true});
    cart.items=[];await cart.save({session});return result;
  });res.status(201).json({requests});
}
export async function mine(req,res){
  const role=req.query.role??'buyer';if(!['buyer','seller'].includes(role))fail(400,'Invalid role.');
  const requests=await PurchaseRequest.find({[role==='buyer'?'buyerId':'sellerId']:req.student._id}).populate('buyerId',`${publicStudent} email`).populate('sellerId',`${publicStudent} email`).sort({createdAt:-1});
  res.json({requests:requests.map(request=>{const r=request.toObject();if(!["accepted","completed"].includes(r.status)){if(r.buyerId)delete r.buyerId.email;if(r.sellerId)delete r.sellerId.email;}return r;})});
}
export async function status(req,res){
  const requestId=id(req.params.id);const next=req.body?.status;
  const request=await transaction(async session=>{
    const r=await PurchaseRequest.findById(requestId).session(session);if(!r)fail(404,'Request not found.');
    const buyer=same(r.buyerId,req.student._id),seller=same(r.sellerId,req.student._id);if(!buyer&&!seller)fail(403,'Not your request.');
    const allowed=(r.status==='pending'&&((seller&&['accepted','rejected'].includes(next))||(buyer&&next==='cancelled'))) || (r.status==='accepted'&&((buyer&&next==='completed')||((buyer||seller)&&next==='cancelled')));
    if(!allowed)fail(409,'This status change is not allowed.');
    if(next==='accepted')for(const i of r.items){
      const p=await Product.findOne({_id:i.product,seller:r.sellerId,status:'active',isAvailable:true,amount:{$gte:i.quantity}}).session(session);
      if(!p)fail(409,'Not enough stock to accept this request.');p.amount-=i.quantity;p.isAvailable=p.amount>0;await p.save({session});
    }
    if(r.status==='accepted'&&next==='cancelled')for(const i of r.items){
      const p=await Product.findById(i.product).session(session);if(!p)fail(409,'Stock record missing.');p.amount+=i.quantity;p.isAvailable=p.status==='active'&&p.amount>0;await p.save({session});
    }
    r.status=next;await r.save({session});return r;
  });res.json({request});
}
