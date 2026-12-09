-- Книги и их объём для подсчёта прогресса
CREATE TABLE IF NOT EXISTS books (
    book_title TEXT PRIMARY KEY,
    total_pages INTEGER NOT NULL CHECK (total_pages > 0)
);

-- Одна запись означает количество страниц, прочитанных за указанную дату
CREATE TABLE IF NOT EXISTS reading_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_title TEXT NOT NULL REFERENCES books(book_title),
    pages_read INTEGER NOT NULL CHECK (pages_read > 0),
    date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS reading_date ON reading_logs(date);
