import express from 'express';
import {requireStudent} from '../middleware/authMiddleware.js';
import * as c from '../controllers/cartController.js';

const router=express.Router();

router.use(requireStudent,express.json({limit:'16kb'}));
router.get('/',c.view);
router.post('/items',c.add);
router.patch('/items/:productId',c.update);
router.delete('/items/:productId',c.remove);

export default router;
