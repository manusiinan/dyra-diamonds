import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import app from './app.js';

dotenv.config();
if (!process.env.JWT_SECRET) { console.error('JWT_SECRET missing in backend/.env'); process.exit(1); }
await connectDB();
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Dyra Diamonds API running on http://localhost:${port}`));
