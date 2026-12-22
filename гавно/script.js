// ---------- Хранилище ----------
const db = {
  books: JSON.parse(localStorage.getItem('books') || '[]'),
  readers: JSON.parse(localStorage.getItem('readers') || '[]'),
  loans: JSON.parse(localStorage.getItem('loans') || '[]')
};

// Совместимость со старой версией данных
db.loans.forEach(l => {
  if (l.qty == null) l.qty = 1;
  if (l.returnedQty == null) l.returnedQty = l.returned ? l.qty : 0;
  if (l.writeoff == null) l.writeoff = false;
});

const save = () => {
  localStorage.setItem('books', JSON.stringify(db.books));
  localStorage.setItem('readers', JSON.stringify(db.readers));
  localStorage.setItem('loans', JSON.stringify(db.loans));
};

const nextId = arr => arr.reduce((m, r) => Math.max(m, r.id), 0) + 1;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- Вкладки ----------
document.querySelectorAll('nav button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('nav button, .tab').forEach(el => el.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

// ---------- Расчёты ----------
const remaining = l => l.qty - l.returnedQty;
const isActive = l => remaining(l) > 0 && !l.writeoff;
const issuedCount = bookId =>
  db.loans.filter(l => l.book === bookId && isActive(l)).reduce((s, l) => s + remaining(l), 0);
const onShelf = book => book.copies - issuedCount(book.id);
const money = n => n.toLocaleString('ru-RU', {minimumFractionDigits: 2}) + ' руб.';
const fmt = d => d ? new Date(d).toLocaleDateString('ru-RU') : '—';

// ---------- Книги ----------
function bookOptions() {
  return db.books.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('');
}

function renderBooks() {
  const tbody = document.querySelector('#booksTable tbody');
  tbody.innerHTML = db.books.map(b => `
    <tr>
      <td>${b.id}</td><td>${esc(b.author)}</td><td>${esc(b.title)}</td>
      <td>${b.year}</td><td>${b.price}</td><td>${b.copies}</td>
      <td>${onShelf(b)}</td><td>${esc(b.annotation)}</td>
      <td><button class="del" onclick="delBook(${b.id})">Удалить</button></td>
    </tr>`).join('');
  fillReaderSelects();
  updateIssueLineOptions();
}

document.getElementById('bookForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  db.books.push({
    id: nextId(db.books),
    author: f.get('author'), title: f.get('title'),
    year: +f.get('year'), price: +f.get('price'),
    copies: +f.get('copies'), annotation: f.get('annotation')
  });
  save(); e.target.reset(); renderAll();
});

function delBook(id) {
  db.books = db.books.filter(b => b.id !== id);
  db.loans = db.loans.filter(l => l.book !== id);
  save(); renderAll();
}

// ---------- Читатели ----------
function renderReaders() {
  const tbody = document.querySelector('#readersTable tbody');
  tbody.innerHTML = db.readers.map(r => `
    <tr>
      <td>${esc(r.ticket)}</td><td>${esc(r.fio)}</td><td>${esc(r.address)}</td><td>${esc(r.phone)}</td>
      <td><button class="del" onclick="delReader(${r.id})">Удалить</button></td>
    </tr>`).join('');
  fillReaderSelects();
}

document.getElementById('readerForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  db.readers.push({
    id: nextId(db.readers),
    ticket: f.get('ticket'), fio: f.get('fio'),
    address: f.get('address'), phone: f.get('phone')
  });
  save(); e.target.reset(); renderAll();
});

function delReader(id) {
  db.loans = db.loans.filter(l => l.reader !== id);
  db.readers = db.readers.filter(r => r.id !== id);
  save(); renderAll();
}

function fillReaderSelects() {
  const opts = db.readers.map(r => `<option value="${r.id}">${esc(r.fio)}</option>`).join('');
  const placeholder = '<option value="">— выберите читателя —</option>';

  const issue = document.getElementById('issueReader');
  const ret = document.getElementById('returnReader');
  const issueVal = issue.value;
  const retVal = ret.value;

  issue.innerHTML = placeholder + opts;
  ret.innerHTML = placeholder + opts;

  if ([...issue.options].some(o => o.value === issueVal)) issue.value = issueVal;
  if ([...ret.options].some(o => o.value === retVal)) ret.value = retVal;

  renderReturnList();
}

// ---------- Выдача ----------
function updateIssueLineOptions() {
  document.querySelectorAll('.line-book').forEach(sel => {
    const val = sel.value;
    sel.innerHTML = bookOptions();
    if ([...sel.options].some(o => o.value === val)) sel.value = val;
  });
}

function addIssueLine() {
  const div = document.createElement('div');
  div.className = 'issue-line';
  div.innerHTML = `
    <select class="line-book">${bookOptions()}</select>
    <input type="number" class="line-qty" min="1" value="1" title="Количество экземпляров">
    <button type="button" class="del remove-line">×</button>`;
  div.querySelector('.remove-line').addEventListener('click', () => div.remove());
  document.getElementById('issueLines').appendChild(div);
}

document.getElementById('addIssueLine').addEventListener('click', addIssueLine);

