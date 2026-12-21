import express from 'express';
import Category from '../models/Category.js';
import { auth, adminOnly } from '../middleware/auth.js';
import { badRequest } from '../utils/validate.js';

const r = express.Router();
r.get('/', async (req, res, next) => {
  try { res.json(await Category.find().sort({ sortOrder: 1, name: 1 })); } catch (e) { next(e); }
});
r.post('/', auth, adminOnly, async (req, res, next) => {
  try {
    if (!req.body?.name?.trim()) return badRequest(res, 'Category name is required');
    res.status(201).json(await Category.create({
      name: req.body.name.trim(), image: req.body.image || '',
      sortOrder: Number(req.body.sortOrder) || 0,
    }));
  } catch (e) {
    if (e.code === 11000) return badRequest(res, 'Category already exists');
    next(e);
  }
});
r.put('/:id', auth, adminOnly, async (req, res, next) => {
  try {
    res.json(await Category.findByIdAndUpdate(req.params.id, {
      name: req.body.name?.trim(), image: req.body.image || '',
      sortOrder: Number(req.body.sortOrder) || 0,
      active: req.body.active === undefined ? true : Boolean(req.body.active),
    }, { new: true, runValidators: true }));
  } catch (e) { next(e); }
});
r.delete('/:id', auth, adminOnly, async (req, res, next) => {
  try { await Category.findByIdAndDelete(req.params.id); res.json({ ok: true }); }
  catch (e) { next(e); }
});
export default r;
