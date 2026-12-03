const express = require("express");
const path = require("node:path");
const convertTemperature = require("../Сайт/temperature");
const notes = require("./database");

const app = express();
const port = process.env.PORT || 3000;
const publicFolder = path.join(__dirname, "..", "Сайт");

// Чтение JSON, переданного из формы
app.use(express.json());

// Главная страница и страница «О себе»
app.get("/", (req, res) => {
    res.sendFile(path.join(publicFolder, "index.html"));
});

app.get("/about", (req, res) => {
    res.sendFile(path.join(publicFolder, "about.html"));
});

// Проверка, что сервер отвечает
app.get("/api/status", (req, res) => {
    res.json({ status: "ok" });
});

// Читаем параметры после знака ? в адресе
app.get("/api/temp", (req, res) => {
    const { value, from, to } = req.query;
    const units = ["C", "F", "K"];
    const number = Number(value);

    // Пустая строка тоже недопустима: Number("") вернул бы 0
    if (typeof value !== "string" || value.trim() === "" || !Number.isFinite(number)) {
        return res.status(400).json({ error: "Введите числовое значение температуры" });
    }

    if (!units.includes(from) || !units.includes(to)) {
        return res.status(400).json({ error: "Допустимые единицы: C, F, K" });
    }

    const result = convertTemperature(number, from, to);
    if (!Number.isFinite(result)) {
        return res.status(400).json({ error: "Значение слишком большое для пересчёта" });
    }

    res.json({ value: number, from, to, result });
});

// Проверка названия, текста и массива тегов
function checkNote(data) {
    if (!data || typeof data.title !== "string" || data.title.trim() === "") {
        return "Название заметки не должно быть пустым";
    }
    if (data.body === undefined) {
        data.body = "";
    }
    if (typeof data.body !== "string") {
        return "Текст заметки должен быть строкой";
    }
    if (data.tags === undefined) {
        data.tags = [];
    }
    // Если теги пришли текстом JSON, сначала превращаем их в массив
    if (typeof data.tags === "string") {
        try {
            data.tags = JSON.parse(data.tags);
        } catch (error) {
            return "Теги должны быть массивом строк";
        }
    }
    if (!Array.isArray(data.tags) || data.tags.some(tag => typeof tag !== "string" || tag.trim() === "")) {
        return "Теги должны быть массивом непустых строк";
    }
    data.title = data.title.trim();
    data.tags = data.tags.map(tag => tag.trim());
    return null;
}

// Получение списка. Параметр tag задаёт точный тег для поиска
app.get("/api/notes", (req, res) => {
    let tag = req.query.tag;
    if (tag !== undefined) {
        if (typeof tag !== "string" || tag.trim() === "") {
            return res.status(400).json({ error: "Укажите один непустой тег" });
        }
        tag = tag.trim();
    }
    res.json(notes.getNotes(tag));
});

// Добавление заметки
app.post("/api/notes", (req, res) => {
    const error = checkNote(req.body);
    if (error) {
        return res.status(400).json({ error });
    }
    const { title, body, tags } = req.body;
    res.status(201).json(notes.createNote(title, body, tags));
});

// Изменение заметки. id передаётся в адресе
app.put("/api/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ error: "Некорректный id заметки" });
    }
    const error = checkNote(req.body);
    if (error) {
        return res.status(400).json({ error });
    }
    const { title, body, tags } = req.body;
    const note = notes.updateNote(id, title, body, tags);
    if (!note) {
        return res.status(404).json({ error: "Заметка не найдена" });
    }
    res.json(note);
});

// Удаление заметки
app.delete("/api/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ error: "Некорректный id заметки" });
    }
    if (!notes.deleteNote(id)) {
        return res.status(404).json({ error: "Заметка не найдена" });
    }
    res.json({ message: "Заметка удалена" });
});

// Отдаём CSS, JavaScript, изображения и файлы PWA из папки «Сайт»
app.use(express.static(publicFolder));

// Ошибка в JSON запроса или при обращении к базе
app.use((error, req, res, next) => {
    if (error.status === 400) {
        return res.status(400).json({ error: "Некорректный JSON запроса" });
    }
    console.error(error);
    res.status(500).json({ error: "Не удалось выполнить запрос" });
});

app.listen(port, () => {
    console.log("Сервер запущен: http://localhost:" + port);
});
