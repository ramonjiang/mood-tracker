const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const PORT = 3000;

// --- Database setup ---
const db = new Database(path.join(__dirname, "moods.db"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS moods (
    date TEXT PRIMARY KEY,
    level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 5),
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

// --- Middleware ---
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- API Routes ---

// Get today's mood
app.get("/api/moods/today", (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const row = db.prepare("SELECT * FROM moods WHERE date = ?").get(today);
  res.json(row || null);
});

// Get all moods (optional ?from=YYYY-MM-DD&to=YYYY-MM-DD)
app.get("/api/moods", (req, res) => {
  const { from, to } = req.query;
  let stmt;
  if (from && to) {
    stmt = db.prepare("SELECT * FROM moods WHERE date BETWEEN ? AND ? ORDER BY date ASC");
    res.json(stmt.all(from, to));
  } else {
    stmt = db.prepare("SELECT * FROM moods ORDER BY date ASC");
    res.json(stmt.all());
  }
});

// Log or update today's mood
app.post("/api/moods", (req, res) => {
  const { level } = req.body;
  if (!level || level < 1 || level > 5) {
    return res.status(400).json({ error: "level must be between 1 and 5" });
  }

  const today = new Date().toISOString().split("T")[0];
  const stmt = db.prepare(`
    INSERT INTO moods (date, level)
    VALUES (?, ?)
    ON CONFLICT(date) DO UPDATE SET
      level = excluded.level,
      updated_at = datetime('now')
  `);

  stmt.run(today, level);
  const row = db.prepare("SELECT * FROM moods WHERE date = ?").get(today);
  res.json(row);
});

// --- Start ---
app.listen(PORT, () => {
  console.log(`Mood tracker running at http://localhost:${PORT}`);
});
