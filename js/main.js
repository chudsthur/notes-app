const BASE_URL = "http://notes.iso.lmeier.ch";
const NOTES_ENDPOINT = `${BASE_URL}/api/collections/notes/records`;
const AUTH_URL = `${BASE_URL}/api/collections/users/auth-with-password`;

const form = document.querySelector("#note-form");
const notesList = document.querySelector("#notes-list");
const loginForm = document.querySelector("#login-form");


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
const logger = document.querySelector("#logger");

function showApp() {
    form.style.visibility = "";
    logger.style.display = "none";
}

function showLogin() {

    form.style.visibility = "hidden";
    logger.style.display = "";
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
    showApp();
    await loadNotes();
});

// Logout
const logoutButton = document.querySelector("#logout");

logoutButton.addEventListener("click", () => {
    clearToken();
    showLogin();
});


// --------------- Notizen -----------------

// Notizen laden
async function loadNotes() {
    try {
    const token = getToken();
    const response = await fetch(NOTES_ENDPOINT, {
        method: "GET",
        headers: { "Content-Type" : "application/json", Authorization: `Bearer${token}`}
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
    renderNotes(notes);

    } catch(error) {
        console.error("Fehler beim Laden der Notizen: " + response.status);
    }
}

// Notizen darstellen
function renderNotes(notes) {
    console.log(notes);
    notesList.innerHTML = "";

    for (const note of notes.items) {
        const li = document.createElement("li");
        li.textContent = `${note.title}: ${note.content}`;
        notesList.append(li);
    }
}

// Notizen erstellen (Post)
async function createNote(noteData) {
    const response = await fetch(NOTES_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(noteData)
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return response.json();
}

// Formular absenden
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const noteData = {
        title: document.querySelector("#title").value,
        content: document.querySelector("#content").value
    };

    await createNote(noteData);
    form.reset();
    await loadNotes();
});

// Button Design
const btns = document.querySelectorAll(".btn");

btns.forEach((btn) => {
    btn.addEventListener("mouseover", () => {
        btn.style.borderColor = "#d4258be0";
    });
    btn.addEventListener("mouseout", () => {
        btn.style.borderColor = "#535353";
    });
});

// Fehlerbehandlung im UI
async function init() {
    try {
        await loadNotes();
    } catch (error) {
        console.error(error);
        notesList.innerHTML =
            "<li>Fehler beim Laden der Notizen</li>";
    }
}

init();
