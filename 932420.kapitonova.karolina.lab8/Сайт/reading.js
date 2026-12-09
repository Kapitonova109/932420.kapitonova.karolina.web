// Получение элементов страницы
const period = document.getElementById("period");
const referenceDate = document.getElementById("reference-date");
const dialog = document.getElementById("log-dialog");
const form = document.getElementById("log-form");
const message = document.getElementById("message");
let currentLogs = [];
let books = [];
let editingId = null;

// Получаем местную дату, чтобы часовой пояс не менял выбранный день
function dateText(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function displayDate(value) {
    return new Date(value + "T12:00:00").toLocaleDateString("ru-RU");
}

// Неделя начинается с понедельника, месяц с первого числа
function getRange() {
    const start = new Date(referenceDate.value + "T12:00:00");
    let end;
    if (period.value === "week") {
        start.setDate(start.getDate() - (start.getDay() + 6) % 7);
        end = new Date(start);
        end.setDate(end.getDate() + 6);
    } else {
        start.setDate(1);
        end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 12);
    }
    return { start, end };
}

// Общая отправка запроса и чтение сообщения об ошибке сервера
async function request(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Не удалось выполнить запрос");
    return data;
}

// Текст пользователя добавляется через textContent, а не как HTML
function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}

// Загрузка записей и сводной статистики за выбранный период
async function loadLogs() {
    if (!referenceDate.value || !referenceDate.validity.valid) return;
    const range = getRange();
    // Пока загружаются данные, не меняем выбранный период
    period.disabled = true;
    referenceDate.disabled = true;
    message.textContent = "Загрузка записей…";
    try {
        const data = await request("/api/reading_logs?start=" + dateText(range.start) + "&end=" + dateText(range.end));
        currentLogs = data.logs;
        books = data.books;
        document.getElementById("period-label").textContent = displayDate(dateText(range.start)) + " — " + displayDate(dateText(range.end));
        document.getElementById("total-pages").textContent = data.total;
        document.getElementById("reading-days").textContent = new Set(currentLogs.map(log => log.date)).size;
        document.getElementById("book-count").textContent = new Set(currentLogs.map(log => log.book_title)).size;
        renderLogs();
        renderCalendar(range);
        renderBooks();
        message.textContent = "";
    } catch (error) {
        message.textContent = "Не удалось обновить данные. Проверьте, что сервер запущен, и повторите выбор периода.";
    } finally {
        period.disabled = false;
        referenceDate.disabled = false;
    }
}

// Карточки записей с кнопками изменения и удаления
function renderLogs() {
    const list = document.getElementById("logs-list");
    list.replaceChildren();
    if (!currentLogs.length) list.append(element("p", "В этом периоде пока нет записей. Добавьте первый день чтения."));
    for (const log of currentLogs) {
        const article = element("article", undefined, "log");
        const time = element("time", displayDate(log.date));
        time.dateTime = log.date;
        article.append(element("h3", log.book_title), time, element("p", "Прочитано: " + log.pages_read + " стр."));
        if (log.notes) article.append(element("p", log.notes));
        const actions = element("div", undefined, "actions");
        const edit = element("button", "Изменить", "secondary");
        const remove = element("button", "Удалить", "secondary");
        edit.type = remove.type = "button";
        edit.setAttribute("aria-label", "Изменить запись: " + log.book_title + ", " + displayDate(log.date));
        remove.setAttribute("aria-label", "Удалить запись: " + log.book_title + ", " + displayDate(log.date));
        edit.addEventListener("click", () => openForm(log));
        remove.addEventListener("click", () => deleteLog(log, remove));
        actions.append(edit, remove);
        article.append(actions);
        list.append(article);
    }
}

