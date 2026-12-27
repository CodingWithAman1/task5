require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { initDatabase } = require('./config/database');
const { flashMiddleware } = require('./middleware/flash');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');

const app = express();
const port = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(flashMiddleware);

app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/bootstrap-icons', express.static(path.join(__dirname, 'node_modules/bootstrap-icons/font')));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/', authRoutes);
app.use('/users', userRoutes);

app.get('/', (req, res) => {
  res.redirect('/users');
});

app.use((req, res) => {
  if (req.cookies.auth_token) {
    return res.redirect('/users');
  }
  return res.redirect('/login');
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).render('login', {
    title: 'Error',
    email: '',
    flash: { type: 'danger', message: 'Something went wrong on the server. Please try again.' }
  });
});

async function start() {
  try {
    await initDatabase();
    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
