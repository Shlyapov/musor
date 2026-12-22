const defaultData = {
    books: [
        { id: 1, author: "Булгаков М.А.", title: "Мастер и Маргарита", year: 2022, price: 750, copies: 10, annotation: "Мистический роман о визите дьявола в Москву." },
        { id: 2, author: "Достоевский Ф.М.", title: "Преступление и наказание", year: 2021, price: 600, copies: 4, annotation: "Социально-психологический роман." },
        { id: 3, author: "Толстой Л.Н.", title: "Война и мир (комплект)", year: 2020, price: 1450, copies: 3, annotation: "Роман-эпопея об эпохе 1812 года." },
        { id: 4, author: "Оруэлл Дж.", title: "1984", year: 2024, price: 550, copies: 15, annotation: "Антиутопия о тоталитарном обществе." }
    ],
    readers: [
        { card: 1001, name: "Смирнов Алексей Петрович", address: "ул. Советская, д. 12, кв. 4", phone: "+7 (911) 234-56-78", retired: false },
        { card: 1002, name: "Кузнецова Елена Викторовна", address: "пр. Октябрьский, д. 45, кв. 19", phone: "+7 (921) 876-54-32", retired: false },
        { card: 1003, name: "Попов Дмитрий Сергеевич", address: "ул. Мира, д. 8", phone: "+7 (905) 111-22-33", retired: false },
        { card: 1004, name: "Волкова Анна Ивановна", address: "ул. Лесная, д. 3", phone: "+7 (999) 555-44-33", retired: true }
    ],
    loans: [
        { id: 1, bookId: 1, card: 1001, issueDate: "2025-03-15", returnDate: "2025-04-02" },
        { id: 2, bookId: 1, card: 1002, issueDate: "2025-04-10", returnDate: "2025-04-28" },
        { id: 3, bookId: 1, card: 1003, issueDate: "2025-05-12", returnDate: "2025-05-29" },
        { id: 4, bookId: 3, card: 1001, issueDate: "2025-09-10", returnDate: null },
        { id: 5, bookId: 1, card: 1002, issueDate: "2026-12-01", returnDate: null },
        { id: 6, bookId: 2, card: 1002, issueDate: "2026-12-05", returnDate: null }
    ]
};

let db = JSON.parse(localStorage.getItem('library_db')) || JSON.parse(JSON.stringify(defaultData));

function saveDB() {
    localStorage.setItem('library_db', JSON.stringify(db));
    renderAll();
}

function resetDemoData() {
    if (confirm("Сбросить базу к исходным данным?")) {
        db = JSON.parse(JSON.stringify(defaultData));
        saveDB();
    }
}

function switchTab(tabId, btn) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    btn.classList.add('active');
}

function getCopiesOnShelf(bookId) {
    const book = db.books.find(b => b.id === bookId);
    if (!book) return 0;
    const issued = db.loans.filter(l => l.bookId === bookId && !l.returnDate).length;
    return book.copies - issued;
}

function addBook(e) {
    e.preventDefault();
    const id = db.books.length ? Math.max(...db.books.map(b => b.id)) + 1 : 1;
    db.books.push({
        id,
        author: document.getElementById('book-author').value,
        title: document.getElementById('book-title').value,
        year: +document.getElementById('book-year').value,
        price: +document.getElementById('book-price').value,
        copies: +document.getElementById('book-copies').value,
        annotation: document.getElementById('book-annotation').value
    });
    e.target.reset();
    saveDB();
}

function addReader(e) {
    e.preventDefault();
    const card = +document.getElementById('reader-card').value;
    if (db.readers.some(r => r.card === card)) return alert("Такой номер билета уже есть!");
    db.readers.push({
        card,
        name: document.getElementById('reader-name').value,
        address: document.getElementById('reader-address').value,
        phone: document.getElementById('reader-phone').value,
        retired: false
    });
    e.target.reset();
    saveDB();
}

function toggleRetire(card) {
    const r = db.readers.find(x => x.card === card);
    if (r) { r.retired = !r.retired; saveDB(); }
}

function addLoan(e) {
    e.preventDefault();
    const card = +document.getElementById('loan-reader').value;
    const bookId = +document.getElementById('loan-book').value;
    const issueDate = document.getElementById('loan-date').value;
    if (getCopiesOnShelf(bookId) <= 0) return alert("Нет свободных экземпляров!");

    const id = db.loans.length ? Math.max(...db.loans.map(l => l.id)) + 1 : 1;
    db.loans.push({ id, bookId, card, issueDate, returnDate: null });
    saveDB();
}

function returnBook(loanId) {
    const loan = db.loans.find(l => l.id === loanId);
    if (loan) {
        loan.returnDate = new Date().toISOString().split('T')[0];
        saveDB();
    }
}

