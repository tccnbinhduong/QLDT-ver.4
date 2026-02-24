import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("training_management.db");

// Initialize database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS teachers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    full_name TEXT,
    phone TEXT,
    bank_account TEXT,
    bank_name TEXT,
    subjects TEXT,
    rate_per_lesson INTEGER
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE,
    name TEXT,
    department TEXT,
    total_lessons_day INTEGER,
    total_lessons_night INTEGER,
    is_general INTEGER DEFAULT 0,
    teacher_id_1 INTEGER,
    teacher_id_2 INTEGER
  );

  CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    department TEXT,
    quantity INTEGER,
    academic_year TEXT,
    system TEXT,
    campus TEXT,
    shift TEXT
  );

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER,
    subject_id INTEGER,
    teacher_id INTEGER,
    room TEXT,
    date TEXT,
    start_period INTEGER,
    num_periods INTEGER,
    practice_group INTEGER,
    status TEXT,
    is_exam INTEGER DEFAULT 0,
    combined_class_ids TEXT
  );

  CREATE TABLE IF NOT EXISTS class_subject_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER,
    subject_id INTEGER,
    status TEXT DEFAULT 'Tự động',
    manual_start_date TEXT,
    manual_end_date TEXT,
    manual_exam_date TEXT,
    manual_taught_periods INTEGER,
    UNIQUE(class_id, subject_id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  
  // Teachers
  app.get("/api/teachers", (req, res) => {
    const teachers = db.prepare("SELECT * FROM teachers").all();
    res.json(teachers);
  });

  app.post("/api/teachers", (req, res) => {
    const { title, full_name, phone, bank_account, bank_name, subjects, rate_per_lesson } = req.body;
    const info = db.prepare(`
      INSERT INTO teachers (title, full_name, phone, bank_account, bank_name, subjects, rate_per_lesson)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(title, full_name, phone, bank_account, bank_name, subjects, rate_per_lesson);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/teachers/:id", (req, res) => {
    const { id } = req.params;
    const { title, full_name, phone, bank_account, bank_name, subjects, rate_per_lesson } = req.body;
    db.prepare(`
      UPDATE teachers 
      SET title = ?, full_name = ?, phone = ?, bank_account = ?, bank_name = ?, subjects = ?, rate_per_lesson = ?
      WHERE id = ?
    `).run(title, full_name, phone, bank_account, bank_name, subjects, rate_per_lesson, id);
    res.json({ success: true });
  });

  app.delete("/api/teachers/:id", (req, res) => {
    db.prepare("DELETE FROM teachers WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Subjects
  app.get("/api/subjects", (req, res) => {
    const subjects = db.prepare("SELECT * FROM subjects").all();
    res.json(subjects);
  });

  app.post("/api/subjects", (req, res) => {
    const { code, name, department, total_lessons_day, total_lessons_night, is_general, teacher_id_1, teacher_id_2 } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO subjects (code, name, department, total_lessons_day, total_lessons_night, is_general, teacher_id_1, teacher_id_2)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(code, name, department, total_lessons_day, total_lessons_night, is_general ? 1 : 0, teacher_id_1, teacher_id_2);
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/subjects/:id", (req, res) => {
    db.prepare("DELETE FROM subjects WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.put("/api/subjects/:id", (req, res) => {
    const { id } = req.params;
    const { code, name, department, total_lessons_day, total_lessons_night, is_general, teacher_id_1, teacher_id_2 } = req.body;
    try {
      db.prepare(`
        UPDATE subjects 
        SET code = ?, name = ?, department = ?, total_lessons_day = ?, total_lessons_night = ?, is_general = ?, teacher_id_1 = ?, teacher_id_2 = ?
        WHERE id = ?
      `).run(code, name, department, total_lessons_day, total_lessons_night, is_general ? 1 : 0, teacher_id_1, teacher_id_2, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Classes
  app.get("/api/classes", (req, res) => {
    const classes = db.prepare("SELECT * FROM classes").all();
    res.json(classes);
  });

  app.post("/api/classes", (req, res) => {
    const { name, department, quantity, academic_year, system, campus, shift } = req.body;
    const info = db.prepare(`
      INSERT INTO classes (name, department, quantity, academic_year, system, campus, shift)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, department, quantity, academic_year, system, campus, shift);
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/classes/:id", (req, res) => {
    db.prepare("DELETE FROM classes WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.put("/api/classes/:id", (req, res) => {
    const { id } = req.params;
    const { name, department, quantity, academic_year, system, campus, shift } = req.body;
    db.prepare(`
      UPDATE classes 
      SET name = ?, department = ?, quantity = ?, academic_year = ?, system = ?, campus = ?, shift = ?
      WHERE id = ?
    `).run(name, department, quantity, academic_year, system, campus, shift, id);
    res.json({ success: true });
  });

  // Schedules
  app.get("/api/schedules", (req, res) => {
    const { class_id, start_date, end_date } = req.query;
    let query = "SELECT * FROM schedules WHERE 1=1";
    const params: any[] = [];

    if (class_id) {
      query += " AND class_id = ?";
      params.push(class_id);
    }
    if (start_date && end_date) {
      query += " AND date BETWEEN ? AND ?";
      params.push(start_date, end_date);
    }

    const schedules = db.prepare(query).all(...params);
    res.json(schedules);
  });

  app.post("/api/schedules", (req, res) => {
    const { class_id, subject_id, teacher_id, room, date, start_period, num_periods, practice_group, status, is_exam, combined_class_ids } = req.body;
    
    // Collision detection logic would go here or on client
    // For now, simple insert
    const info = db.prepare(`
      INSERT INTO schedules (class_id, subject_id, teacher_id, room, date, start_period, num_periods, practice_group, status, is_exam, combined_class_ids)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(class_id, subject_id, teacher_id, room, date, start_period, num_periods, practice_group, status, is_exam ? 1 : 0, combined_class_ids);
    
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/schedules/:id", (req, res) => {
    const { id } = req.params;
    const { class_id, subject_id, teacher_id, room, date, start_period, num_periods, practice_group, status, is_exam, combined_class_ids } = req.body;
    
    db.prepare(`
      UPDATE schedules 
      SET class_id = ?, subject_id = ?, teacher_id = ?, room = ?, date = ?, start_period = ?, num_periods = ?, practice_group = ?, status = ?, is_exam = ?, combined_class_ids = ?
      WHERE id = ?
    `).run(class_id, subject_id, teacher_id, room, date, start_period, num_periods, practice_group, status, is_exam ? 1 : 0, combined_class_ids, id);
    
    res.json({ success: true });
  });

  app.delete("/api/schedules/:id", (req, res) => {
    db.prepare("DELETE FROM schedules WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Class Subject Progress
  app.get("/api/class-subject-progress", (req, res) => {
    const progress = db.prepare("SELECT * FROM class_subject_progress").all();
    res.json(progress);
  });

  app.post("/api/class-subject-progress", (req, res) => {
    const { class_id, subject_id, status, manual_start_date, manual_end_date, manual_exam_date, manual_taught_periods } = req.body;
    const info = db.prepare(`
      INSERT INTO class_subject_progress (class_id, subject_id, status, manual_start_date, manual_end_date, manual_exam_date, manual_taught_periods)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(class_id, subject_id) DO UPDATE SET
        status = excluded.status,
        manual_start_date = excluded.manual_start_date,
        manual_end_date = excluded.manual_end_date,
        manual_exam_date = excluded.manual_exam_date,
        manual_taught_periods = excluded.manual_taught_periods
    `).run(class_id, subject_id, status, manual_start_date, manual_end_date, manual_exam_date, manual_taught_periods);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
