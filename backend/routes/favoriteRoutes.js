import express from 'express';
import {requireStudent} from '../middleware/authMiddleware.js';
import * as f from '../controllers/favoriteController.js';

const router=express.Router();router.use(requireStudent);
router.get('/',f.list);router.post('/:id',f.add);
router.delete('/:id',f.remove);

export default router;