function renderAll() {
    document.getElementById('books-table').innerHTML = db.books.map(b => {
        const shelf = getCopiesOnShelf(b.id);
        return `<tr>
            <td>${b.id}</td><td><b>${b.author}</b></td><td>${b.title}</td>
            <td>${b.year}</td><td>${b.price} ₽</td>
            <td>${b.copies} / <span class="badge ${shelf > 0 ? 'badge-green' : 'badge-red'}">${shelf}</span></td>
            <td>${b.annotation || '—'}</td>
        </tr>`;
    }).join('');

    document.getElementById('readers-table').innerHTML = db.readers.map(r => `<tr>
        <td><b>№ ${r.card}</b></td><td>${r.name}</td><td>${r.address}</td><td>${r.phone}</td>
        <td>${r.retired ? '<span class="badge badge-red">Выбыл</span>' : '<span class="badge badge-green">Активен</span>'}</td>
        <td><button class="btn btn-sm btn-outline" onclick="toggleRetire(${r.card})">${r.retired ? 'Вернуть' : 'Выбыл'}</button></td>
    </tr>`).join('');

    document.getElementById('loan-reader').innerHTML = db.readers.filter(r => !r.retired)
        .map(r => `<option value="${r.card}">№${r.card} — ${r.name}</option>`).join('');

    document.getElementById('loan-book').innerHTML = db.books.filter(b => getCopiesOnShelf(b.id) > 0)
        .map(b => `<option value="${b.id}">${b.author} — «${b.title}» (${getCopiesOnShelf(b.id)} шт.)</option>`).join('');

    document.getElementById('loan-date').value = new Date().toISOString().split('T')[0];

    document.getElementById('loans-table').innerHTML = [...db.loans].reverse().map(l => {
        const r = db.readers.find(x => x.card === l.card) || { name: '?', card: l.card };
        const b = db.books.find(x => x.id === l.bookId) || { title: '?', price: 0 };
        return `<tr>
            <td>${l.id}</td><td>${r.name} (№${r.card})</td><td>«${b.title}»</td><td>${b.price} ₽</td>
            <td>${l.issueDate}</td>
            <td>${l.returnDate ? `<span class="badge badge-green">${l.returnDate}</span>` : '<span class="badge badge-yellow">На руках</span>'}</td>
            <td>${!l.returnDate ? `<button class="btn btn-sm btn-success" onclick="returnBook(${l.id})">Сдать</button>` : 'Сдана'}</td>
        </tr>`;
    }).join('');

    renderQueries();
}

function renderQueries() {
    // 1. Макс. на полках
    const topShelf = [...db.books].map(b => ({ ...b, shelf: getCopiesOnShelf(b.id) })).sort((a, b) => b.shelf - a.shelf)[0];
    document.getElementById('q1-result').innerHTML = topShelf
        ? `<p><b>${topShelf.author} — «${topShelf.title}»</b></p><p>На полках: <span class="badge badge-green">${topShelf.shelf} из ${topShelf.copies} экз.</span></p>`
        : 'Нет данных';

    // 2. Должники > 4 месяцев
    const limitDate = new Date();
    limitDate.setMonth(limitDate.getMonth() - 4);
    const overdue = db.loans.filter(l => !l.returnDate && new Date(l.issueDate) < limitDate);
    document.getElementById('q2-result').innerHTML = overdue.length
        ? `<table><tr><th>Билет</th><th>ФИО</th><th>Книга</th><th>Выдана</th></tr>` + overdue.map(l => {
            const r = db.readers.find(x => x.card === l.card);
            const b = db.books.find(x => x.id === l.bookId);
            return `<tr><td>№${r.card}</td><td>${r.name}</td><td>${b.title}</td><td><span class="badge badge-red">${l.issueDate}</span></td></tr>`;
        }).join('') + `</table>`
        : '<p class="muted">Должников нет.</p>';

    // 3. Популярная весной 2025
    const springCounts = {};
    db.loans.filter(l => l.issueDate >= '2025-03-01' && l.issueDate <= '2025-05-31')
        .forEach(l => springCounts[l.bookId] = (springCounts[l.bookId] || 0) + 1);
    const topSpring = Object.entries(springCounts).sort((a, b) => b[1] - a[1])[0];
    if (topSpring) {
        const b = db.books.find(x => x.id == topSpring[0]);
        document.getElementById('q3-result').innerHTML = `<p><b>${b.author} — «${b.title}»</b></p><p>Выдач весной 2025: <span class="badge badge-green">${topSpring[1]}</span></p>`;
    } else {
        document.getElementById('q3-result').innerHTML = '<p class="muted">Нет выдач за весну 2025.</p>';
    }

    // 4. Сумма книг на руках > 1000 руб.
    const sums = {};
    db.loans.filter(l => !l.returnDate).forEach(l => {
        const b = db.books.find(x => x.id === l.bookId);
        if (b) sums[l.card] = (sums[l.card] || 0) + b.price;
    });
    const debtors = Object.entries(sums).filter(([, sum]) => sum > 1000);
    document.getElementById('q4-result').innerHTML = debtors.length
        ? `<table><tr><th>Билет</th><th>ФИО</th><th>Телефон</th><th>Сумма</th></tr>` + debtors.map(([card, sum]) => {
            const r = db.readers.find(x => x.card == card);
            return `<tr><td>№${r.card}</td><td>${r.name}</td><td>${r.phone}</td><td><span class="badge badge-red">${sum} ₽</span></td></tr>`;
        }).join('') + `</table>`
        : '<p class="muted">Таких читателей нет.</p>';
}

renderAll();
