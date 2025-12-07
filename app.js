require('dotenv').config();
const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const cors = require('cors');
const helmet = require('helmet');

// Import routes
const indexRouter = require('./routes/index');
const authRouter = require('./routes/auth');
const chatsRouter = require('./routes/chats');
const messagesRouter = require('./routes/messages');
const mediaRouter = require('./routes/media');

// Import middleware
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  credentials: true,
}));

// View engine setup (optional, can be removed if not using views)
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'jade');

// General middleware
app.use(logger('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/', indexRouter);
app.use('/api/auth', authRouter);
app.use('/api/chats', apiLimiter, chatsRouter);
app.use('/api/messages', apiLimiter, messagesRouter);
app.use('/api/media', apiLimiter, mediaRouter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// Error handler
app.use(errorHandler);

module.exports = app;
