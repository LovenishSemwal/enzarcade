const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const gamesRouter = require('./routes/games');
const jamsRouter = require('./routes/jams');
const developersRouter = require('./routes/developers');
const miscRouter = require('./routes/misc');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Serve uploaded files (covers, screenshots, builds)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '7d',
}));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'enz-arcade-api', time: new Date().toISOString() });
});

app.use('/api/games', gamesRouter);
app.use('/api/jams', jamsRouter);
app.use('/api/developers', developersRouter);
app.use('/api', miscRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🎮 Enz Arcade API running on http://localhost:${PORT}`);
  console.log(`📦 Uploads served at http://localhost:${PORT}/uploads/`);
});
