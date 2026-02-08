const IMG_BASE = "https://image.tmdb.org/t/p/";
const POSTER_SIZE = "w500";
const BACKDROP_SIZE = "w1280";

// TMDB genre ID map
const GENRE_MAP = {
    28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy",
    80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family",
    14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music",
    9648: "Mystery", 10749: "Romance", 878: "Sci-Fi", 10770: "TV Movie",
    53: "Thriller", 10752: "War", 37: "Western"
};

let API_KEY = "";
let nowPlayingMovies = [];
let upcomingMovies = [];
let activeFilter = "all";

// API key handling
const apiPrompt = document.getElementById("apiPrompt");
const apiKeyInput = document.getElementById("apiKeyInput");
const apiKeySubmit = document.getElementById("apiKeySubmit");
const apiError = document.getElementById("apiError");

// Check for saved API key
const savedKey = localStorage.getItem("tmdb_api_key");
if (savedKey) {
    API_KEY = savedKey;
    apiPrompt.classList.add("hidden");
    init();
}

apiKeySubmit.addEventListener("click", async () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
        apiError.textContent = "Please enter an API key.";
        return;
    }

    apiError.textContent = "Validating...";
    apiKeySubmit.disabled = true;

    try {
        const res = await fetch(`https://api.themoviedb.org/3/movie/now_playing?api_key=${encodeURIComponent(key)}&page=1`);
        if (!res.ok) throw new Error("Invalid API key");
        API_KEY = key;
        localStorage.setItem("tmdb_api_key", key);
        apiPrompt.classList.add("hidden");
        init();
    } catch {
        apiError.textContent = "Invalid API key. Please check and try again.";
    } finally {
        apiKeySubmit.disabled = false;
    }
});

apiKeyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") apiKeySubmit.click();
});

// Fetch data from TMDB
async function fetchMovies(endpoint, pages = 2) {
    const results = [];
    for (let page = 1; page <= pages; page++) {
        const res = await fetch(
            `https://api.themoviedb.org/3/movie/${endpoint}?api_key=${encodeURIComponent(API_KEY)}&language=en-US&page=${page}&region=US`
        );
        const data = await res.json();
        results.push(...data.results);
    }
    return results;
}

async function fetchMovieDetails(movieId) {
    const res = await fetch(
        `https://api.themoviedb.org/3/movie/${movieId}?api_key=${encodeURIComponent(API_KEY)}&language=en-US&append_to_response=credits`
    );
    return res.json();
}

// Init
async function init() {
    const now = new Date();
    const monthNames = ["January","February","March","April","May","June",
        "July","August","September","October","November","December"];
    document.getElementById("heroTag").textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

    try {
        const [nowPlaying, upcoming] = await Promise.all([
            fetchMovies("now_playing"),
            fetchMovies("upcoming")
        ]);

        nowPlayingMovies = nowPlaying;
        upcomingMovies = upcoming.filter(m => {
            const releaseDate = new Date(m.release_date);
            return releaseDate > now;
        }).sort((a, b) => new Date(a.release_date) - new Date(b.release_date));

        document.getElementById("loadingNow").classList.add("hidden");
        document.getElementById("loadingUpcoming").classList.add("hidden");

        renderMovies();
        renderUpcoming();
    } catch (err) {
        document.getElementById("loadingNow").textContent = "Failed to load movies. Please refresh.";
        document.getElementById("loadingUpcoming").textContent = "";
    }
}

// Get primary genre name
function getGenreName(genreIds) {
    if (!genreIds || genreIds.length === 0) return "Movie";
    return GENRE_MAP[genreIds[0]] || "Movie";
}

function formatDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Render now playing
function renderMovies() {
    const grid = document.getElementById("moviesGrid");
    const noResults = document.getElementById("noResults");
    const search = document.getElementById("searchInput").value.toLowerCase();

    const filtered = nowPlayingMovies.filter(movie => {
        const matchesFilter = activeFilter === "all" || movie.genre_ids.includes(Number(activeFilter));
        const matchesSearch = movie.title.toLowerCase().includes(search) ||
            (movie.overview || "").toLowerCase().includes(search);
        return matchesFilter && matchesSearch;
    });

    if (filtered.length === 0) {
        grid.innerHTML = "";
        noResults.classList.add("visible");
        return;
    }

    noResults.classList.remove("visible");

    grid.innerHTML = filtered.map((movie, i) => {
        const posterUrl = movie.poster_path
            ? `${IMG_BASE}${POSTER_SIZE}${movie.poster_path}`
            : null;
        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
        const genre = getGenreName(movie.genre_ids);

        return `
            <div class="movie-card" onclick="openModal(${movie.id})" style="animation: fadeInUp 0.4s ease ${i * 0.04}s both">
                <div class="movie-poster">
                    ${posterUrl
                        ? `<img src="${posterUrl}" alt="${movie.title}" loading="lazy">`
                        : `<div class="no-poster">No Poster</div>`}
                    <div class="poster-overlay">
                        <div class="rating">
                            <span class="star">&#9733;</span> ${rating}
                        </div>
                    </div>
                </div>
                <div class="movie-info">
                    <h3 title="${movie.title}">${movie.title}</h3>
                    <div class="movie-meta">
                        <span class="movie-genre">${genre}</span>
                        <span class="movie-date">${formatDate(movie.release_date)}</span>
                    </div>
                    <p class="movie-desc">${movie.overview || "No description available."}</p>
                </div>
            </div>
        `;
    }).join("");
}

