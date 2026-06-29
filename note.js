const NOTE_STORAGE_KEY = "classNoteApp.v1";
let classNotes = loadClassNotes();
let selectedNoteId = null;

const noteEls = {
  date: document.getElementById("noteDate"),
  subject: document.getElementById("noteSubject"),
  title: document.getElementById("noteTitle"),
  content: document.getElementById("noteContent"),
  newBtn: document.getElementById("newNoteBtn"),
  saveBtn: document.getElementById("saveNoteBtn"),
  deleteBtn: document.getElementById("deleteNoteBtn"),
  status: document.getElementById("noteStatus"),
  list: document.getElementById("noteList")
};

function loadClassNotes() {
  try {
    return JSON.parse(localStorage.getItem(NOTE_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveClassNotes() {
  localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(classNotes));
}

function noteTodayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function noteEscapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[ch]));
}

function createNoteId() {
  return `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function clearNoteForm() {
  selectedNoteId = null;
  noteEls.date.value = noteTodayKey();
  noteEls.subject.value = "";
  noteEls.title.value = "";
  noteEls.content.value = "";
  noteEls.status.textContent = "새 필기를 작성할 수 있습니다.";
  renderNoteList();
}

function getNoteFormData() {
  return {
    date: noteEls.date.value,
    subject: noteEls.subject.value.trim(),
    title: noteEls.title.value.trim(),
    content: noteEls.content.value.trim()
  };
}

function saveNote() {
  const data = getNoteFormData();
  if (!data.date || !data.subject || !data.title || !data.content) {
    noteEls.status.textContent = "날짜, 수업명, 제목, 필기 내용을 모두 입력하세요.";
    return;
  }

  if (selectedNoteId) {
    const target = classNotes.find((note) => note.id === selectedNoteId);
    if (target) {
      Object.assign(target, data, { updatedAt: new Date().toISOString() });
      noteEls.status.textContent = "선택한 필기를 수정했습니다.";
    }
  } else {
    selectedNoteId = createNoteId();
    classNotes.push({
      id: selectedNoteId,
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    noteEls.status.textContent = "새 필기를 저장했습니다.";
  }

  saveClassNotes();
  renderNoteList();
}

function openNote(id) {
  const note = classNotes.find((item) => item.id === id);
  if (!note) return;
  selectedNoteId = id;
  noteEls.date.value = note.date;
  noteEls.subject.value = note.subject;
  noteEls.title.value = note.title;
  noteEls.content.value = note.content;
  noteEls.status.textContent = "선택한 필기를 불러왔습니다.";
  renderNoteList();
}

function deleteSelectedNote() {
  if (!selectedNoteId) {
    noteEls.status.textContent = "삭제할 필기를 먼저 선택하세요.";
    return;
  }
  if (!confirm("선택한 필기를 삭제할까요?")) return;
  classNotes = classNotes.filter((note) => note.id !== selectedNoteId);
  saveClassNotes();
  clearNoteForm();
  noteEls.status.textContent = "선택한 필기를 삭제했습니다.";
}

function renderNoteList() {
  const sorted = [...classNotes].sort((a, b) => {
    if (a.date === b.date) return b.updatedAt.localeCompare(a.updatedAt);
    return b.date.localeCompare(a.date);
  });

  if (!sorted.length) {
    noteEls.list.innerHTML = '<tr><td colspan="5" class="empty-cell">저장된 필기가 없습니다.</td></tr>';
    return;
  }

  noteEls.list.innerHTML = sorted.map((note) => {
    const preview = note.content.length > 44 ? `${note.content.slice(0, 44)}...` : note.content;
    const selected = note.id === selectedNoteId ? ' class="table-todo-row done"' : "";
    return `<tr${selected}>
      <td>${noteEscapeHtml(note.date)}</td>
      <td>${noteEscapeHtml(note.subject)}</td>
      <td>${noteEscapeHtml(note.title)}</td>
      <td>${noteEscapeHtml(preview)}</td>
      <td><button type="button" class="ghost" data-note-id="${noteEscapeHtml(note.id)}">열기</button></td>
    </tr>`;
  }).join("");

  noteEls.list.querySelectorAll("[data-note-id]").forEach((button) => {
    button.addEventListener("click", () => openNote(button.dataset.noteId));
  });
}

function initNoteApp() {
  if (!noteEls.date || !noteEls.list) return;
  noteEls.date.value = noteTodayKey();
  noteEls.newBtn.addEventListener("click", clearNoteForm);
  noteEls.saveBtn.addEventListener("click", saveNote);
  noteEls.deleteBtn.addEventListener("click", deleteSelectedNote);
  renderNoteList();
}

initNoteApp();
