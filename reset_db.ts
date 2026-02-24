import Database from "better-sqlite3";
const db = new Database("training_management.db");
db.prepare("DELETE FROM schedules").run();
db.prepare("DELETE FROM subjects").run();
db.prepare("DELETE FROM classes").run();
db.prepare("DELETE FROM teachers").run();
console.log("Database reset successfully");
