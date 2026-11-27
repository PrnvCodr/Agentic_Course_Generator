require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const courseRoutes = require('./routes/courseRoutes');
const youtubeRoutes = require('./routes/youtubeRoutes');
const ttsRoutes = require('./routes/ttsRoutes');
const progressRoutes = require('./routes/progressRoutes');
const tutorRoutes = require('./routes/tutorRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Security headers
app.use(helmet());

// Connect to MongoDB
connectDB();

// Middleware
// Support multiple origins: comma-separated in CLIENT_URL e.g. "https://app.vercel.app,https://app-preview.vercel.app"
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, Postman, mobile)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Allow any localhost / 127.0.0.1 port during local development
    if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return callback(null, true);
    // Allow any vercel.app subdomain in production
    if (origin.endsWith('.vercel.app')) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

// Rate limit AI-heavy endpoints to protect quota and cost
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — please wait a moment and try again.' },
});
app.use(['/api/generate-course', '/api/generate-lesson', '/api/tutor', '/api/tts'], aiLimiter);

// Routes
app.use('/api', courseRoutes);
app.use('/api', youtubeRoutes);
app.use('/api', ttsRoutes);
app.use('/api', progressRoutes);
app.use('/api', tutorRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[SERVER] Text-to-Learn running on port ${PORT}`);
});
