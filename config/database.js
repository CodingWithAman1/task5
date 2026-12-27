const { Sequelize } = require('sequelize');

const databaseUrl = process.env.DATABASE_URL;
const useSsl = process.env.DB_SSL === 'true' || Boolean(databaseUrl && databaseUrl.includes('sslmode=require'));

const sequelize = new Sequelize(databaseUrl || 'postgres://postgres:postgres@localhost:5432/user_management', {
  dialect: 'postgres',
  logging: false,
  dialectOptions: useSsl
    ? {
        ssl: {
          require: true,
          rejectUnauthorized: false
        }
      }
    : {}
});

async function initDatabase() {
  await sequelize.authenticate();
  await sequelize.sync();
  await sequelize.query('CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique_idx ON users (LOWER(email))');
}

module.exports = { sequelize, initDatabase };
