(() => {
  "use strict";

  const COUNT_NS = "renteminsk-fav";
  const COUNT_BASE = "https://abacus.jasoncameron.dev";

  const kindLabels = {
    looks: "образ",
    sets: "комплект",
    dresses: "платье",
    wedding: "платье",
    tops: "топ",
    capes: "накидка",
    furs: "шуба",
    corsets: "корсет",
    jackets: "куртка",
    glasses: "очки",
    gloves: "перчатки",
    kerchiefs: "косынка",
    skirts: "юбка",
    pants: "штаны",
    shorts: "шорты",
    shoes: "обувь",
    accessories: "аксессуар",
  };

  const els = {
    total: document.getElementById("stats-total"),
    category: document.getElementById("stats-category"),
    list: document.getElementById("stats-list"),
    empty: document.getElementById("stats-empty"),
    zerosBtn: document.getElementById("stats-zeros-btn"),
    zerosList: document.getElementById("stats-zeros-list"),
    status: document.getElementById("stats-status"),
  };

  const state = {
    rows: [],
    categories: [],
    category: "all",
    showZeros: false,
    failed: 0,
  };

  function displayTitle(item) {
    const name = (item.title || "").trim();
    const kind = kindLabels[item.category] || "образ";
    if (item.category !== "looks") return name || kind;
    if (!name) return kind;
    return `${kind} "${name}"`;
  }

  function categoryLabel(id, categories) {
    const found = categories.find((cat) => cat.id === id);
    return found ? found.label : id;
  }

  function favCountKey(id) {
    return String(id).replace(/[^A-Za-z0-9_-]/g, "_");
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function createLimiter(max = 25, windowMs = 10000) {
    const times = [];
    let chain = Promise.resolve();
    return function acquire() {
      const run = async () => {
        for (;;) {
          const now = Date.now();
          while (times.length && now - times[0] >= windowMs) times.shift();
          if (times.length < max) {
            times.push(now);
            return;
          }
          await sleep(windowMs - (now - times[0]) + 80);
        }
      };
      const next = chain.then(run, run);
      chain = next.catch(() => {});
      return next;
    };
  }

  function waitFromRateLimit(res) {
    const reset = Number(res.headers.get("ratelimit-reset"));
    if (Number.isFinite(reset) && reset > 0) {
      if (reset > 1e9) return Math.max(500, reset * 1000 - Date.now() + 80);
      return Math.max(500, reset * 1000);
    }
    return 11000;
  }

  const acquire = createLimiter(25, 10000);

  async function fetchCount(key) {
    const url = `${COUNT_BASE}/get/${COUNT_NS}/${encodeURIComponent(key)}`;
    for (let attempt = 0; attempt < 7; attempt++) {
      await acquire();
      let res;
      try {
        res = await fetch(url, { mode: "cors", cache: "no-store" });
      } catch {
        await sleep(800 * (attempt + 1));
        continue;
      }
      if (res.status === 404) return 0;
      if (res.status === 429) {
        await sleep(waitFromRateLimit(res));
        continue;
      }
      if (!res.ok) {
        await sleep(800 * (attempt + 1));
        continue;
      }
      try {
        const data = await res.json();
        const value = Number(data && data.value);
        return Number.isFinite(value) ? value : 0;
      } catch {
        return 0;
      }
    }
    throw new Error("count failed");
  }

  function rowEl(row) {
    const el = document.createElement("article");
    el.className = "stats-row";

    const img = document.createElement("img");
    img.src = (row.item.images && row.item.images[0]) || "";
    img.alt = "";
    img.loading = "lazy";

    const text = document.createElement("div");
    text.className = "stats-row-text";

    const title = document.createElement("h2");
    title.className = "stats-row-title";
    title.textContent = displayTitle(row.item);

    const cat = document.createElement("p");
    cat.className = "stats-row-cat";
    cat.textContent = categoryLabel(row.item.category, state.categories);

    text.append(title, cat);

    const count = document.createElement("p");
    count.className = "stats-row-count";
    count.textContent = String(row.count);

    el.append(img, text, count);
    return el;
  }

  function filteredRows() {
    if (state.category === "all") return state.rows;
    return state.rows.filter((row) => row.item.category === state.category);
  }

  function render() {
    const rows = filteredRows();
    const withCount = rows.filter((row) => row.count > 0);
    const zeros = rows.filter((row) => row.count === 0);
    const sum = rows.reduce((acc, row) => acc + row.count, 0);

    const scope = state.category === "all" ? "" : " в этой категории";
    els.total.textContent = `Всего добавлений${scope}: ${sum}`;
    if (withCount.length) {
      els.total.textContent += ` · вещей с добавлениями: ${withCount.length}`;
    }

    els.list.replaceChildren();
    withCount.forEach((row) => els.list.appendChild(rowEl(row)));

    const noCounted = withCount.length === 0;
    els.empty.hidden = !noCounted;
    if (noCounted) {
      els.empty.textContent = zeros.length
        ? "Пока никто не добавлял эти вещи в избранное."
        : "В этой категории нет вещей.";
    }

    els.zerosList.replaceChildren();
    if (state.showZeros) {
      zeros.forEach((row) => els.zerosList.appendChild(rowEl(row)));
    }
    els.zerosList.hidden = !state.showZeros || zeros.length === 0;

    els.zerosBtn.hidden = zeros.length === 0;
    els.zerosBtn.textContent = state.showZeros
      ? "скрыть без добавлений"
      : `показать без добавлений (${zeros.length})`;
    els.zerosBtn.setAttribute("aria-expanded", state.showZeros ? "true" : "false");
  }

  function fillCategoryFilter(categories) {
    const used = new Set(state.rows.map((row) => row.item.category));
    categories
      .filter((cat) => used.has(cat.id))
      .forEach((cat) => {
        const option = document.createElement("option");
        option.value = cat.id;
        option.textContent = cat.label;
        els.category.appendChild(option);
      });
  }

  function setStatus(text) {
    if (!els.status) return;
    els.status.textContent = text || "";
    els.status.hidden = !text;
  }

  async function loadCounts(items, onProgress) {
    const results = new Array(items.length);
    let done = 0;
    let cursor = 0;
    const workers = 4;

    async function worker() {
      while (cursor < items.length) {
        const index = cursor++;
        const item = items[index];
        const key = favCountKey(item.id);
        try {
          results[index] = { item, count: key ? await fetchCount(key) : 0 };
        } catch {
          results[index] = { item, count: 0, failed: true };
        }
        done += 1;
        onProgress(done, items.length);
      }
    }

    await Promise.all(Array.from({ length: workers }, worker));
    return results;
  }

  function bindUi() {
    els.category.addEventListener("change", () => {
      state.category = els.category.value;
      render();
    });
    els.zerosBtn.addEventListener("click", () => {
      state.showZeros = !state.showZeros;
      render();
    });
  }

  async function init() {
    bindUi();
    let data;
    try {
      const res = await fetch("items.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (err) {
      els.total.textContent = "Не удалось загрузить каталог.";
      setStatus("");
      console.error(err);
      return;
    }

    const items = data.items || [];
    state.categories = data.categories || [];
    els.total.textContent = "Собираю статистику…";
    setStatus(`Загружаю счётчики: 0 из ${items.length}`);

    const rows = await loadCounts(items, (done, total) => {
      setStatus(`Загружаю счётчики: ${done} из ${total}`);
      els.total.textContent = `Собираю статистику… ${done} из ${total}`;
    });

    state.failed = rows.filter((row) => row.failed).length;
    state.rows = rows
      .map((row) => ({ item: row.item, count: row.count }))
      .sort((a, b) => b.count - a.count || displayTitle(a.item).localeCompare(displayTitle(b.item), "ru"));

    fillCategoryFilter(state.categories);
    setStatus(
      state.failed
        ? `Не удалось получить ${state.failed} счётчиков — они показаны как 0. Обновите страницу чуть позже.`
        : ""
    );
    render();
  }

  init();
})();
