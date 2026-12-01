import Report from '../models/Report.js';
import Product from '../models/Product.js';
import { fail,id,transaction,publicStudent } from '../services/market.js';


export async function list(req,res){
  res.json({
    reports:await Report.find({status:'pending'})
    .populate('student',publicStudent)
    .populate('title status seller')
    .sort({createdAt:-1})});
  }

export async function resolve(req,res){
  const reportId=id(req.params.id);
  const status=req.body?.status;
  if(!['dismissed','removed'].includes(status))fail(400,'Invalid moderation action.');
  await transaction(async session=>{
    const r=await Report.findOne({_id:reportId,status:'pending'}).session(session);if(!r)fail(404,'Pending report not found.');
    if(status==='removed'){
      const p=await Product.findById(r.product).session(session);
      if(p){p.status='removed';p.isAvailable=false;await p.save({session});}
      await Report.updateMany({product:r.product,status:'pending'},{$set:{status}},{session});
    }else{r.status=status;await r.save({session});}
  });res.json({message:'Report resolved.'});
}
