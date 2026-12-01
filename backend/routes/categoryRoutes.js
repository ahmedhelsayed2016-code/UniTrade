import express from 'express';
import {list} from '../controllers/categoryController.js';

const router=express.Router();
router.get('/',list);

export default router;
