const express = require("express");
const path = require("node:path");
const reading = require("./database");
const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());

// Проверяем не только формат даты, но и существование такого дня
function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Название обязательно, число страниц должно быть целым и больше нуля
function checkLog(data) {
    if (!data || typeof data.book_title !== "string" || !data.book_title.trim()) return "Введите название книги";
    if (!Number.isSafeInteger(data.pages_read) || data.pages_read <= 0) return "Количество прочитанных страниц должно быть целым числом больше нуля";
    if (!Number.isSafeInteger(data.total_pages) || data.total_pages <= 0) return "Укажите общее количество страниц в книге";
    if (data.pages_read > data.total_pages) return "За одну запись нельзя прочитать больше страниц, чем есть в книге";
    if (!validDate(data.date)) return "Укажите существующую дату";
    if (typeof data.notes !== "string") return "Заметки должны быть текстом";
    data.book_title = data.book_title.trim();
    return null;
}

// Чтение записей. Даты передаются в параметрах start и end
app.get("/api/reading_logs", (req, res) => {
    const { start = "0001-01-01", end = "9999-12-31" } = req.query;
    if (!validDate(start) || !validDate(end) || start > end) {
        return res.status(400).json({ error: "Некорректный период" });
    }
    const logs = reading.getLogs(start, end);
    const total = logs.reduce((sum, log) => sum + log.pages_read, 0);
    res.json({ logs, total, books: reading.getBooks() });
});

// Добавление записи чтения
app.post("/api/reading_logs", (req, res) => {
    const error = checkLog(req.body);
    if (error) return res.status(400).json({ error });
    res.status(201).json(reading.saveLog(null, req.body));
});

// Для изменения и удаления проверяем номер записи
app.use("/api/reading_logs/:id", (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Некорректный номер записи" });
    req.logId = id;
    next();
});

app.put("/api/reading_logs/:id", (req, res) => {
    const error = checkLog(req.body);
    if (error) return res.status(400).json({ error });
    const log = reading.saveLog(req.logId, req.body);
    if (!log) return res.status(404).json({ error: "Запись не найдена" });
    res.json(log);
});

app.delete("/api/reading_logs/:id", (req, res) => {
    if (!reading.deleteLog(req.logId)) return res.status(404).json({ error: "Запись не найдена" });
    res.json({ message: "Запись удалена" });
});

// Страницы, стили и скрипты находятся в папке сайта
app.use(express.static(path.join(__dirname, "..", "Сайт")));
app.use((error, req, res, next) => {
    if (error.status === 400) return res.status(400).json({ error: "Некорректный JSON запроса" });
    console.error(error);
    res.status(500).json({ error: "Не удалось выполнить запрос" });
});
app.listen(port, () => console.log("Сервер запущен: http://localhost:" + port));
