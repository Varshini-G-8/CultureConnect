require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'culture_connect',
  waitForConnections: true,
  connectionLimit: 10,
  timezone: '+00:00',
  charset: 'utf8mb4',
});

pool.getConnection()
  .then(c => { console.log('MySQL connected'); c.release(); })
  .catch(e => {
    console.error('MySQL connection failed:', e.message);
    console.error('   The server will keep running so pages/static assets still load,');
    console.error('   but any API call that touches the database will fail until this is fixed.');
    console.error('   Check backend/.env (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME).');
  });

module.exports = pool;
