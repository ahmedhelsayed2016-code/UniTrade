import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { fail,id,same,number,money,publicStudent } from '../services/market.js';


export async function getCart(userId) {
  return Cart.findOneAndUpdate({userId},{$setOnInsert:{userId,items:[]}},
                            {upsert:true,returnDocument:'after',setDefaultsOnInsert:true});
}

export async function view(req,res) {
  const cart=await getCart(req.student._id);
  const ids=cart.items.map(i=>String(i.product));
  await cart.populate({path:'items.product', select:'title price images amount isAvailable status seller',
                      populate:{path:'seller',select:publicStudent},options:{retainNullValues:true}});
  const items=cart.items.map((i,index)=>({
                                          product:i.product,
                                          productId:ids[index],
                                          quantity:i.quantity}));
  res.json({
            items,
           total:money(
           items.reduce((sum,i)=>sum+(i.product?.status==='in stock'?i.product.price*i.quantity:0),0))});
}

async function change(req,res,mode) {
  const productId=id(mode==='add'?req.body?.productId:req.params.productId);
  const cart=await getCart(req.student._id); 
  const item=cart.items.find(i=>same(i.product,productId));
  if(mode==='remove') { cart.items=cart.items.filter(i=>!same(i.product,productId)); }
  else {
    const qty=number(req.body?.quantity,1,100000,'quantity',true);
    if(mode==='update'&&!item)fail(404,'Item not in cart.');
    const p = await Product.findOne({ _id: productId, status: 'in stock', isAvailable: true });
    if(!p)fail(409,'Product unavailable.');
    if(same(p.seller,req.student._id))fail(400,'You cannot buy your own product.');
    const total=mode==='add'?(item?.quantity??0)+qty:qty;
    if(total>p.amount)fail(409,'Quantity exceeds available stock.');
    if(item)item.quantity=total;else {if(cart.items.length>=100)fail(400,'Cart limit reached.');
      cart.items.push({product:productId,quantity:total});}
  }
  await cart.save();res.json({message:'Cart updated.'});
}


export const add=(req,res)=>change(req,res,'add');
export const update=(req,res)=>change(req,res,'update');
export const remove=(req,res)=>change(req,res,'remove');
