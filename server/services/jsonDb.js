const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const BUNDLED_DB_PATH = path.resolve(__dirname, '..', 'data', 'db.json');
const TMP_DB_PATH = path.join(os.tmpdir(), 'hunting-house-bd-db.json');

const EMPTY_DB = {
  users: [],
  properties: [],
  visits: [],
  complaints: []
};

let resolvedDbPath = null;

function isWritableDir(filePath) {
  try {
    const dir = path.dirname(filePath);
    fs.accessSync(dir, fs.constants.W_OK);
    if (fs.existsSync(filePath)) {
      fs.accessSync(filePath, fs.constants.W_OK);
    }
    return true;
  } catch {
    return false;
  }
}

function getJsonDbPath() {
  if (resolvedDbPath) return resolvedDbPath;

  // Vercel / serverless deployments have a read-only code directory; use /tmp seeded from bundled db.json
  if (process.env.VERCEL || !isWritableDir(BUNDLED_DB_PATH)) {
    if (!fs.existsSync(TMP_DB_PATH)) {
      const seedContent = fs.existsSync(BUNDLED_DB_PATH)
        ? fs.readFileSync(BUNDLED_DB_PATH, 'utf8')
        : JSON.stringify(EMPTY_DB, null, 2);
      fs.writeFileSync(TMP_DB_PATH, seedContent, 'utf8');
    }
    resolvedDbPath = TMP_DB_PATH;
    return resolvedDbPath;
  }

  const dataDir = path.dirname(BUNDLED_DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(BUNDLED_DB_PATH)) {
    fs.writeFileSync(BUNDLED_DB_PATH, JSON.stringify(EMPTY_DB, null, 2), 'utf8');
  }
  resolvedDbPath = BUNDLED_DB_PATH;
  return resolvedDbPath;
}

function loadJsonDb() {
  const filePath = getJsonDbPath();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      properties: Array.isArray(parsed.properties) ? parsed.properties : [],
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      complaints: Array.isArray(parsed.complaints) ? parsed.complaints : []
    };
  } catch {
    return {
      users: [],
      properties: [],
      visits: [],
      complaints: []
    };
  }
}

function saveJsonDb(db) {
  const filePath = getJsonDbPath();
  const payload = JSON.stringify(
    {
      users: Array.isArray(db.users) ? db.users : [],
      properties: Array.isArray(db.properties) ? db.properties : [],
      visits: Array.isArray(db.visits) ? db.visits : [],
      complaints: Array.isArray(db.complaints) ? db.complaints : []
    },
    null,
    2
  );
  fs.writeFileSync(filePath, payload, 'utf8');
}

function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

module.exports = {
  getJsonDbPath,
  loadJsonDb,
  saveJsonDb,
  generateObjectId
};