document.getElementById('issueForm').addEventListener('submit', e => {
  e.preventDefault();

  const reader = +document.getElementById('issueReader').value;
  const issued = document.getElementById('issueDate').value;
  const rows = [...document.querySelectorAll('.issue-line')];

  if (!reader || !issued) return alert('Выберите читателя и дату выдачи.');
  if (!rows.length) return alert('Добавьте хотя бы одну книгу.');

  const lines = rows.map(row => ({
    book: +row.querySelector('.line-book').value,
    qty: +row.querySelector('.line-qty').value
  }));

  for (const line of lines) {
    if (!line.book || !line.qty || line.qty < 1) {
      return alert('Проверьте книгу и количество экземпляров.');
    }
  }

  // Проверка остатка с учётом нескольких строк на одну книгу
  const requested = {};
  for (const line of lines) {
    requested[line.book] = (requested[line.book] || 0) + line.qty;
  }
  for (const bookId of Object.keys(requested)) {
    const book = db.books.find(b => b.id === +bookId);
    if (!book || requested[bookId] > onShelf(book)) {
      return alert(`Недостаточно экземпляров книги «${book?.title ?? '?'}». На полках: ${book ? onShelf(book) : 0}.`);
    }
  }

  lines.forEach(line => {
    db.loans.push({
      id: nextId(db.loans),
      book: line.book,
      reader,
      qty: line.qty,
      issued,
      returned: null,
      returnedQty: 0,
      writeoff: false
    });
  });

  save();
  document.getElementById('issueLines').innerHTML = '';
  renderAll();
});

// ---------- Сдача ----------
function renderReturnList() {
  const box = document.getElementById('returnList');
  const reader = +document.getElementById('returnReader').value;
  if (!reader) { box.innerHTML = '<p>Выберите читателя.</p>'; return; }

  const loans = db.loans.filter(l => l.reader === reader && isActive(l));
  if (!loans.length) { box.innerHTML = '<p>У этого читателя нет книг на руках.</p>'; return; }

  box.innerHTML = loans.map(l => {
    const b = db.books.find(x => x.id === l.book);
    return `<div class="return-row">
      <label>
        <input type="checkbox" class="return-check" data-id="${l.id}">
        ${esc(b?.title)} — выдана ${fmt(l.issued)}
      </label>
      <span>Осталось: ${remaining(l)} из ${l.qty}</span>
      <input type="number" class="return-qty" data-id="${l.id}" min="1" max="${remaining(l)}" value="${remaining(l)}">
    </div>`;
  }).join('');
}

document.getElementById('returnReader').addEventListener('change', renderReturnList);

document.getElementById('returnSelected').addEventListener('click', () => {
  const date = document.getElementById('returnDate').value;
  if (!date) return alert('Укажите дату сдачи.');

  const checked = [...document.querySelectorAll('.return-check:checked')];
  if (!checked.length) return alert('Отметьте книги для сдачи.');

  for (const check of checked) {
    const id = +check.dataset.id;
    const loan = db.loans.find(l => l.id === id);
    if (!loan) continue;

    const input = document.querySelector(`.return-qty[data-id="${id}"]`);
    const qty = +input.value;

    if (!qty || qty < 1 || qty > remaining(loan)) {
      return alert(`Некорректное количество для книги «${db.books.find(b => b.id === loan.book)?.title}».`);
    }

    loan.returnedQty += qty;
    if (loan.returnedQty >= loan.qty) loan.returned = date;
  }

  save(); renderAll();
});

// ---------- История ----------
function loanStatus(l) {
  if (l.writeoff) return 'Списана';
  if (remaining(l) <= 0) return 'Сдана';
  const days = (Date.now() - new Date(l.issued)) / 86400000;
  return days > 120 ? '<span class="overdue">Задолженность</span>' : 'На руках';
}

function renderHistory() {
  const tbody = document.querySelector('#historyTable tbody');
  tbody.innerHTML = db.loans.map(l => {
    const b = db.books.find(x => x.id === l.book) || {};
    const r = db.readers.find(x => x.id === l.reader) || {};
    return `<tr>
      <td>${l.id}</td><td>${esc(b.title)}</td><td>${esc(r.fio)}</td>
      <td>${l.qty}</td><td>${fmt(l.issued)}</td><td>${fmt(l.returned)}</td>
      <td>${remaining(l)}</td><td>${loanStatus(l)}</td>
      <td>${isActive(l) ? `<button class="del" onclick="writeOff(${l.id})">Списать</button>` : ''}</td>
    </tr>`;
  }).join('');
}

function writeOff(id) {
  const loan = db.loans.find(l => l.id === id);
  if (loan && confirm('Отметить книгу как выбывшую?')) {
    loan.writeoff = true;
    save(); renderAll();
  }
}

// ---------- Выборки в модальном окне ----------
let currentQuery = null;
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalForm = document.getElementById('modalForm');

