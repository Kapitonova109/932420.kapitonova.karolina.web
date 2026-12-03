// Поиск формы, списка и фильтра
const noteForm = document.getElementById("note-form");
const noteTitle = document.getElementById("note-title");
const noteBody = document.getElementById("note-body");
const noteTags = document.getElementById("note-tags");
const noteSave = document.getElementById("note-save");
const noteCancel = document.getElementById("note-cancel");
const noteList = document.getElementById("note-list");
const noteMessage = document.getElementById("note-message");
const noteFilter = document.getElementById("note-filter");
const filterTag = document.getElementById("filter-tag");
const notesShowAll = document.getElementById("notes-show-all");
// null означает добавление новой заметки, число означает редактирование по id
let editingId = null;

// Запрос к серверу и проверка ответа
async function requestNotes(url, options) {
    let response;
    try {
        response = await fetch(url, options);
    } catch (error) {
        throw new Error("Сервер недоступен. Для работы с заметками запустите сервер.");
    }
    // Читаем ответ сервера. При ошибке передаём его сообщение в catch
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error);
    }
    return data;
}

// Возвращаем форму в режим добавления
function resetNoteForm() {
    editingId = null;
    noteForm.reset();
    noteSave.textContent = "Добавить заметку";
    noteCancel.hidden = true;
    noteMessage.textContent = "";
}

// Переносим выбранную заметку в форму для редактирования
function editNote(note) {
    editingId = note.id;
    noteTitle.value = note.title;
    noteBody.value = note.body;
    // Массив тегов показываем в поле одной строкой через запятую
    noteTags.value = note.tags.join(", ");
    noteSave.textContent = "Сохранить изменения";
    noteCancel.hidden = false;
    noteMessage.textContent = "Измените поля и нажмите «Сохранить изменения».";
    noteTitle.focus();
}

// Карточка заметки с двумя действиями
function createNoteCard(note) {
    const card = document.createElement("article");
    card.className = "note-card";

    const title = document.createElement("h3");
    title.textContent = note.title;
    card.appendChild(title);

    const body = document.createElement("p");
    body.className = "note-body";
    body.textContent = note.body;
    card.appendChild(body);

    const tags = document.createElement("p");
    tags.textContent = "Теги: " + (note.tags.length ? note.tags.join(", ") : "нет");
    card.appendChild(tags);

    const actions = document.createElement("div");
    actions.className = "note-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Изменить";
    // Передаём данные именно той заметки, на которой нажали кнопку
    editButton.addEventListener("click", function () { editNote(note); });
    actions.appendChild(editButton);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "note-delete";
    deleteButton.textContent = "Удалить";
    deleteButton.addEventListener("click", function () { removeNote(note.id); });
    actions.appendChild(deleteButton);
    card.appendChild(actions);
    return card;
}

// Чтение заметок с учётом фильтра по тегу
async function loadNotes() {
    const tag = filterTag.value.trim();
    // Без тега запрашиваем все заметки, с тегом добавляем его в адрес запроса
    const url = tag ? "/api/notes?tag=" + encodeURIComponent(tag) : "/api/notes";
    const notes = await requestNotes(url);
    // Заменяем старые карточки свежими данными с сервера
    noteList.textContent = "";
    if (notes.length === 0) {
        noteList.textContent = "Заметки не найдены.";
    }
    for (const note of notes) {
        noteList.appendChild(createNoteCard(note));
    }
}

// Добавление или сохранение изменённой заметки
async function saveNote(event) {
    // Сохраняем через запрос к серверу, без перезагрузки страницы
    event.preventDefault();
    // Делим строку тегов по запятым, убираем пробелы и пустые значения
    const tags = noteTags.value.split(",").map(tag => tag.trim()).filter(tag => tag !== "");
    const data = { title: noteTitle.value, body: noteBody.value, tags };
    // POST создаёт запись, PUT изменяет запись с указанным id
    const url = editingId === null ? "/api/notes" : "/api/notes/" + editingId;
    const method = editingId === null ? "POST" : "PUT";

    try {
        await requestNotes(url, {
            method,
            headers: { "Content-Type": "application/json" },
            // Передаём поля заметки в формате JSON
            body: JSON.stringify(data)
        });
        resetNoteForm();
        await loadNotes();
        noteMessage.textContent = "Заметка сохранена.";
    } catch (error) {
        noteMessage.textContent = error.message;
    }
}

// Удаление записи из базы и обновление списка
async function removeNote(id) {
    try {
        await requestNotes("/api/notes/" + id, { method: "DELETE" });
        // Если удалили редактируемую заметку, очищаем и её форму
        if (editingId === id) {
            resetNoteForm();
        }
        await loadNotes();
        noteMessage.textContent = "Заметка удалена.";
    } catch (error) {
        noteMessage.textContent = error.message;
    }
}

// Подключение действий после проверки элементов
if (noteForm && noteTitle && noteBody && noteTags && noteSave && noteCancel &&
    noteList && noteMessage && noteFilter && filterTag && notesShowAll) {
    noteForm.addEventListener("submit", saveNote);
    noteCancel.addEventListener("click", resetNoteForm);
    noteFilter.addEventListener("submit", async function (event) {
        event.preventDefault();
        try {
            await loadNotes();
            noteMessage.textContent = "";
        } catch (error) {
            noteMessage.textContent = error.message;
        }
    });
    notesShowAll.addEventListener("click", async function () {
        // Очищаем фильтр, чтобы снова получить весь список
        filterTag.value = "";
        try {
            await loadNotes();
            noteMessage.textContent = "";
        } catch (error) {
            noteMessage.textContent = error.message;
        }
    });
    // При открытии страницы сразу показываем сохранённые заметки
    loadNotes().catch(function (error) { noteMessage.textContent = error.message; });
} else {
    console.error("Не найдены элементы заметок.");
}
