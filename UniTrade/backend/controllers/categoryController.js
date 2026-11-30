import Category from '../models/Category.js';
export async function list(req,res){res.json({categories:await Category.find().sort({name:1})});}