// Подсчёт страниц для каждого дня календаря
function renderCalendar(range) {
    const calendar = document.getElementById("calendar");
    calendar.replaceChildren();
    for (const day of ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]) calendar.append(element("div", day, "weekday"));
    const totals = {};
    for (const log of currentLogs) totals[log.date] = (totals[log.date] || 0) + log.pages_read;
    for (let i = 0; i < (range.start.getDay() + 6) % 7; i++) {
        const empty = element("div");
        empty.setAttribute("aria-hidden", "true");
        calendar.append(empty);
    }
    const today = dateText(new Date());
    for (const date = new Date(range.start); date <= range.end; date.setDate(date.getDate() + 1)) {
        const key = dateText(date);
        const pages = totals[key] || 0;
        const cell = element("div", undefined, "day" + (pages ? " read" : "") + (key === today ? " today" : ""));
        cell.setAttribute("aria-label", displayDate(key) + ": " + pages + " страниц");
        cell.append(element("strong", date.getDate()), element("small", pages ? pages + " стр." : "—"));
        calendar.append(cell);
    }
}

// Заполняем прогресс-бары и подсказки ранее добавленных книг
function renderBooks() {
    const list = document.getElementById("books-list");
    const names = document.getElementById("book-names");
    list.replaceChildren();
    names.replaceChildren();
    if (!books.length) list.append(element("p", "Прогресс появится после добавления записи."));
    for (const book of books) {
        const article = element("article", undefined, "book");
        const progress = document.createElement("progress");
        progress.max = book.total_pages;
        progress.value = Math.min(book.pages_read, book.total_pages);
        progress.setAttribute("aria-label", "Прогресс книги " + book.book_title);
        article.append(element("h3", book.book_title), progress,
            element("p", book.pages_read + " из " + book.total_pages + " стр."));
        if (book.pages_read > book.total_pages) article.append(element("p", "Объём книги превышен. Проверьте записи или учтите повторное чтение."));
        list.append(article);
        const option = document.createElement("option");
        option.value = book.book_title;
        names.append(option);
    }
}

// Открываем одну и ту же форму для новой или существующей записи
function openForm(log) {
    form.reset();
    editingId = log ? log.id : null;
    document.getElementById("dialog-title").textContent = log ? "Изменить запись" : "Добавить запись";
    document.getElementById("form-error").textContent = "";
    form.elements.date.value = log ? log.date : referenceDate.value;
    if (log) {
        for (const name of ["book_title", "total_pages", "pages_read", "notes"]) form.elements[name].value = log[name];
    }
    dialog.showModal();
}

// Сохранение формы. Страницы передаём числами, остальные поля текстом
form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const button = document.getElementById("save-log");
    const data = Object.fromEntries(new FormData(form));
    data.pages_read = Number(data.pages_read);
    data.total_pages = Number(data.total_pages);
    button.disabled = true;
    try {
        await request("/api/reading_logs" + (editingId ? "/" + editingId : ""), {
            method: editingId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });
        referenceDate.value = data.date;
        dialog.close();
        await loadLogs();
    } catch (error) {
        document.getElementById("form-error").textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

// Перед удалением уточняем действие, чтобы случайно не потерять запись
async function deleteLog(log, button) {
    if (!confirm("Удалить запись о книге \"" + log.book_title + "\" за " + displayDate(log.date) + "?")) return;
    button.disabled = true;
    try {
        await request("/api/reading_logs/" + log.id, { method: "DELETE" });
        await loadLogs();
        document.getElementById("add-log").focus();
    } catch (error) {
        message.textContent = error.message;
        button.disabled = false;
    }
}

// Для уже известной книги подставляем её объём
form.elements.book_title.addEventListener("change", function () {
    const book = books.find(book => book.book_title === this.value.trim());
    if (book) form.elements.total_pages.value = book.total_pages;
});
document.getElementById("add-log").addEventListener("click", () => openForm());
document.getElementById("cancel-log").addEventListener("click", () => dialog.close());
period.addEventListener("change", loadLogs);
referenceDate.addEventListener("change", loadLogs);

// При первом открытии показываем текущий месяц
referenceDate.value = dateText(new Date());
loadLogs();
