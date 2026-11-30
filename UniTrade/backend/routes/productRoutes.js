import express from 'express';import * as p from '../controllers/productController.js';import * as r from '../controllers/ratingController.js';import {requireStudent as auth} from '../middleware/authMiddleware.js';
const router=express.Router();const json=express.json({limit:'14mb'});
router.get('/',p.list);router.get('/mine',auth,p.mine);router.get('/images/:imageId',p.image);
router.post('/',auth,json,p.create);router.get('/:id',p.details);router.patch('/:id',auth,json,p.update);router.delete('/:id',auth,p.remove);
router.get('/:id/ratings/eligibility',auth,r.eligibility);router.post('/:id/ratings',auth,express.json({limit:'16kb'}),r.create);router.patch('/:id/ratings',auth,express.json({limit:'16kb'}),r.update);router.delete('/:id/ratings',auth,r.remove);
router.post('/:id/reports',auth,express.json({limit:'16kb'}),p.report);export default router;
