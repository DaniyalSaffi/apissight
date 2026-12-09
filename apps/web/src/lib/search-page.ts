// Search page behaviour (Pagefind). Extracted from the page component in D1
// so the same script serves EN/DE/UR search routes. D3: status strings are
// read from data attributes set by SearchPage.astro (page language), set for every language; {q} and {count} placeholders are filled in here.
  const container = document.getElementById("search-results");
  const input = document.getElementById("search-input");
  const status = document.getElementById("search-status");
  const form = document.getElementById("search-form");
  const pagefindJs = container.dataset.pagefindJs;
  const rawBase = container.dataset.base ?? "/";
  const base = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
  const msg = {
    initial: container.dataset.msgInitial ?? "",
    unavailable: container.dataset.msgUnavailable ?? "",
    searching: container.dataset.msgSearching ?? "",
    noMatch: container.dataset.msgNoMatch ?? "{q}",
    matchedOne: container.dataset.msgMatchedOne ?? "{count}",
    matchedMany: container.dataset.msgMatchedMany ?? "{count}",
  };
  let pagefind = null;
  let loadFailed = false;
  let debounce = null;

  async function loadPagefind() {
    if (pagefind || loadFailed) return pagefind;
    try {
      pagefind = await import(/* @vite-ignore */ pagefindJs);
      if (typeof pagefind.init === "function") await pagefind.init();
    } catch {
      loadFailed = true;
      status.textContent = msg.unavailable;
    }
    return pagefind;
  }

  async function runSearch(query) {
    const q = query.trim();
    if (!q) {
      container.innerHTML = "";
      status.textContent = msg.initial;
      return;
    }
    status.textContent = msg.searching;
    const pf = await loadPagefind();
    if (!pf) {
      container.innerHTML = "";
      return;
    }
    const search = await pf.search(q);
    const items = search.results.slice(0, 20);
    if (items.length === 0) {
      container.innerHTML = "";
      status.textContent = msg.noMatch.replace("{q}", q);
      return;
    }
    status.textContent = (search.results.length === 1 ? msg.matchedOne : msg.matchedMany).replace(
      "{count}",
      String(search.results.length),
    );
    const list = document.createElement("ul");
    list.className = "search-results";
    for (const item of items) {
      const data = await item.data();
      const li = document.createElement("li");
      const title = (data.meta && data.meta.title) || data.url;
      const link = document.createElement("a");
      link.href = base + data.url;
      link.textContent = title;
      const excerpt = document.createElement("p");
      excerpt.innerHTML = data.excerpt;
      li.appendChild(link);
      li.appendChild(excerpt);
      list.appendChild(li);
    }
    container.innerHTML = "";
    container.appendChild(list);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    runSearch(input.value);
  });

  input.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      const url = new URL(window.location.href);
      if (input.value.trim()) url.searchParams.set("q", input.value.trim());
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
      runSearch(input.value);
    }, 300);
  });

  const initial = new URLSearchParams(window.location.search).get("q") ?? "";
  if (initial) {
    input.value = initial;
    runSearch(initial);
  }
