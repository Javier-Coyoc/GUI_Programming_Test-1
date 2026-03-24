const API_KEY = '2890aae4f729e7765e8ac98a055352cc';
const BASE_URL = 'https://api.themoviedb.org/3';

function SearchComponent() {
  // --- State ---
  const input = document.getElementById('search-input');
  const resultList = document.getElementById('result-list');
  const detailPanel = document.getElementById('detail-panel');
  const template = document.getElementById('movie-card-template');
  const searchContainer = document.getElementById('search-container');
  if (!input || !resultList || !detailPanel || !template || !searchContainer) {
    return "error DOM element not found";
  }
  
  let activeIndex = -1;
  const cache = new Map();
  let timerId = null;
  let controller = null;

  // --- Debounce ---
  function onInput() {
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      const query = input.value.trim();
      if (query.length < 2) return;
      search(query);
    }, 300);
  }

  // --- Fetch ---
  async function search(query) {
    // Check cache first
    if (cache.has(query)) {
      console.log('cache hit:', query);
      render(cache.get(query), query);
      return;
    }

    // Cancel any in-flight request
    if (controller) {
      controller.abort();
    }
    controller = new AbortController();

    try {
      const res = await fetch(
        `${BASE_URL}/search/movie?query=${encodeURIComponent(query)}&api_key=${API_KEY}`,
        { signal: controller.signal }
      );

      if (!res.ok) throw new Error('API error');

      const data = await res.json();
      const results = data.results;

      cache.set(query, results);
      render(results, query);

    } catch (err) {
      if (err.name === 'AbortError') {
        console.log('request cancelled —', query);
      } else {
        console.error('fetch failed:', err);
      }
    }
  }

  // --- Render ---
  function render(results, query) {
    activeIndex = -1;
    resultList.textContent = '';
    const frag = new DocumentFragment(); 
    results.forEach(movie => {
    const clone = template.content.cloneNode(true);
    const cardTitle = clone.querySelector('.card-title');
    cardTitle.append(buildHighlightedTitle(movie.title, query)); 

    const img = clone.querySelector('.card-poster');
    img.src = `https://image.tmdb.org/t/p/w92${movie.poster_path}`;
    img.alt = movie.title;
  
    //Whenever a movie list is clicked fetch the details/info to be displayed
    const li = clone.querySelector('.movie-card');
    li.dataset.id = movie.id;                     
    li.addEventListener("click", () => {     
      fetchDetails(li.dataset.id);              
    });

    frag.appendChild(clone);
  });
    resultList.appendChild(frag);
  }

  async function fetchDetails(id) {
    searchContainer.dataset.loading = 'true'
    try {
      const detailsUrl = `${BASE_URL}/movie/${id}?api_key=${API_KEY}`;
      const creditsUrl = `${BASE_URL}/movie/${id}/credits?api_key=${API_KEY}`;
      const videosUrl  = `${BASE_URL}/movie/${id}/videos?api_key=${API_KEY}`;

      const [details, credits, videos] = await Promise.allSettled([fetch(detailsUrl), fetch(creditsUrl), fetch(videosUrl)]);

      let detailsData, creditsData, videosData;
      if (details.status === 'fulfilled') detailsData = await details.value.json();
      if (credits.status === 'fulfilled') creditsData = await credits.value.json();
      if (videos.status === 'fulfilled') videosData = await videos.value.json();

      if (!detailsData) return;

      detailPanel.textContent = '';
      const title = document.createElement('p');
      title.textContent = detailsData.title;
      detailPanel.append(title);

      const overview = document.createElement('p');
      overview.textContent = detailsData.overview;
      detailPanel.append(overview);

      const genresLabel = document.createElement('p');
      genresLabel.textContent = 'Genres:';
      detailPanel.append(genresLabel);
      
      detailsData.genres.forEach(genre => {
        const span = document.createElement('span');
        span.textContent = genre.name + " ";
        detailPanel.append(span);
      });

      // Credits
    if (creditsData) {
      const castLabel = document.createElement('p');
      castLabel.textContent = 'Cast:';
      detailPanel.append(castLabel);
    
      creditsData.cast.slice(0, 5).forEach(actor => {
        const p = document.createElement('p');
        p.textContent = `${actor.name} as ${actor.character}`;
        detailPanel.append(p);
      });
    }

    // Videos
    if (videosData) {
      const trailerLabel = document.createElement('p');
      trailerLabel.textContent = 'Trailers:';
      detailPanel.append(trailerLabel);

      videosData.results.slice(0, 3).forEach(video => {
        const a = document.createElement('a');
        a.textContent = video.name;
        a.href = `https://www.youtube.com/watch?v=${video.key}`;
        a.target = '_blank';
        detailPanel.append(a);
      });
    }
  }
    catch (err) {
      console.error('fetchDetails failed:', err);
    } finally {
    searchContainer.dataset.loading = 'false';
    }
  }

  function onKeyDown(e) {
    const items = resultList.querySelectorAll('.movie-card');
    if (e.key === 'ArrowDown') {
      if (activeIndex < items.length - 1) activeIndex++;
    } else if (e.key === 'ArrowUp') {
      if (activeIndex > 0) activeIndex--;
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0) {
        fetchDetails(items[activeIndex].dataset.id);
      }
      return;
    }

  items.forEach(item => item.classList.remove('active'));
  items[activeIndex].classList.add('active');
}

  input.addEventListener('input', onInput);
  input.addEventListener('keydown', onKeyDown);
}

//highlight title function
function buildHighlightedTitle(title, query) {
  const container = document.createElement('span');
  const idx = title.toLowerCase().indexOf(query.toLowerCase());
  
  if (idx === -1) {    
    container.textContent = title;    
    return container;  
  }  
  
  const before = document.createTextNode(title.slice(0, idx));  
  const match = document.createElement('span');  
  const after = document.createTextNode(title.slice(idx + query.length)); 
  
  match.className = 'highlight';  
  match.textContent = title.slice(idx, idx + query.length);
  
  container.appendChild(before);  
  container.appendChild(match);  
  container.appendChild(after);  
  
  return container;
}

// Start the app
SearchComponent();