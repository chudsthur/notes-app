const BASE_URL = "http://notes.iso.lmeier.ch";
const NOTES_ENDPOINT = `${BASE_URL}/api/collections/notes/records`;
const AUTH_URL = `${BASE_URL}/api/collections/users/auth-with-password`;

const form = document.querySelector("#note-form");
const notesList = document.querySelector("#notes-list");
const loginForm = document.querySelector("#login-form");
const logger = document.querySelector("#logger");
const formWrapper = document.querySelector(".form-wrapper")




// ------------------ Login ------------------

// Login-Request
async function login(username, password) {
    const response = await fetch(`${AUTH_URL}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity: username, password })
    });

    if (!response.ok) {
        throw new Error(`Login fehlgeschlagen`);
    }

    return response.json();
}

// Login Formular anzeigen
function showLogin() {
    formWrapper.style.visibility = "hidden";
    form.style.visibility = "hidden";
    notesList.style.display = "none";
    logger.style.display = "";
}

// Inhalt Web-App anzeigen
function showApp() {
    formWrapper.style.visibility = "";
    form.style.visibility = ""
    notesList.style.display = "";
    logger.style.display = "none";
}

// Token speichern
function saveToken(token) {
    localStorage.setItem("authToken", token);
}

// Token holen
function getToken() {
    return localStorage.getItem("authToken");
}

// Token löschen
function clearToken() {
    localStorage.removeItem("authToken");
}

// Login Submit
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.querySelector("#username").value.trim();
    const password = document.querySelector("#password").value.trim();

    const data = await login(username, password);
    saveToken(data.token);

    loginForm.reset();
    await loadNotes();
    showApp();
    
});

// Logout
const logoutButton = document.querySelector("#logout");

logoutButton.addEventListener("click", () => {
    clearToken();
    showLogin();
});




// --------------- Suchen & Filtern -------------------

// State
let allNotes = [];

const state = {
    searchTerm: "",
    status: "all",
    sortBy: "newest"
};

// Textsuche
function applySearch(notes, term) {
    const normalized = term.trim().toLowerCase();

    if (!normalized) loadNotes();

    return notes.filter((note) => {
        const title = note.title.toLowerCase();
        const content = note.content.toLowerCase();
        return title.includes(normalized)
            || content.includes(normalized);
    });
}

// Statusfilter
function applyStatusFilter(notes, status) {
    if (status === "all") return notes;
    if (status === "done")
        return notes.filter((note) => note.done === true);
    return notes.filter((note) => note.done === false);
}

// Sortierung
function applySort(notes, sortBy) {
    const cloned = [...notes];

    if (sortBy === "oldest") {
        return cloned.sort((a, b) =>
            new Date(a.createdAt) - new Date(b.createdAt));
    }

    if (sortBy === "title-asc") {
        return cloned.sort((a, b) => a.title.localeCompare(b.title));
    }

    return cloned.sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt));
}

// Pipeline kombinieren
function getVisibleNotes(notes) {
    let visible = allNotes;
    visible = applySearch(visible, state.searchTerm);
    visible = applyStatusFilter(visible, state.status);
    visible = applySort(visible, state.sortBy);
    return visible;
}

function refreshView() {
    renderNote(getVisibleNotes(allNotes));
}

// Event Textsuche
const searchInput = document.querySelector("#search-input");

searchInput.addEventListener("input", (event) => {
    state.searchTerm = searchInput.value;
    refreshView();
});

// Event Statusfilter
const statusFilter = document.querySelector("#status-filter");

statusFilter.addEventListener("change", (event) => {
    state.status = statusFilter.value;
    refreshView();
});

// Event Sortierung
const sortSelect = document.querySelector("#sort-select");

sortSelect.addEventListener("change", (event) => {
    state.sortBy = sortSelect.value;
    refreshView();
});




// --------------- Notizen -----------------

// Notizen laden
async function loadNotes() {
    try {
    const token = getToken();
    const response = await fetch(NOTES_ENDPOINT, {
        method: "GET",
        headers: { "Content-Type" : "application/json", Authorization: `Bearer ${token}`}
    });

    if (response.status === 401) {
        clearToken();
        showLogin();
        throw new Error("Nicht autorisiert");
    }

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    
    const notes = await response.json();
    renderNote(notes.items);

    } catch(error) {
        console.error("Fehler beim Laden der Notizen: " + response.status);
    }
}

let currentEditId = null;

// Notizen darstellen
function renderNote(notes) {
    const liste = document.getElementById("liste");
    liste.innerHTML = "";

    notes.forEach(note => {
        const li = document.createElement("li");
        li.innerHTML = `
            <div class="note">

                <details>
                    <summary>Edit</summary>
                    <form class="edit-form" data-edit-id="${note.id}">
                        <input id="editTitle" placeholder="Neuer Titel" autocomplete="off" class="editInput" required>
                        <textarea id="editContent" placeholder="Neuer Notizinhalt" class="editContent" required></textarea>
                        <button type="submit">Speichern</button>
                    </form>
                </details>
                <hr/>

                <strong>${note.title}</strong><br>
                <span>${note.content}</span>

                <div class="doneBox">
                    <input type="checkbox" id="doneBox" data-edit-id="${note.id}" />
                    <label>Done</label>
                </div>

                <button data-delete-id="${note.id}" class="del">Löschen</button>

            </div>`;
        liste.appendChild(li);

        // Eventlister Editfunktion
        const editForm = li.querySelector(".edit-form");

        editForm.addEventListener("submit", async (event) => {
            currentEditId = event.target.dataset.editId;
            event.preventDefault();

    	    if (!currentEditId) return;

            const title = editForm.querySelector("#editTitle").value;
            const content = editForm.querySelector("#editContent").value;
	 
            await updateNote(currentEditId, title, content);
            currentEditId = null;
            editForm.reset();
            await loadNotes();
        });

        // Eventlistener Done Checkbox
        const doneCheck = li.querySelector("#doneBox");

        doneCheck.addEventListener("change", async (event) =>{
            currentEditId = event.target.dataset.editId;
            event.preventDefault();

            if (!currentEditId) return;

            const done = doneCheck.value;

            await noteDone(done, currentEditId);
            await loadNotes();
        })
    });
}

// Notizen erstellen (Post)
async function createNote(title, content) {
    try {
    const token = getToken();
    const response = await fetch(NOTES_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
            title: title,
            content: content, 
            user: "k56y7m8ehwhed78"
        })
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return response.json();

    } catch(error) {
        console.error("Fehler beim Createn der Notiz: " + response.status);
    }
}

// Formular absenden
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = form.elements["title"].value;
    const content = form.elements["content"].value;

    await createNote(title, content);
    form.reset();
    await loadNotes();
});

// Notizen Patch
async function updateNote(id, title, content) {
    try {
    const token = getToken();
	const response = await fetch(`${NOTES_ENDPOINT}/${id}`, {
	    method: "PATCH", 
	    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
	    body: JSON.stringify({
            title: title,
            content: content,
            user: "k56y7m8ehwhed78"
        })
	});
	 
	if (!response.ok) {
	    throw new Error(`HTTP ${response.status}`);
	}
	
	return response.json();

    } catch(error) {
        console.error("Fehler beim Patchen der Notiz: " + error.message);
    }
}
	 
// Notizen Delete
async function deleteNote(id) {
    try {
    const response = await fetch(`${NOTES_ENDPOINT}/${id}`, {
        method: "DELETE"
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    } catch(error) {
        console.error("Fehler beim Löschen der Notizen: " + response.status);
    }
}

notesList.addEventListener("click", async (event) => {
    const id = event.target.dataset.deleteId;
    if (!id) return;

    await deleteNote(id);
    await loadNotes();
});

// Done Checkbox
async function noteDone(done, id) {
    try {
    const token = getToken();
    const response = await fetch(`${NOTES_ENDPOINT}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
            done: done
        })
    });
    if (!response.ok) {
	    throw new Error(`HTTP ${response.status}`);
	}

    } catch(error) {
        console.error("Fehler beim checken der Notiz Box: " + error.message);
    }
}

// Button Hover Lightup
const btns = document.querySelectorAll(".btn");

btns.forEach((btn) => {
    btn.addEventListener("mouseover", () => {
        btn.style.borderColor = "#e0218acc";
    });
    btn.addEventListener("mouseout", () => {
        btn.style.borderColor = "#535353";
    });
});

// Fehlerbehandlung im UI
async function init() {
    try {
        if (!getToken()) {
            showLogin();
        } else {
            showApp();
            await loadNotes();
        }
    } catch (error) {
        console.error(error);
        notesList.innerHTML =
            `<li class="err">Fehler beim Laden der Notizen</li>`;
    }
}

init();
