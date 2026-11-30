const express = require('express');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const cors = require('cors');

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));
app.use(cors());

const authRoutes = require('./routes/authRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const recurringRoutes = require('./routes/recurringRoutes');
app.use('/api/auth', authRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/recurring', recurringRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Expense Tracker API is running.' });
});
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large.' });
  }
  console.error('Unhandled API error:', error.message);
  return res.status(500).json({ message: 'An unexpected error occurred.' });
});

async function startServer() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required to start the expense tracker.');
  await connectDB();
  const port = Number(process.env.PORT) || 5000;
  return app.listen(port, () => console.log(`Expense Tracker API listening on port ${port}`));
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Unable to start the expense tracker: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { app, startServer };
