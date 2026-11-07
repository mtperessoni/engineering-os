const state = { books: [], filter: 'all' };

const booksList = document.getElementById('books');
const loansList = document.getElementById('loans');
const loansEmpty = document.getElementById('loans-empty');
const filterSelect = document.getElementById('filter');

function visibleBooks() {
  if (state.filter === 'available') return state.books.filter((b) => b.copies > 0);
  return state.books;
}

function renderBooks() {
  booksList.replaceChildren(...visibleBooks().map((b) => {
    const li = document.createElement('li');
    li.dataset.bookId = String(b.id);
    const title = document.createElement('strong');
    title.textContent = b.title;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `${b.author} · ${b.copies - b.onLoan} of ${b.copies} available`;
    li.append(title, meta);
    return li;
  }));
}

function renderLoans(loans) {
  loansList.replaceChildren(...loans.map((l) => {
    const li = document.createElement('li');
    li.textContent = `${l.title} · ${l.member} · due ${l.due}`;
    return li;
  }));
  loansEmpty.hidden = loans.length > 0;
}

async function loadBooks() {
  const res = await fetch('/api/books');
  state.books = await res.json();
  renderBooks();
}

async function loadLoans() {
  const res = await fetch('/api/loans');
  const loans = res.ok ? await res.json() : [];
  renderLoans(loans);
}

filterSelect.addEventListener('change', () => {
  state.filter = filterSelect.value;
  renderBooks();
});

loadBooks();
loadLoans();
