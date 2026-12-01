import express from 'express';
import {requireStudent} from '../middleware/authMiddleware.js';
import {requireModerator} from '../middleware/adminMiddleware.js';
import * as m from '../controllers/moderationController.js';
const router=express.Router();
router.use(requireStudent,requireModerator,express.json({limit:'16kb'}));
router.get('/reports',m.list);
router.patch('/reports/:id',m.resolve);
export default router;
