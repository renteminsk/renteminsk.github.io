(() => {
  "use strict";

  const FAV_KEY = "renteminsk-favorites";
  const FAV_COUNTED_KEY = "renteminsk-fav-counted";
  const FAV_COUNT_NS = "renteminsk-fav";

  const state = {
    data: null,
    category: "all",
    sizes: [],
    sort: "default",
    activeImage: 0,
    currentItem: null,
    favMode: "own",
    sharedIds: [],
  };

  const els = {
    cats: document.getElementById("filter-categories"),
    size: document.getElementById("filter-size"),
    sizeBtn: document.getElementById("filter-size-btn"),
    sizeMenu: document.getElementById("filter-size-menu"),
    sizeLabel: document.getElementById("filter-size-label"),
    sizeClear: document.getElementById("filter-size-clear"),
    sort: document.getElementById("sort-order"),
    grid: document.getElementById("item-grid"),
    count: document.getElementById("catalog-count"),
    empty: document.getElementById("empty-state"),
    emptyReset: document.getElementById("empty-reset"),
    modal: document.getElementById("item-modal"),
    modalMain: document.getElementById("modal-main"),
    modalThumbs: document.getElementById("modal-thumbs"),
    modalCouple: document.getElementById("modal-couple"),
    modalTitle: document.getElementById("modal-title"),
    modalPrice: document.getElementById("modal-price"),
    modalCat: document.getElementById("modal-cat"),
    modalDesc: document.getElementById("modal-desc"),
    modalLookNote: document.getElementById("modal-look-note"),
    modalFav: document.getElementById("modal-fav"),
    modalActions: document.getElementById("modal-actions"),
    favOpen: document.getElementById("fav-open"),
    favCount: document.getElementById("fav-count"),
    favModal: document.getElementById("fav-modal"),
    favTitle: document.getElementById("fav-title"),
    favList: document.getElementById("fav-list"),
    favEmpty: document.getElementById("fav-empty"),
    favTotal: document.getElementById("fav-total"),
    favShare: document.getElementById("fav-share"),
    favClear: document.getElementById("fav-clear"),
    favAddShared: document.getElementById("fav-add-shared"),
    toast: document.getElementById("toast"),
  };

  function sizeLabel(size) {
    const labels = (state.data && state.data.sizeLabels) || {};
    return labels[size] || size;
  }

  function categoryLabel(id) {
    const found = state.data.categories.find((c) => c.id === id);
    return found ? found.label : id;
  }

  function filteredItems() {
    let items = state.data.items.filter((item) => {
      const catOk = state.category === "all" || item.category === state.category;
      return catOk && itemMatchesSizeFilter(item);
    });

    if (state.sort === "price-asc" || state.sort === "price-desc") {
      const direction = state.sort === "price-asc" ? 1 : -1;
      items = [...items].sort((a, b) => {
        const left = numericPrice(a);
        const right = numericPrice(b);
        if (left == null && right == null) return 0;
        if (left == null) return 1;
        if (right == null) return -1;
        if (left === right) return 0;
        return left < right ? -direction : direction;
      });
    }
    return items;
  }

  function numericPrice(item) {
    const match = String(item.price || "").trim().match(/^(\d+(?:[.,]\d+)?)/);
    if (!match) return null;
    const value = Number(match[1].replace(",", "."));
    return Number.isFinite(value) ? value : null;
  }

  function formatTotal(sum) {
    const rounded = Math.round(sum * 100) / 100;
    const text = Number.isInteger(rounded) ? String(rounded) : String(rounded);
    return `Итого: ${text} BYN`;
  }

  function renderCategories() {
    els.cats.innerHTML = "";
    const all = document.createElement("button");
    all.type = "button";
    all.textContent = "Все";
    all.dataset.value = "all";
    els.cats.appendChild(all);

    state.data.categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = cat.label;
      btn.dataset.value = cat.id;
      els.cats.appendChild(btn);
    });

    els.cats.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || btn.dataset.value === state.category) return;
      state.category = btn.dataset.value;
      render();
      pushCatalogHistory();
    });
  }

  const SIZE_ORDER = ["XS", "S", "M", "L", "XL"];
  const SHOE_SIZE_RE = /^\d+$/;

  function isShoeSize(size) {
    return SHOE_SIZE_RE.test(String(size == null ? "" : size));
  }

  function isShoeItem(item) {
    return Boolean(item) && item.category === "shoes";
  }

  function itemSizeList(item) {
    const sizes = item && item.sizes;
    return Array.isArray(sizes) ? sizes : [];
  }

  function selectedClothingSizes(sizes) {
    const list = Array.isArray(sizes) ? sizes : [];
    return SIZE_ORDER.filter((size) => list.includes(size));
  }

  function selectedShoeSizes(sizes) {
    const list = Array.isArray(sizes) ? sizes : [];
    return list.filter(isShoeSize).sort((a, b) => Number(a) - Number(b));
  }

  function orderedSizes(sizes) {
    const list = Array.isArray(sizes) ? sizes : [];
    const clothing = selectedClothingSizes(list);
    const shoes = selectedShoeSizes(list);
    const known = new Set([...clothing, ...shoes]);
    const other = list.filter((size) => !known.has(size));
    return [...clothing, ...other, ...shoes];
  }

  function itemMatchesSizeFilter(item) {
    if (!state.sizes.length) return true;
    const clothingSel = selectedClothingSizes(state.sizes);
    const shoeSel = selectedShoeSizes(state.sizes);
    const sizes = itemSizeList(item);
    if (shoeSel.length && !clothingSel.length) {
      return isShoeItem(item) && sizes.some((size) => shoeSel.includes(size));
    }
    if (clothingSel.length && !shoeSel.length) {
      return sizes.some((size) => clothingSel.includes(size));
    }
    if (isShoeItem(item)) {
      return sizes.some((size) => shoeSel.includes(size));
    }
    return sizes.some((size) => clothingSel.includes(size));
  }

  function catalogShoeSizes() {
    const found = new Set();
    const items = (state.data && state.data.items) || [];
    items.forEach((item) => {
      if (!isShoeItem(item)) return;
      itemSizeList(item).forEach((size) => {
        if (isShoeSize(size)) found.add(String(size));
      });
    });
    return [...found].sort((a, b) => Number(a) - Number(b));
  }

  function renderShoeSizeOptions() {
    const group = document.getElementById("filter-shoe-group");
    if (!group) return;
    group.querySelectorAll(".size-filter-option").forEach((el) => el.remove());
    const sizes = catalogShoeSizes();
    sizes.forEach((size) => {
      const label = document.createElement("label");
      label.className = "size-filter-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = size;
      const text = document.createElement("span");
      text.textContent = size;
      label.append(input, text);
      group.appendChild(label);
    });
    group.hidden = sizes.length === 0;
  }

  function sizesFromMenu() {
    const checked = [...els.sizeMenu.querySelectorAll("input[type='checkbox']:checked")].map(
      (input) => input.value
    );
    return orderedSizes(checked);
  }


  function setSizeMenuOpen(open) {
    els.sizeMenu.hidden = !open;
    els.sizeBtn.setAttribute("aria-expanded", open ? "true" : "false");
    els.sizeBtn.classList.toggle("is-open", open);
  }

  function syncFilters() {
    els.cats.querySelectorAll("button").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.value === state.category);
    });
    els.sizeMenu.querySelectorAll("input[type='checkbox']").forEach((input) => {
      input.checked = state.sizes.includes(input.value);
    });
    const label = state.sizes.length ? orderedSizes(state.sizes).join(", ") : "размер";
    els.sizeLabel.textContent = label;
    els.sizeBtn.setAttribute("aria-label", state.sizes.length ? `Размер: ${label}` : "Размер");
    els.sizeClear.hidden = state.sizes.length === 0;
    els.sort.value = state.sort;
  }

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

  function displayTitle(item) {
    const name = (item.title || "").trim();
    const kind = kindLabels[item.category] || "образ";
    if (item.category !== "looks") return name || kind;
    if (!name) return kind;
    return `${kind} "${name}"`;
  }

  function displaySizes(item) {
    const sizes = item.sizes || [];
    if (!sizes.length) return "";
    const labels = sizes.map(sizeLabel);
    if (labels.length === 1) return `размер ${labels[0]}`;
    return `размер ${labels[0]}–${labels[labels.length - 1]}`;
  }

  function listedPrice(item) {
    const price = (item.price || "").trim();
    if (!price || price === "по запросу") return "";
    return price;
  }

  function fillMeta(el, item) {
    el.replaceChildren();
    const sizeText = displaySizes(item);
    const priceText = listedPrice(item);
    if (sizeText) el.append(document.createTextNode(sizeText));
    if (sizeText && priceText) el.append(document.createElement("br"));
    if (priceText) el.append(document.createTextNode(priceText));
  }

  function loadFavIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.map(String).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveFavIds(ids) {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids));
  }

  function knownItemIds() {
    return new Set((state.data && state.data.items ? state.data.items : []).map((item) => item.id));
  }

  function favIds() {
    const known = knownItemIds();
    const ids = loadFavIds();
    return known.size ? ids.filter((id) => known.has(id)) : ids;
  }

  function pruneFavIds() {
    const cleaned = favIds();
    const current = loadFavIds();
    if (cleaned.length !== current.length || cleaned.some((id, i) => id !== current[i])) {
      saveFavIds(cleaned);
    }
    return cleaned;
  }

  function isFav(id) {
    return loadFavIds().includes(id);
  }

  function toggleFav(id) {
    const ids = loadFavIds();
    const index = ids.indexOf(id);
    if (index >= 0) ids.splice(index, 1);
    else {
      ids.push(id);
      recordFavAdds([id]);
    }
    saveFavIds(ids);
    syncFavUi();
    if (!els.favModal.hidden && state.favMode === "own") renderFavPanel();
  }

  function addFavIds(newIds) {
    const ids = loadFavIds();
    const added = [];
    newIds.forEach((id) => {
      if (!ids.includes(id)) {
        ids.push(id);
        added.push(id);
      }
    });
    saveFavIds(ids);
    syncFavUi();
    recordFavAdds(added);
  }

  function favCountKey(id) {
    return String(id).replace(/[^A-Za-z0-9_-]/g, "_");
  }

  function loadCountedIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_COUNTED_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.map(String).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveCountedIds(ids) {
    localStorage.setItem(FAV_COUNTED_KEY, JSON.stringify(ids));
  }

  function recordFavAdds(ids) {
    if (!ids || !ids.length) return;
    const counted = loadCountedIds();
    const seen = new Set(counted);
    const fresh = [];
    ids.forEach((id) => {
      const key = favCountKey(id);
      if (!key || seen.has(key)) return;
      seen.add(key);
      counted.push(key);
      fresh.push(key);
    });
    if (!fresh.length) return;
    saveCountedIds(counted);
    fresh.forEach((key) => {
      try {
        fetch(`https://abacus.jasoncameron.dev/hit/${FAV_COUNT_NS}/${encodeURIComponent(key)}`, {
          mode: "cors",
          cache: "no-store",
          keepalive: true,
        }).catch(() => {});
      } catch {
        /* ignore */
      }
    });
  }

  function itemsByIds(ids) {
    if (!state.data) return [];
    const map = new Map(state.data.items.map((item) => [item.id, item]));
    return ids.map((id) => map.get(id)).filter(Boolean);
  }

  function favSum(items) {
    return items.reduce((sum, item) => {
      const value = numericPrice(item);
      return value == null ? sum : sum + value;
    }, 0);
  }

  function heartIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      "M12 20.6l-1.3-1.2C6 15.1 3 12.4 3 8.9 3 6.1 5.2 4 7.9 4c1.6 0 3.1.7 4.1 1.9C13 4.7 14.5 4 16.1 4 18.8 4 21 6.1 21 8.9c0 3.5-3 6.2-7.7 10.5L12 20.6z"
    );
    svg.appendChild(path);
    return svg;
  }

  function createFavToggle(id, withLabel) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = withLabel ? "fav-toggle fav-toggle-labeled" : "fav-toggle";
    btn.dataset.favId = id;
    const on = isFav(id);
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Убрать из избранного" : "В избранное");
    btn.appendChild(heartIcon());
    if (withLabel) {
      const span = document.createElement("span");
      span.className = "fav-toggle-label";
      span.textContent = on ? "В избранном" : "В избранное";
      btn.appendChild(span);
    }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleFav(id);
    });
    return btn;
  }

  function syncFavUi() {
    const ids = state.data ? favIds() : loadFavIds();
    const count = ids.length;
    els.favCount.textContent = String(count);
    els.favCount.hidden = count === 0;
    els.favOpen.classList.toggle("has-items", count > 0);
    els.favOpen.setAttribute("aria-label", count ? `Избранное, ${count}` : "Избранное");
    document.querySelectorAll("[data-fav-id]").forEach((btn) => {
      const on = ids.includes(btn.dataset.favId);
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", on ? "Убрать из избранного" : "В избранное");
      const label = btn.querySelector(".fav-toggle-label");
      if (label) label.textContent = on ? "В избранном" : "В избранное";
    });
  }

  let toastTimer = 0;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 2200);
  }

  function panelItemIds() {
    if (state.favMode === "shared") return itemsByIds(state.sharedIds).map((item) => item.id);
    return favIds();
  }

  function shareUrl(ids) {
    const path = location.pathname.replace(/index\.html$/, "");
    const url = new URL(path, location.origin);
    const base = `${url.origin}${url.pathname}`;
    return `${base}?fav=${ids.join(",")}`;
  }

  async function shareFavorites() {
    const ids = panelItemIds();
    if (!ids.length) return;
    const url = shareUrl(ids);
    try {
      await navigator.clipboard.writeText(url);
      markCopied();
    } catch {
      const input = document.createElement("input");
      input.value = url;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.left = "-9999px";
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        markCopied();
      } catch {
        showToast("Не удалось скопировать ссылку");
      }
      input.remove();
    }
  }

  function markCopied() {
    showToast("Ссылка скопирована");
    const btn = document.getElementById("fav-share");
    if (!btn) return;
    clearTimeout(btn._copiedTimer);
    btn.textContent = "Скопировано";
    btn.classList.add("is-copied");
    btn._copiedTimer = setTimeout(() => {
      btn.textContent = "Отправить ссылкой";
      btn.classList.remove("is-copied");
    }, 2000);
  }

  function renderFavRow(item, removable) {
    const row = document.createElement("article");
    row.className = "fav-row";

    const open = document.createElement("button");
    open.type = "button";
    open.className = "fav-row-open";
    open.setAttribute("aria-label", `${displayTitle(item)}. Подробнее`);

    const img = document.createElement("img");
    img.src = (item.images && item.images[0]) || "";
    img.alt = "";

    const text = document.createElement("div");
    text.className = "fav-row-text";
    const title = document.createElement("p");
    title.className = "fav-row-title";
    title.textContent = displayTitle(item);
    const meta = document.createElement("p");
    meta.className = "fav-row-meta";
    fillMeta(meta, item);
    text.append(title, meta);
    open.append(img, text);
    open.addEventListener("click", () => openItem(item));
    row.appendChild(open);

    if (removable) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "fav-row-remove";
      remove.textContent = "Убрать";
      remove.setAttribute("aria-label", `Убрать «${displayTitle(item)}» из избранного`);
      remove.addEventListener("click", () => toggleFav(item.id));
      row.appendChild(remove);
    }
    return row;
  }

  function renderFavPanel() {
    const isShared = state.favMode === "shared";
    const ids = isShared ? state.sharedIds : favIds();
    const items = itemsByIds(ids);
    els.favTitle.textContent = isShared ? "Подборка" : "Избранное";
    els.favList.replaceChildren();
    items.forEach((item) => {
      els.favList.appendChild(renderFavRow(item, !isShared));
    });
    const empty = items.length === 0;
    els.favEmpty.hidden = !empty;
    els.favEmpty.textContent = isShared
      ? "В этой подборке нет вещей."
      : "В избранном пока ничего нет.";
    els.favTotal.textContent = formatTotal(favSum(items));
    els.favShare.hidden = empty;
    els.favClear.hidden = isShared || empty;
    els.favAddShared.hidden = !isShared || empty;
  }

  function openFavPanel(mode, ids) {
    state.favMode = mode;
    state.sharedIds = mode === "shared" ? ids || [] : [];
    renderFavPanel();
    els.favModal.hidden = false;
    els.favModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeFavPanel() {
    if (els.favModal.hidden) return;
    els.favModal.hidden = true;
    els.favModal.setAttribute("aria-hidden", "true");
    if (els.modal.hidden) document.body.classList.remove("modal-open");
  }

  function readSharedFavIds() {
    const params = new URLSearchParams(location.search);
    if (!params.has("fav")) return null;
    const raw = params.get("fav") || "";
    const seen = new Set();
    return raw.split(",").reduce((ids, part) => {
      const id = part.trim();
      if (!id || seen.has(id)) return ids;
      seen.add(id);
      ids.push(id);
      return ids;
    }, []);
  }

  function renderCard(item) {
    const wrap = document.createElement("article");
    wrap.className = "item-wrap";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item";
    btn.setAttribute("aria-label", `${displayTitle(item)}. Подробнее`);

    const media = document.createElement("div");
    media.className = "item-media";
    if (item.couple) {
      const badge = document.createElement("span");
      badge.className = "badge-couple";
      badge.textContent = "Парный образ";
      media.appendChild(badge);
    }
    const img = document.createElement("img");
    img.src = item.images[0];
    img.alt = displayTitle(item);
    img.loading = "lazy";
    media.appendChild(img);

    const title = document.createElement("h3");
    title.className = "item-title";
    title.textContent = displayTitle(item);

    const price = document.createElement("p");
    price.className = "item-price";
    fillMeta(price, item);

    btn.append(media, title, price);
    btn.addEventListener("click", () => openItem(item));
    wrap.append(btn, createFavToggle(item.id, false));
    return wrap;
  }

  function render() {
    const items = filteredItems();
    els.grid.innerHTML = "";
    items.forEach((item) => els.grid.appendChild(renderCard(item)));
    els.count.textContent = `Найдено: ${items.length}`;
    els.empty.hidden = items.length > 0;
    syncFilters();
    syncFavUi();
  }

  function syncBookingLinks(item) {
    const sizeText = displaySizes(item);
    const write = [`Интересует «${item.title}»`];
    const fitting = [`Хочу записаться на примерку «${item.title}»`];
    if (sizeText) {
      write.push(sizeText);
      fitting.push(sizeText);
    }
    const hrefs = {
      instagram: `https://instagram.com/renteminsk?text=${encodeURIComponent(write.join(", "))}`,
      fitting: `https://instagram.com/renteminsk?text=${encodeURIComponent(fitting.join(", "))}`,
    };
    els.modalActions.querySelectorAll("a").forEach((link) => {
      if (hrefs[link.dataset.action]) link.href = hrefs[link.dataset.action];
      const label = link.textContent.trim();
      link.setAttribute("aria-label", sizeText ? `${label}, ${sizeText}` : label);
    });
  }

  function showModalImage(index) {
    const item = state.currentItem;
    if (!item) return;
    const images = item.images || [];
    state.activeImage = ((index % images.length) + images.length) % images.length;

    let img = els.modalMain.querySelector("img");
    if (!img) {
      img = document.createElement("img");
      els.modalMain.appendChild(img);
    }
    img.src = images[state.activeImage];
    img.alt = displayTitle(item);

    els.modalThumbs.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("is-active", i === state.activeImage);
    });
  }

  function historyUrl({ item, category } = {}) {
    const params = new URLSearchParams();
    if (item) params.set("item", item);
    if (category && category !== "all") params.set("cat", category);
    const hash = params.toString();
    const base = `${location.pathname}${location.search}`;
    return hash ? `${base}#${hash}` : base;
  }

  function readLocation() {
    const raw = location.hash.startsWith("#") ? location.hash.slice(1) : "";
    const params = new URLSearchParams(raw);
    const category = params.get("cat") || "all";
    const known = (state.data.categories || []).some((cat) => cat.id === category);
    return {
      category: known ? category : "all",
      item: params.get("item") || "",
    };
  }

  function catalogHistoryState(scrollY = window.scrollY) {
    return { view: "catalog", category: state.category, scrollY };
  }

  function itemHistoryState(id, scrollY) {
    return { view: "item", id, category: state.category, scrollY };
  }

  function restoreScroll(scrollY) {
    if (!Number.isFinite(scrollY)) return;
    requestAnimationFrame(() => window.scrollTo(0, scrollY));
  }

  function showCatalogFromHistory(category, scrollY) {
    if (!els.modal.hidden) closeModal();
    if (category && category !== state.category) {
      state.category = category;
      render();
    }
    restoreScroll(scrollY);
  }

  function openItem(item) {
    const scrollY = window.scrollY;
    history.replaceState(
      catalogHistoryState(scrollY),
      "",
      historyUrl({ category: state.category })
    );
    history.pushState(
      itemHistoryState(item.id, scrollY),
      "",
      historyUrl({ item: item.id, category: state.category })
    );
    openModal(item);
  }

  function pushCatalogHistory() {
    const scrollY = window.scrollY;
    const previous = history.state;
    if (previous) {
      history.replaceState({ ...previous, scrollY }, "", location.href);
    }
    history.pushState(catalogHistoryState(scrollY), "", historyUrl({ category: state.category }));
  }

  function requestCloseModal() {
    if (els.modal.hidden) return;
    if (history.state && history.state.view === "item") {
      history.back();
      return;
    }
    history.replaceState(
      catalogHistoryState(window.scrollY),
      "",
      historyUrl({ category: state.category })
    );
    closeModal();
  }

  function applyHistoryState(entry) {
    const fallback = readLocation();
    if (!entry || entry.view === "catalog") {
      showCatalogFromHistory(
        (entry && entry.category) || fallback.category,
        entry && Number.isFinite(entry.scrollY) ? entry.scrollY : window.scrollY
      );
      return;
    }
    if (entry.view !== "item") return;
    const item = state.data.items.find((candidate) => candidate.id === entry.id);
    if (!item) {
      showCatalogFromHistory(entry.category || "all", entry.scrollY || 0);
      history.replaceState(
        catalogHistoryState(entry.scrollY || 0),
        "",
        historyUrl({ category: entry.category || "all" })
      );
      return;
    }
    if (entry.category && entry.category !== state.category) {
      state.category = entry.category;
      render();
    }
    openModal(item);
  }

  function bootHistory() {
    const loc = readLocation();
    if (loc.category !== state.category) {
      state.category = loc.category;
      render();
    }
    const item = loc.item
      ? state.data.items.find((candidate) => candidate.id === loc.item)
      : null;
    if (item) {
      const scrollY = window.scrollY;
      history.replaceState(
        catalogHistoryState(scrollY),
        "",
        historyUrl({ category: state.category })
      );
      history.pushState(
        itemHistoryState(item.id, scrollY),
        "",
        historyUrl({ item: item.id, category: state.category })
      );
      openModal(item);
      return;
    }
    history.replaceState(
      catalogHistoryState(window.scrollY),
      "",
      historyUrl({ category: state.category })
    );
  }

  function openModal(item) {
    state.currentItem = item;
    state.activeImage = 0;

    els.modalCouple.hidden = !item.couple;
    els.modalTitle.textContent = displayTitle(item);
    fillMeta(els.modalPrice, item);
    els.modalCat.textContent = categoryLabel(item.category).toLowerCase();
    els.modalDesc.textContent = item.description;
    els.modalLookNote.hidden = item.category !== "looks";
    els.modalActions.hidden = false;
    syncBookingLinks(item);

    els.modalFav.replaceChildren(createFavToggle(item.id, false));

    els.modalThumbs.innerHTML = "";
    (item.images || []).forEach((src, i) => {
      const thumb = document.createElement("button");
      thumb.type = "button";
      thumb.setAttribute("aria-label", `Фото ${i + 1}`);
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      thumb.appendChild(img);
      thumb.addEventListener("click", () => showModalImage(i));
      els.modalThumbs.appendChild(thumb);
    });
    els.modalThumbs.hidden = (item.images || []).length < 2;

    showModalImage(0);

    els.modal.hidden = false;
    els.modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  function closeModal() {
    const scrollY = history.state && Number.isFinite(history.state.scrollY)
      ? history.state.scrollY
      : null;
    els.modal.hidden = true;
    els.modal.setAttribute("aria-hidden", "true");
    if (els.favModal.hidden) document.body.classList.remove("modal-open");
    state.currentItem = null;
    restoreScroll(scrollY);
  }

  function bindUi() {
    els.sizeMenu.addEventListener("change", (e) => {
      if (!e.target.matches("input[type='checkbox']")) return;
      state.sizes = sizesFromMenu();
      render();
    });
    els.sizeClear.addEventListener("click", () => {
      state.sizes = [];
      render();
    });
    els.sizeBtn.addEventListener("click", () => {
      setSizeMenuOpen(els.sizeMenu.hidden);
    });
    document.addEventListener("click", (e) => {
      if (!els.size.contains(e.target)) setSizeMenuOpen(false);
    });
    els.sort.addEventListener("change", () => {
      state.sort = els.sort.value;
      render();
    });
    els.emptyReset.addEventListener("click", () => {
      const categoryChanged = state.category !== "all";
      state.category = "all";
      state.sizes = [];
      state.sort = "default";
      setSizeMenuOpen(false);
      render();
      if (categoryChanged) pushCatalogHistory();
    });
    els.modal.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", requestCloseModal);
    });
    els.favOpen.addEventListener("click", () => openFavPanel("own"));
    els.favModal.querySelectorAll("[data-fav-close]").forEach((el) => {
      el.addEventListener("click", closeFavPanel);
    });
    els.favShare.addEventListener("click", () => {
      shareFavorites();
    });
    els.favClear.addEventListener("click", () => {
      saveFavIds([]);
      syncFavUi();
      renderFavPanel();
    });
    els.favAddShared.addEventListener("click", () => {
      const ids = itemsByIds(state.sharedIds).map((item) => item.id);
      const before = new Set(loadFavIds());
      const added = ids.filter((id) => !before.has(id));
      addFavIds(ids);
      showToast(added.length ? "Добавлено в избранное" : "Уже в избранном");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!els.modal.hidden) {
        requestCloseModal();
        return;
      }
      if (!els.favModal.hidden) {
        closeFavPanel();
        return;
      }
      if (!els.sizeMenu.hidden) {
        setSizeMenuOpen(false);
        els.sizeBtn.focus();
      }
    });
    window.addEventListener("popstate", (event) => {
      if (!state.data) return;
      applyHistoryState(event.state);
    });
  }


  function applyShotMode() {
    const shot = new URLSearchParams(location.search).get("shot");
    if (shot === "catalog") {
      const hero = document.querySelector(".hero");
      if (hero) hero.style.display = "none";
      const cat = document.getElementById("catalog");
      if (cat) cat.scrollIntoView();
    }
  }

  async function init() {
    try {
      const res = await fetch("items.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
    } catch (err) {
      els.count.textContent = "Найдено: 0";
      els.empty.hidden = false;
      els.empty.textContent =
        "Не удалось загрузить каталог. Откройте через локальный сервер (см. README).";
      console.error(err);
      return;
    }

    pruneFavIds();
    renderCategories();
    renderShoeSizeOptions();
    bindUi();
    render();
    bootHistory();
    applyShotMode();
    const shared = readSharedFavIds();
    if (shared) openFavPanel("shared", shared);
  }

  init();
})();