const queryConfig = {
  q1: {
    title: 'Книга с наибольшим числом экземпляров на полках',
    fields: [
      { name: 'top', label: 'Сколько книг показать', type: 'number', value: 1, min: 1 }
    ],
    run(p) {
      if (!db.books.length) return 'Нет книг.';
      const top = Math.max(1, +p.top || 1);
      const sorted = [...db.books].sort((a, b) => onShelf(b) - onShelf(a)).slice(0, top);
      return sorted.map((b, i) =>
        `<div>${i + 1}. <b>${esc(b.title)}</b> (${esc(b.author)}) — на полках ${onShelf(b)} из ${b.copies} экз.</div>`
      ).join('');
    }
  },

  q2: {
    title: 'Читатели с задолженностью более N месяцев',
    fields: [
      { name: 'months', label: 'Порог задолженности, месяцев', type: 'number', value: 4, min: 1 }
    ],
    run(p) {
      const months = Math.max(1, +p.months || 4);
      const limit = new Date();
      limit.setMonth(limit.getMonth() - months);

      const debtors = db.loans.filter(l =>
        isActive(l) && new Date(l.issued) < limit
      );

      if (!debtors.length) return 'Таких читателей нет.';

      const byReader = {};
      debtors.forEach(l => {
        byReader[l.reader] = byReader[l.reader] || [];
        byReader[l.reader].push(l);
      });

      return Object.entries(byReader).map(([readerId, loans]) => {
        const r = db.readers.find(x => x.id === +readerId);
        const titles = loans.map(l => {
          const b = db.books.find(x => x.id === l.book);
          return `${esc(b?.title)} (${remaining(l)} экз., с ${fmt(l.issued)})`;
        }).join('; ');
        return `<div><b>${esc(r?.fio)}</b> (билет ${esc(r?.ticket)}): ${titles}</div>`;
      }).join('');
    }
  },

  q3: {
    title: 'Самая популярная книга за период',
    fields: [
      { name: 'from', label: 'Начало периода', type: 'date', value: '2025-03-01' },
      { name: 'to', label: 'Конец периода', type: 'date', value: '2025-05-31' },
      { name: 'top', label: 'Сколько книг показать', type: 'number', value: 1, min: 1 }
    ],
    run(p) {
      const from = new Date(p.from);
      const to = new Date(p.to);
      to.setHours(23, 59, 59);

      const counts = {};
      db.loans.forEach(l => {
        const d = new Date(l.issued);
        if (d >= from && d <= to) {
          counts[l.book] = (counts[l.book] || 0) + l.qty;
        }
      });

      const ids = Object.keys(counts);
      if (!ids.length) return 'За этот период выдач не было.';

      const top = Math.max(1, +p.top || 1);
      const sorted = ids.sort((a, b) => counts[b] - counts[a]).slice(0, top);

      return sorted.map((id, i) => {
        const b = db.books.find(x => x.id === +id);
        return `<div>${i + 1}. <b>${esc(b?.title)}</b> (${esc(b?.author)}) — ${counts[id]} экз. за период</div>`;
      }).join('');
    }
  },

  q4: {
    title: 'Читатели с книгами на сумму более N руб.',
    fields: [
      { name: 'amount', label: 'Минимальная сумма, руб.', type: 'number', value: 1000, min: 0 }
    ],
    run(p) {
      const threshold = +p.amount || 1000;
      const sums = {};

      db.loans.filter(l => isActive(l)).forEach(l => {
        const price = db.books.find(b => b.id === l.book)?.price || 0;
        sums[l.reader] = (sums[l.reader] || 0) + price * remaining(l);
      });

      const rows = Object.entries(sums)
        .filter(([, sum]) => sum > threshold)
        .sort((a, b) => b[1] - a[1]);

      if (!rows.length) return 'Таких читателей нет.';

      return rows.map(([readerId, sum]) => {
        const r = db.readers.find(x => x.id === +readerId);
        return `<div><b>${esc(r?.fio)}</b> (билет ${esc(r?.ticket)}): ${money(sum)}</div>`;
      }).join('');
    }
  }
};

function openModal(key) {
  currentQuery = key;
  const cfg = queryConfig[key];
  modalTitle.textContent = cfg.title;
  modalForm.innerHTML = cfg.fields.map(f => `
    <label>${f.label}
      <input name="${f.name}" type="${f.type}" value="${f.value}"
        ${f.min != null ? `min="${f.min}"` : ''} required>
    </label>`).join('');
  modal.classList.remove('hidden');
}

function closeModal() {
  modal.classList.add('hidden');
  currentQuery = null;
}

document.querySelectorAll('[data-query]').forEach(btn => {
  btn.addEventListener('click', () => openModal(btn.dataset.query));
});

document.getElementById('modalCancel').addEventListener('click', closeModal);

modalForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!currentQuery) return;
  const params = Object.fromEntries(new FormData(modalForm));
  document.getElementById(currentQuery).innerHTML = queryConfig[currentQuery].run(params);
  closeModal();
});

// ---------- Общий рендер ----------
function renderAll() {
  renderBooks();
  renderReaders();
  renderHistory();
  renderReturnList();
}

// ---------- Старт ----------
document.getElementById('issueDate').value = new Date().toISOString().slice(0, 10);
document.getElementById('returnDate').value = new Date().toISOString().slice(0, 10);
renderAll();