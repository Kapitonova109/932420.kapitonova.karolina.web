const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");

// Открытие базы и создание таблиц по SQL-скрипту
const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, "reading.db"));
db.exec("PRAGMA foreign_keys = ON");
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));

// Записи за выбранный период, включая его начало и конец
function getLogs(start, end) {
    return db.prepare(`SELECT reading_logs.*, books.total_pages
        FROM reading_logs JOIN books USING (book_title)
        WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC`).all(start, end);
}

// Общий прогресс книги считается по всем записям, независимо от фильтра
function getBooks() {
    return db.prepare(`SELECT books.book_title, books.total_pages,
        COALESCE(SUM(reading_logs.pages_read), 0) AS pages_read
        FROM books JOIN reading_logs USING (book_title)
        GROUP BY books.book_title ORDER BY books.book_title`).all();
}

// Сначала сохраняем объём книги, затем добавляем или изменяем запись чтения
function saveLog(id, data) {
    if (id && !db.prepare("SELECT id FROM reading_logs WHERE id = ?").get(id)) return null;
    db.prepare(`INSERT INTO books (book_title, total_pages) VALUES (?, ?)
        ON CONFLICT(book_title) DO UPDATE SET total_pages = excluded.total_pages`)
        .run(data.book_title, data.total_pages);
    if (id) {
        db.prepare(`UPDATE reading_logs SET book_title = ?, pages_read = ?, date = ?, notes = ? WHERE id = ?`)
            .run(data.book_title, data.pages_read, data.date, data.notes, id);
    } else {
        const result = db.prepare(`INSERT INTO reading_logs (book_title, pages_read, date, notes)
            VALUES (?, ?, ?, ?)`).run(data.book_title, data.pages_read, data.date, data.notes);
        id = Number(result.lastInsertRowid);
    }
    return db.prepare("SELECT * FROM reading_logs WHERE id = ?").get(id);
}

// Удаляем только выбранную запись, остальные дни чтения сохраняются
function deleteLog(id) {
    return db.prepare("DELETE FROM reading_logs WHERE id = ?").run(id).changes > 0;
}

module.exports = { getLogs, getBooks, saveLog, deleteLog };
