(() => {
  "use strict";

  const state = {
    data: null,
    category: "all",
    sizes: [],
    sort: "default",
    activeImage: 0,
    currentItem: null,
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
    modalActions: document.getElementById("modal-actions"),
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
      const sizeOk =
        state.sizes.length === 0 ||
        (item.sizes || []).some((size) => state.sizes.includes(size));
      return catOk && sizeOk;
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
    const label = state.sizes.length ? state.sizes.join(", ") : "размер";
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

  function renderCard(item) {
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
    return btn;
  }

  function render() {
    const items = filteredItems();
    els.grid.innerHTML = "";
    items.forEach((item) => els.grid.appendChild(renderCard(item)));
    els.count.textContent = `Найдено: ${items.length}`;
    els.empty.hidden = items.length > 0;
    syncFilters();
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
      instagram: `https://instagram.com/farguino_photo?text=${encodeURIComponent(write.join(", "))}`,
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
    document.body.classList.remove("modal-open");
    state.currentItem = null;
    restoreScroll(scrollY);
  }

  function bindUi() {
    els.sizeMenu.querySelectorAll("input[type='checkbox']").forEach((input) => {
      input.addEventListener("change", () => {
        state.sizes = SIZE_ORDER.filter((size) => {
          const box = els.sizeMenu.querySelector(`input[value="${size}"]`);
          return box && box.checked;
        });
        render();
      });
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
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!els.modal.hidden) {
        requestCloseModal();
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

    renderCategories();
    bindUi();
    render();
    bootHistory();
    applyShotMode();
  }

  init();
})();
