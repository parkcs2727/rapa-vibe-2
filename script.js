const STORAGE_KEY = "pastelTodoCalendar.v2";
    const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
    let todos = loadTodos();
    let viewType = "week";
    let displayMode = "calendar";
    let cursor = new Date();

    const $ = (id) => document.getElementById(id);
    const els = {
      currentTitle: $("currentTitle"), calendarView: $("calendarView"), tableView: $("tableView"),
      todoDate: $("todoDate"), todoText: $("todoText"), addTodo: $("addTodo"),
      prevBtn: $("prevBtn"), nextBtn: $("nextBtn"), todayBtn: $("todayBtn"),
      weekBtn: $("weekBtn"), monthBtn: $("monthBtn"), calendarModeBtn: $("calendarModeBtn"), tableModeBtn: $("tableModeBtn"),
      exportStart: $("exportStart"), exportEnd: $("exportEnd"), exportExcel: $("exportExcel"), exportStatus: $("exportStatus"),
      excelFile: $("excelFile"), importExcel: $("importExcel"), importStatus: $("importStatus"), clearAll: $("clearAll")
    };

    function pad(n) { return String(n).padStart(2, "0"); }
    function toKey(date) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
    function fromKey(key) { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); }
    function addDays(date, days) { const d = new Date(date); d.setDate(d.getDate() + days); return d; }
    function escapeHtml(text) { return String(text).replace(/[&<>'"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[ch])); }
    function loadTodos() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; } }
    function saveTodos() { localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); }
    function dayLabel(key) { const d = fromKey(key); return weekdays[d.getDay()]; }

    function getWeekDates(base) {
      const start = addDays(base, -base.getDay());
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }

    function getMonthDates(base) {
      const first = new Date(base.getFullYear(), base.getMonth(), 1);
      const start = addDays(first, -first.getDay());
      return Array.from({ length: 42 }, (_, i) => addDays(start, i));
    }

    function getVisibleDates() { return viewType === "week" ? getWeekDates(cursor) : getMonthDates(cursor); }

    function setDefaultDates() {
      const today = toKey(new Date());
      els.todoDate.value = today;
      const week = getWeekDates(new Date());
      els.exportStart.value = toKey(week[0]);
      els.exportEnd.value = toKey(week[6]);
    }

    function render() {
      const dates = getVisibleDates();
      const start = dates[0];
      const end = dates[dates.length - 1];
      els.currentTitle.textContent = viewType === "week"
        ? `${toKey(start)} ~ ${toKey(end)}`
        : `${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월`;

      els.weekBtn.classList.toggle("active", viewType === "week");
      els.monthBtn.classList.toggle("active", viewType === "month");
      els.calendarModeBtn.classList.toggle("active", displayMode === "calendar");
      els.tableModeBtn.classList.toggle("active", displayMode === "table");
      els.calendarView.style.display = displayMode === "calendar" ? "block" : "none";
      els.tableView.style.display = displayMode === "table" ? "block" : "none";
      renderCalendar(dates);
      renderTable(dates);
    }

    function renderCalendar(dates) {
      const todayKey = toKey(new Date());
      let html = "";
      if (viewType === "month") html += weekdays.map(w => `<div class="weekday">${w}</div>`).join("");
      html += dates.map(date => {
        const key = toKey(date);
        const items = todos[key] || [];
        const isOther = viewType === "month" && date.getMonth() !== cursor.getMonth();
        return `<article class="day-card ${isOther ? "other-month" : ""} ${key === todayKey ? "today" : ""}">
          <div class="day-head"><span class="date-pill">${date.getMonth() + 1}/${date.getDate()} (${weekdays[date.getDay()]})</span><span class="count">${items.length}개</span></div>
          <ul class="todo-list">${items.map((item, idx) => todoHtml(key, item, idx)).join("") || `<li class="empty-cell">등록된 Todo가 없습니다.</li>`}</ul>
        </article>`;
      }).join("");
      els.calendarView.innerHTML = `<div class="calendar-grid ${viewType === "week" ? "week-grid" : "month-grid"}">${html}</div>`;
      bindTodoEvents(els.calendarView);
    }

    function todoHtml(key, item, idx) {
      return `<li class="todo-item ${item.done ? "done" : ""}">
        <input type="checkbox" data-action="toggle" data-date="${key}" data-index="${idx}" ${item.done ? "checked" : ""} aria-label="완료 체크" />
        <span>${escapeHtml(item.text)}</span>
        <button class="delete-btn" type="button" data-action="delete" data-date="${key}" data-index="${idx}" aria-label="삭제">×</button>
      </li>`;
    }

    function renderTable(dates) {
      const rows = dates.map(date => {
        const key = toKey(date);
        const items = todos[key] || [];
        const todoCell = items.length ? items.map((item, idx) => `
          <div class="table-todo-row ${item.done ? "done" : ""}">
            <input type="checkbox" data-action="toggle" data-date="${key}" data-index="${idx}" ${item.done ? "checked" : ""} aria-label="완료 체크" />
            <span>${escapeHtml(item.text)}</span>
            <button class="delete-btn" type="button" data-action="delete" data-date="${key}" data-index="${idx}" aria-label="삭제">×</button>
          </div>`).join("") : `<span class="empty-cell">등록된 Todo가 없습니다.</span>`;
        const doneCount = items.filter(i => i.done).length;
        return `<tr><td>${key}</td><td>${dayLabel(key)}</td><td>${items.length}</td><td>${doneCount}</td><td>${todoCell}</td></tr>`;
      }).join("");
      els.tableView.innerHTML = `<div class="table-wrap"><table>
        <thead><tr><th>날짜</th><th>요일</th><th>전체</th><th>완료</th><th>Todo</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
      bindTodoEvents(els.tableView);
    }

    function bindTodoEvents(root) {
      root.querySelectorAll('[data-action="toggle"]').forEach(el => el.addEventListener("change", (e) => {
        const { date, index } = e.target.dataset;
        todos[date][Number(index)].done = e.target.checked;
        saveTodos(); render();
      }));
      root.querySelectorAll('[data-action="delete"]').forEach(el => el.addEventListener("click", (e) => {
        const { date, index } = e.currentTarget.dataset;
        todos[date].splice(Number(index), 1);
        if (!todos[date].length) delete todos[date];
        saveTodos(); render();
      }));
    }

    function addTodo() {
      const key = els.todoDate.value;
      const text = els.todoText.value.trim();
      if (!key || !text) return;
      todos[key] = todos[key] || [];
      todos[key].push({ text, done: false, createdAt: new Date().toISOString() });
      els.todoText.value = "";
      saveTodos(); render();
    }

    function getRowsInRange(startKey, endKey) {
      const start = fromKey(startKey);
      const end = fromKey(endKey);
      const rows = [];
      for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
        const key = toKey(d);
        const items = todos[key] || [];
        if (items.length === 0) rows.push({ Date: key, Day: dayLabel(key), Todo: "", Done: "" });
        items.forEach(item => rows.push({ Date: key, Day: dayLabel(key), Todo: item.text, Done: item.done ? "TRUE" : "FALSE" }));
      }
      return rows;
    }

    function exportExcel() {
      const start = els.exportStart.value;
      const end = els.exportEnd.value;
      if (!start || !end || start > end) { els.exportStatus.textContent = "기간을 올바르게 선택하세요."; return; }
      if (typeof XLSX === "undefined") { els.exportStatus.textContent = "엑셀 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요."; return; }
      const rows = getRowsInRange(start, end);
      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 12 }, { wch: 8 }, { wch: 44 }, { wch: 8 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Todos");
      XLSX.writeFile(wb, `todos_${start}_${end}.xlsx`);
      els.exportStatus.textContent = `${rows.length}행을 엑셀로 저장했습니다.`;
    }

    function normalizeDate(value) {
      if (value instanceof Date) return toKey(value);
      if (typeof value === "number") {
        const parsed = XLSX.SSF.parse_date_code(value);
        if (parsed) return `${parsed.y}-${pad(parsed.m)}-${pad(parsed.d)}`;
      }
      const text = String(value || "").trim().replaceAll(".", "-").replaceAll("/", "-");
      const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      return match ? `${match[1]}-${pad(match[2])}-${pad(match[3])}` : "";
    }

    function parseDone(value) {
      const text = String(value || "").trim().toLowerCase();
      return ["true", "y", "yes", "1", "완료", "done", "o", "v"].includes(text);
    }

    function importExcel() {
      const file = els.excelFile.files[0];
      if (!file) { els.importStatus.textContent = "업로드할 엑셀 파일을 선택하세요."; return; }
      if (typeof XLSX === "undefined") { els.importStatus.textContent = "엑셀 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요."; return; }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: "array", cellDates: true });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
          const next = {};
          rows.forEach(row => {
            const key = normalizeDate(row.Date || row.date || row["날짜"]);
            const text = String(row.Todo || row.todo || row["할일"] || row["할 일"] || "").trim();
            if (!key || !text) return;
            next[key] = next[key] || [];
            next[key].push({ text, done: parseDone(row.Done || row.done || row["완료"]), createdAt: new Date().toISOString() });
          });
          todos = next;
          saveTodos();
          render();
          const count = Object.values(todos).reduce((sum, arr) => sum + arr.length, 0);
          els.importStatus.textContent = `${Object.keys(todos).length}개 날짜, ${count}개 Todo로 갱신했습니다.`;
        } catch (err) {
          els.importStatus.textContent = "파일을 읽는 중 오류가 발생했습니다. Date, Todo, Done 컬럼을 확인하세요.";
        }
      };
      reader.readAsArrayBuffer(file);
    }

    els.addTodo.addEventListener("click", addTodo);
    els.todoText.addEventListener("keydown", e => { if (e.key === "Enter") addTodo(); });
    els.prevBtn.addEventListener("click", () => { cursor = viewType === "week" ? addDays(cursor, -7) : new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1); render(); });
    els.nextBtn.addEventListener("click", () => { cursor = viewType === "week" ? addDays(cursor, 7) : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1); render(); });
    els.todayBtn.addEventListener("click", () => { cursor = new Date(); els.todoDate.value = toKey(cursor); render(); });
    els.weekBtn.addEventListener("click", () => { viewType = "week"; render(); });
    els.monthBtn.addEventListener("click", () => { viewType = "month"; render(); });
    els.calendarModeBtn.addEventListener("click", () => { displayMode = "calendar"; render(); });
    els.tableModeBtn.addEventListener("click", () => { displayMode = "table"; render(); });
    els.exportExcel.addEventListener("click", exportExcel);
    els.importExcel.addEventListener("click", importExcel);
    els.clearAll.addEventListener("click", () => { if (confirm("모든 Todo를 삭제할까요?")) { todos = {}; saveTodos(); render(); } });

    setDefaultDates();
    render();