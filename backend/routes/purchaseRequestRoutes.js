import express from 'express';
import {requireStudent} from '../middleware/authMiddleware.js';
import * as p from '../controllers/purchaseRequestController.js';
const router=express.Router();
router.use(requireStudent,express.json({limit:'16kb'}));
router.post('/checkout',p.checkout);
router.get('/my',p.mine);
router.patch('/:id/status',p.status);
export default router;