// Render upcoming
function renderUpcoming() {
    const list = document.getElementById("comingSoonList");

    if (upcomingMovies.length === 0) {
        list.innerHTML = '<p style="color: var(--text-muted); padding: 1rem;">No upcoming movies found.</p>';
        return;
    }

    list.innerHTML = upcomingMovies.slice(0, 10).map((movie, i) => {
        const d = new Date(movie.release_date + "T00:00:00");
        const day = d.getDate();
        const month = d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
        const posterUrl = movie.poster_path
            ? `${IMG_BASE}w92${movie.poster_path}`
            : null;
        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
        const genre = getGenreName(movie.genre_ids);

        return `
            <div class="coming-soon-item" onclick="openModal(${movie.id})" style="animation: fadeInUp 0.4s ease ${i * 0.06}s both">
                <div class="cs-date">
                    <div class="day">${day}</div>
                    <div class="month">${month}</div>
                </div>
                ${posterUrl
                    ? `<div class="cs-poster"><img src="${posterUrl}" alt="${movie.title}" loading="lazy"></div>`
                    : ""}
                <div class="cs-info">
                    <h4>${movie.title}</h4>
                    <p>${movie.overview || "No description available."}</p>
                </div>
                <span class="cs-rating">&#9733; ${rating}</span>
                <div class="cs-genre">${genre}</div>
            </div>
        `;
    }).join("");
}

// Modal with detailed info
async function openModal(movieId) {
    const overlay = document.getElementById("modalOverlay");
    const body = document.getElementById("modalBody");

    body.innerHTML = '<div style="padding: 3rem; text-align: center; color: #666;">Loading details...</div>';
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";

    try {
        const movie = await fetchMovieDetails(movieId);

        const backdropUrl = movie.backdrop_path
            ? `${IMG_BASE}${BACKDROP_SIZE}${movie.backdrop_path}`
            : null;
        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A";
        const genres = (movie.genres || []).map(g => g.name);
        const runtime = movie.runtime ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}min` : "N/A";
        const director = movie.credits?.crew?.find(c => c.job === "Director");
        const cast = (movie.credits?.cast || []).slice(0, 5).map(c => c.name).join(", ");
        const budget = movie.budget ? `$${(movie.budget / 1_000_000).toFixed(0)}M` : "N/A";
        const revenue = movie.revenue ? `$${(movie.revenue / 1_000_000).toFixed(0)}M` : "N/A";

        body.innerHTML = `
            <div class="modal-backdrop">
                ${backdropUrl
                    ? `<img src="${backdropUrl}" alt="${movie.title}">`
                    : `<div style="width:100%;height:100%;background:linear-gradient(135deg,#1a1a1a,#0a0a0a)"></div>`}
                <div class="modal-backdrop-overlay"></div>
            </div>
            <div class="modal-content">
                <h2>${movie.title}</h2>
                ${movie.tagline ? `<p style="color: var(--text-muted); font-style: italic; margin-bottom: 0.8rem;">"${movie.tagline}"</p>` : ""}
                <div class="modal-tags">
                    ${genres.map(g => `<span class="modal-tag genre">${g}</span>`).join("")}
                    <span class="modal-tag date">${formatDate(movie.release_date)}</span>
                    <span class="modal-tag rating">&#9733; ${rating}/10</span>
                </div>
                <div class="modal-detail-row">
                    ${director ? `<div class="modal-detail">
                        <div class="label">Director</div>
                        <div class="value">${director.name}</div>
                    </div>` : ""}
                    <div class="modal-detail">
                        <div class="label">Runtime</div>
                        <div class="value">${runtime}</div>
                    </div>
                    <div class="modal-detail">
                        <div class="label">Status</div>
                        <div class="value">${movie.status || "N/A"}</div>
                    </div>
                </div>
                ${cast ? `<div class="modal-detail">
                    <div class="label">Cast</div>
                    <div class="value">${cast}</div>
                </div>` : ""}
                <div class="modal-detail-row">
                    <div class="modal-detail">
                        <div class="label">Budget</div>
                        <div class="value">${budget}</div>
                    </div>
                    <div class="modal-detail">
                        <div class="label">Revenue</div>
                        <div class="value">${revenue}</div>
                    </div>
                    <div class="modal-detail">
                        <div class="label">Vote Count</div>
                        <div class="value">${movie.vote_count?.toLocaleString() || "N/A"}</div>
                    </div>
                </div>
                <div class="modal-synopsis">
                    <div class="label">Synopsis</div>
                    <p>${movie.overview || "No synopsis available."}</p>
                </div>
            </div>
        `;
    } catch {
        body.innerHTML = '<div style="padding: 3rem; text-align: center; color: #ff4444;">Failed to load movie details.</div>';
    }
}

function closeModal() {
    document.getElementById("modalOverlay").classList.remove("active");
    document.body.style.overflow = "";
}

document.getElementById("modalClose").addEventListener("click", closeModal);
document.getElementById("modalOverlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeModal();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
});

// Genre filter
document.querySelectorAll(".nav-links a").forEach(link => {
    link.addEventListener("click", (e) => {
        e.preventDefault();
        document.querySelectorAll(".nav-links a").forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        activeFilter = link.dataset.filter;
        renderMovies();
    });
});

// Search
document.getElementById("searchInput").addEventListener("input", () => {
    renderMovies();
});
