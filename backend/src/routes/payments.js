import express from 'express';
import { auth } from '../middleware/auth.js';

// Payment gateway placeholder — connected LAST, after client trade
// licence + bank approval (Stripe UAE / Telr / Network International).
// COD is fully working today. This endpoint intentionally does not
// take card details and never marks an order paid.
const r = express.Router();
r.get('/methods', (req, res) => res.json([
  { id: 'cod', label: 'Cash on Delivery', available: true },
  { id: 'online', label: 'Online Payment (card)', available: false,
    note: 'Gateway setup in progress. Order is saved and store will contact you.' },
]));
r.post('/create-intent', auth, (req, res) => res.status(501).json({
  message: 'Online payment gateway not connected yet. Please use Cash on Delivery.',
  gatewayPending: true,
}));
export default r;
