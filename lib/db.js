const mysql = require('mysql2/promise');
function dbConfig(provider = process.env.DB_PROVIDER || "aiven") {
  if (provider === "tidb") {
    const {TIDB_HOST: host, TIDB_USER: user, TIDB_PASSWORD: password, TIDB_DATABASE: database, TIDB_PORT} = process.env;
    const port = Number(TIDB_PORT);
    if (!host || !user || !password || !database || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid TiDB configuration");
    return {host, port, user, password, database, supportBigNumbers:true, bigNumberStrings:true, ssl:{rejectUnauthorized:true, verifyIdentity:true, minVersion:"TLSv1.2"}};
  }
  if (provider !== "aiven") throw new Error("Unknown DB_PROVIDER");
  return {host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME, supportBigNumbers: true, bigNumberStrings: true,
    ...(process.env.DB_SSL_CA_BASE64 ? {ssl: {ca: Buffer.from(process.env.DB_SSL_CA_BASE64, 'base64').toString('utf8'), rejectUnauthorized: true}} : {})};
}
let pool;
function database() { return pool ||= mysql.createPool({...dbConfig(), connectionLimit: 5, waitForConnections: true, queueLimit: 100, connectTimeout: 10000}); }
module.exports = {dbConfig, database};
