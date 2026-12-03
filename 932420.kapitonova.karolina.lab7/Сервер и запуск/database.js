const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");

// Открытие базы. Если файла нет, SQLite создаёт его
const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, "notes.db"));

// Создание таблицы заметок
db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]'
    )
`);

// В базе теги записаны текстом JSON, в ответе возвращаем массив
function readNote(row) {
    if (!row) {
        return null;
    }
    return { id: row.id, title: row.title, body: row.body, tags: JSON.parse(row.tags) };
}

// Чтение всех заметок или поиск по одному тегу
function getNotes(tag) {
    let rows;
    if (tag === undefined) {
        rows = db.prepare("SELECT * FROM notes ORDER BY id DESC").all();
    } else {
        rows = db.prepare(`
            SELECT * FROM notes
            WHERE EXISTS (SELECT 1 FROM json_each(notes.tags) WHERE value = ?)
            ORDER BY id DESC
        `).all(tag);
    }
    return rows.map(readNote);
}

// Создание заметки. Вопросительные знаки заменяются переданными значениями
function createNote(title, body, tags) {
    const result = db.prepare("INSERT INTO notes (title, body, tags) VALUES (?, ?, ?)")
        .run(title, body, JSON.stringify(tags));
    return readNote(db.prepare("SELECT * FROM notes WHERE id = ?").get(Number(result.lastInsertRowid)));
}

// Изменение заметки по её id
function updateNote(id, title, body, tags) {
    const result = db.prepare("UPDATE notes SET title = ?, body = ?, tags = ? WHERE id = ?")
        .run(title, body, JSON.stringify(tags), id);
    if (result.changes === 0) {
        return null;
    }
    return readNote(db.prepare("SELECT * FROM notes WHERE id = ?").get(id));
}

// Удаление заметки по её id
function deleteNote(id) {
    const result = db.prepare("DELETE FROM notes WHERE id = ?").run(id);
    return result.changes > 0;
}

module.exports = { getNotes, createNote, updateNote, deleteNote };
