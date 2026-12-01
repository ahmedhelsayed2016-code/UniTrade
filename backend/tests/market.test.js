import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import Student from '../models/Student.js';
import SellerRating from '../models/SellerRating.js';
import { number, money, id, text } from '../services/market.js';
const oid=()=>new mongoose.Types.ObjectId();
const base=()=>({title:'Calculus',description:'Used textbook',price:100,category:'books',condition:'used',seller:oid(),amount:2});
test('product requires valid condition, price and whole nonnegative quantity',async()=>{
  await new Product(base()).validate();
  for(const values of [{condition:undefined},{condition:'bad'},{amount:-1},{amount:1.5},{price:-1}])await assert.rejects(new Product({...base(),...values}).validate());
});
test('review rejects -1, 0, fractional and above 5',async()=>{
  for(const rating of [-1,0,2.5,6])await assert.rejects(new Product({...base(),ratings:[{student:oid(),rating}]}).validate());
  await new Product({...base(),ratings:[{student:oid(),rating:1},{student:oid(),rating:5}]}).validate();
});
test('rating statistics recompute for add, edit, delete and empty',()=>{
  const p=new Product(base());p.ratings.push({student:oid(),rating:4},{student:oid(),rating:5});p.updateRatingStats();assert.equal(p.averageRating,4.5);assert.equal(p.ratingsCount,2);
  p.ratings[0].rating=1;p.updateRatingStats();assert.equal(p.averageRating,3);
  p.ratings[0].deleteOne();p.updateRatingStats();assert.equal(p.averageRating,5);assert.equal(p.ratingsCount,1);
  p.ratings[0].deleteOne();p.updateRatingStats();assert.equal(p.averageRating,0);assert.equal(p.ratingsCount,0);
});
test('legacy invalid ratings do not affect statistics',()=>{const p=new Product({...base(),ratings:[{student:oid(),rating:-1},{student:oid(),rating:5}]});p.updateRatingStats();assert.equal(p.averageRating,5);assert.equal(p.ratingsCount,1)});
test('cart quantity must be positive integer',async()=>{await assert.rejects(new Cart({userId:oid(),items:[{product:oid(),quantity:0}]}).validate());await assert.rejects(new Cart({userId:oid(),items:[{product:oid(),quantity:1.5}]}).validate());await new Cart({userId:oid(),items:[{product:oid(),quantity:2}]}).validate()});
test('validation rejects bad numbers and IDs; monetary rounding',()=>{for(const v of ['',null,{},'NaN',Infinity,-1,1.5])assert.throws(()=>number(v,0,10,'quantity',true));assert.equal(number('2',0,10,'quantity',true),2);assert.throws(()=>id('bad'));assert.throws(()=>text({},5,'name'));assert.equal(money(0.1+0.2),0.3)});
test('student role defaults to student; seller rating uniqueness is indexed',()=>{assert.equal(new Student().role,'student');assert.ok(SellerRating.schema.indexes().some(([keys,opts])=>keys.seller===1&&keys.student===1&&opts.unique))});
