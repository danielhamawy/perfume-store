const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_DIR = path.join(__dirname, '..', 'database');
const DB_PATH = path.join(DB_DIR, 'perfume_store.db');

let dbInstance = null;

/**
 * Returns the shared SQLite DatabaseSync connection with foreign keys enabled.
 */
function getDb() {
  if (!dbInstance) {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

/**
 * Closes the shared SQLite connection (used by CLI scripts and tests).
 */
function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Executes a synchronous callback inside an atomic SQLite transaction.
 * Rolls back automatically if any error is thrown (SAFE-2, REQ-CHK-5).
 */
function runTransaction(fn) {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch (_) {
      // Ignore rollback errors if transaction was already closed
    }
    throw err;
  }
}

/**
 * Rounds currency values to 2 decimal places accurately using epsilon adjustment.
 */
function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

module.exports = {
  DB_PATH,
  getDb,
  closeDb,
  runTransaction,
  roundMoney
};
