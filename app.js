/* Section VI roll: catalog rendering, heraldic seals, and dossier interactions. */
(() => {
  const books = Array.isArray(window.BOOKS) ? window.BOOKS : [];
  const grid = document.querySelector("#book-grid");
  const search = document.querySelector("#book-search");
  const filters = document.querySelector("#section-filters");
  const count = document.querySelector("#book-count");
  const emptyState = document.querySelector("#empty-state");
  const dialog = document.querySelector("#dossier-dialog");
  const dossierContent = document.querySelector("#dossier-content");
  const closeButton = dialog.querySelector(".dossier-close");
  const collectionGrid = document.querySelector("#collection-grid");
  const wishlistGrid = document.querySelector("#wishlist-grid");
  const spotlightGrid = document.querySelector("#spotlight-grid");
  const collectionCount = document.querySelector("#collection-count");
  const collectionEmpty = document.querySelector("#collection-empty");
  const readCollectionEmpty = document.querySelector("#read-collection-empty");
  const wishlistCollectionEmpty = document.querySelector("#wishlist-collection-empty");
  const spotlightCollectionEmpty = document.querySelector("#spotlight-collection-empty");
  const collectionSort = document.querySelector("#collection-sort");
  const collectionTabs = [...document.querySelectorAll(".collection-tab")];
  const collectionPanels = [...document.querySelectorAll(".collection-section")];
  const navLinks = [...document.querySelectorAll(".nav-link")];
  const pageSections = [...document.querySelectorAll(".page-section")];
  const collectionStorageKey = "ei6-reading-collection";
  const sortStorageKey = "ei6-collection-sort";
  const activeGenres = new Set();
  let collectionEntries = loadCollection();

  function loadCollection() {
    try {
      const saved = JSON.parse(localStorage.getItem(collectionStorageKey) || "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  }

  function loadSortPreference() {
    try {
      const savedSort = localStorage.getItem(sortStorageKey);
      return ["recent", "title", "rating"].includes(savedSort) ? savedSort : "recent";
    } catch {
      return "recent";
    }
  }

  function bookKey(book) {
    return `${book.title || "Untitled"}::${book.author || "Unknown author"}`;
  }

  function saveCollection() {
    try {
      localStorage.setItem(collectionStorageKey, JSON.stringify(collectionEntries));
    } catch {
      // The collection remains available for this visit if browser storage is disabled.
    }
  }

  function updateRoute() {
    const requested = location.hash.slice(1);
    const activeId = pageSections.some((section) => section.id === requested) ? requested : "home";
    pageSections.forEach((section) => {
      section.hidden = section.id !== activeId;
    });
    navLinks.forEach((link) => {
      if (link.hash === `#${activeId}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function genresFor(book) {
    const sourceGenres = Array.isArray(book.genres) ? book.genres : [book.section || ""];
    return [...new Set(sourceGenres.flatMap((genre) => String(genre).split(/\s*--\s*/)).map((genre) => genre.trim()).filter(Boolean))];
  }

  const genres = [
    "Fantasy & Sci-Fi",
    "Mystery & Thriller",
    "Dark R. & Romance",
    "Action & Adventure",
    "Horror & Dark",
    "General Fiction",
    "Biography",
    "Self Improvement",
    "Tech & Business",
    "History & Society"
  ];

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function makeCoverButton(book, index) {
    const coverButton = makeElement("button", "book-cover-button");
    coverButton.type = "button";
    coverButton.setAttribute("aria-label", `Open dossier for ${book.title || "untitled book"}`);
    coverButton.addEventListener("click", () => openDossier(book, index));

    if (book.cover) {
      const image = document.createElement("img");
      image.className = "cover-image";
      image.src = book.cover;
      image.alt = `Cover of ${book.title || "untitled book"}`;
      image.loading = "lazy";
      image.onerror = () => {
        image.remove();
        coverButton.classList.add("book-cover-missing");
      };
      coverButton.append(image);
    }

    return coverButton;
  }

  function appendReadAction(parent, book, inDossier = false) {
    if (!book.file) return;

    const readLink = makeElement("a", `book-action icon-action ${inDossier ? "dossier-volume" : "file-action"}`);
    readLink.href = book.file;
    readLink.target = "_blank";
    readLink.rel = "noopener noreferrer";
    readLink.setAttribute("aria-label", "Read / Open book");
    readLink.dataset.tooltip = "Read / Open";
    const icon = document.createElement("img");
    icon.src = "assets/heraldic%20assets/TraceableHeraldicArt-Vol18/Book%2C%20Open%20%281%29.svg";
    icon.alt = "";
    icon.setAttribute("aria-hidden", "true");
    readLink.append(icon);
    parent.append(readLink);
  }

  function makeCollectionAction(book, status) {
    const key = bookKey(book);
    const currentEntry = collectionEntries[key];
    const currentStatus = currentEntry?.status || (currentEntry ? "read" : "");
    const isActive = currentStatus === status;
    const actionLabel = status === "read"
      ? (isActive ? "Remove from Read" : "Mark as Read")
      : (isActive ? "Remove from Wishlist" : "Add to Wishlist");
    const button = makeElement("button", `book-action icon-action collection-toggle${isActive ? " is-active" : ""}`);
    button.type = "button";
    button.setAttribute("aria-label", actionLabel);
    button.dataset.tooltip = actionLabel;
    const icon = document.createElement("img");
    icon.src = status === "read"
      ? "assets/heraldic%20assets/TraceableHeraldicArt-Vol18/Book%2C%20Closed%20%281%29.svg"
      : "assets/heraldic%20assets/TraceableHeraldicArt-Vol5/Heart%20%281%29.svg";
    icon.alt = "";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    button.addEventListener("click", () => {
      setCollectionStatus(book, status);
      saveCollection();
      renderBooks();
      renderCollection();
      renderDossier(book, books.indexOf(book));
    });
    return button;
  }

  function makeCard(book, index) {
    const card = makeElement("article", "folio");
    card.append(makeCoverButton(book, index));
    return card;
  }

  function renderDossier(book, index) {
    dossierContent.replaceChildren();
    const record = makeElement("div", "dossier-record");

    const coverPanel = makeElement("div", "dossier-cover-panel");
    if (book.cover) {
      const cover = document.createElement("img");
      cover.className = "dossier-cover";
      cover.src = book.cover;
      cover.alt = `Cover of ${book.title || "untitled book"}`;
      coverPanel.append(cover);
    } else {
      coverPanel.append(makeElement("div", "dossier-cover dossier-cover-placeholder"));
    }

    const key = bookKey(book);
    const readingTools = makeElement("div", "dossier-options");
    const currentEntry = collectionEntries[key];
    const currentStatus = currentEntry?.status || (currentEntry ? "read" : "");
    const readButton = makeCollectionAction(book, "read");
    const wishlistButton = makeCollectionAction(book, "wishlist");
    readingTools.append(readButton, wishlistButton);

    if (currentStatus === "read") {
      const rating = makeElement("div", "rating-control");
      const ratingLabel = makeElement("span", "rating-label", "Your rating");
      const ratingChoices = makeElement("div", "rating-choices");
      ratingChoices.setAttribute("role", "group");
      ratingChoices.setAttribute("aria-label", `Your rating for ${book.title || "this book"}`);
      const ratingValue = Number(currentEntry.rating) || 0;
      const ratingTitles = ["Hated it", "Didn't enjoy it", "It was okay", "Enjoyed it", "Loved it"];
      for (let value = 1; value <= 5; value += 1) {
        const ratingButton = makeElement("button", `rating-choice${value <= ratingValue ? " is-selected" : ""}`);
        ratingButton.type = "button";
        ratingButton.title = `${value} ${value === 1 ? "star" : "stars"} — ${ratingTitles[value - 1]}`;
        ratingButton.setAttribute("aria-label", ratingButton.title);
        ratingButton.setAttribute("aria-pressed", String(value === ratingValue));
        const star = document.createElement("img");
        star.src = "assets/heraldic%20assets/TraceableHeraldicArt-Vol5/Compass%20Star%20%281%29.svg";
        star.alt = "";
        star.setAttribute("aria-hidden", "true");
        ratingButton.append(star);
        ratingButton.addEventListener("click", () => {
          collectionEntries[key].rating = value;
          saveCollection();
          renderCollection();
          renderDossier(book, index);
        });
        ratingChoices.append(ratingButton);
      }
      rating.append(ratingLabel, ratingChoices);
      readingTools.append(rating);
    }
    appendReadAction(readingTools, book, true);
    coverPanel.append(readingTools);

    const details = makeElement("div", "dossier-details");
    details.append(
      makeElement("h2", "dossier-title", book.title || "Untitled"),
      makeElement("p", "dossier-byline", `By ${book.author || "Unknown author"}${book.year ? ` · ${book.year}` : ""}`)
    );

    const genreList = makeElement("div", "dossier-genres");
    genreList.setAttribute("aria-label", "Genres");
    genresFor(book).forEach((genre) => genreList.append(makeElement("span", "genre-tag", genre)));
    details.append(genreList, makeElement("div", "dossier-rule"));

    const fullBio = String(book.bio || "No description has been entered yet.");
    const shortBio = String(book.shortBio || "").trim() || (fullBio.length > 220 ? `${fullBio.slice(0, 217).trimEnd()}…` : fullBio);
    const description = makeElement("div", "dossier-description");
    const bioPreview = makeElement("p", "dossier-bio dossier-bio-preview", shortBio);
    const bioFull = makeElement("p", "dossier-bio dossier-bio-full", fullBio);
    bioFull.hidden = true;
    description.append(bioPreview, bioFull);
    if (fullBio !== shortBio) {
      const readMore = makeElement("button", "read-more-button", "Read more");
      readMore.type = "button";
      readMore.setAttribute("aria-expanded", "false");
      readMore.addEventListener("click", () => {
        const expanded = readMore.getAttribute("aria-expanded") === "true";
        readMore.setAttribute("aria-expanded", String(!expanded));
        bioPreview.hidden = !expanded;
        bioFull.hidden = expanded;
        readMore.textContent = expanded ? "Read more" : "Read less";
      });
      description.append(readMore);
    }
    details.append(description);

    record.append(coverPanel, details);

    dossierContent.append(record);
  }

  function setCollectionStatus(book, status) {
    const key = bookKey(book);
    const existing = collectionEntries[key];
    const existingStatus = existing?.status || (existing ? "read" : "");
    if (existingStatus === status) {
      delete collectionEntries[key];
      return;
    }
    collectionEntries[key] = {
      ...(existing || {}),
      status,
      rating: Number(existing?.rating) || 0,
      addedAt: Date.now()
    };
  }

  function openDossier(book, index) {
    renderDossier(book, index);
    dialog.showModal();
    closeButton.focus();
  }

  function renderFilters() {
    filters.replaceChildren();
    const allButton = makeElement("button", "filter-button", "All genres");
    allButton.type = "button";
    allButton.setAttribute("aria-pressed", String(activeGenres.size === 0));
    allButton.addEventListener("click", () => {
      activeGenres.clear();
      renderFilters();
      renderBooks();
    });
    filters.append(allButton);

    genres.forEach((genre) => {
      const button = makeElement("button", "filter-button", genre);
      button.type = "button";
      button.setAttribute("aria-pressed", String(activeGenres.has(genre)));
      button.addEventListener("click", () => {
        if (activeGenres.has(genre)) activeGenres.delete(genre);
        else activeGenres.add(genre);
        renderFilters();
        renderBooks();
      });
      filters.append(button);
    });
  }

  function renderBooks() {
    const query = search.value.trim().toLocaleLowerCase();
    const visibleBooks = books.filter((book) => {
      const bookGenres = genresFor(book);
      const matchesGenres = activeGenres.size === 0 || bookGenres.some((genre) => activeGenres.has(genre));
      const searchableText = [book.title, book.author, ...bookGenres, book.bio, book.year].join(" ").toLocaleLowerCase();
      return matchesGenres && searchableText.includes(query);
    });

    grid.replaceChildren(...visibleBooks.map((book) => makeCard(book, books.indexOf(book))));
    count.textContent = `${visibleBooks.length} ${visibleBooks.length === 1 ? "folio" : "folios"} · ${books.length} recorded`;
    emptyState.hidden = visibleBooks.length > 0;
  }

  function renderCollection() {
    const collected = books
      .map((book, index) => ({ book, index, entry: collectionEntries[bookKey(book)] }))
      .filter(({ entry }) => Boolean(entry));
    const sort = collectionSort.value;
    if (sort === "title") collected.sort((a, b) => String(a.book.title || "").localeCompare(String(b.book.title || "")));
    if (sort === "rating") collected.sort((a, b) => (Number(b.entry.rating) || 0) - (Number(a.entry.rating) || 0) || String(a.book.title || "").localeCompare(String(b.book.title || "")));
    if (sort === "recent") collected.sort((a, b) => (Number(b.entry.addedAt) || 0) - (Number(a.entry.addedAt) || 0));

    const read = collected.filter(({ entry }) => !entry.status || entry.status === "read");
    const wishlist = collected.filter(({ entry }) => entry.status === "wishlist");
    const spotlight = collected.filter(({ entry }) => Number(entry.rating) === 5);
    collectionCount.textContent = `${collected.length} ${collected.length === 1 ? "book" : "books"} saved`;
    collectionEmpty.hidden = collected.length > 0;
    collectionGrid.replaceChildren(...read.map(({ book, index }) => makeCard(book, index)));
    wishlistGrid.replaceChildren(...wishlist.map(({ book, index }) => makeCard(book, index)));
    spotlightGrid.replaceChildren(...spotlight.map(({ book, index }) => makeCard(book, index)));
    readCollectionEmpty.hidden = read.length > 0 || collected.length === 0;
    wishlistCollectionEmpty.hidden = wishlist.length > 0;
    spotlightCollectionEmpty.hidden = spotlight.length > 0;
  }

  function selectCollectionView(view) {
    collectionTabs.forEach((tab) => {
      const selected = tab.dataset.collectionView === view;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    collectionPanels.forEach((panel) => {
      panel.hidden = panel.id !== `${view}-panel`;
    });
  }

  search.addEventListener("input", renderBooks);
  collectionSort.value = loadSortPreference();
  collectionSort.addEventListener("change", () => {
    try {
      localStorage.setItem(sortStorageKey, collectionSort.value);
    } catch {
      // Sorting still applies for this visit if browser storage is disabled.
    }
    renderCollection();
  });
  collectionTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectCollectionView(tab.dataset.collectionView));
    tab.addEventListener("keydown", (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === "Home" ? 0
        : event.key === "End" ? collectionTabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + collectionTabs.length) % collectionTabs.length;
      collectionTabs[nextIndex].focus();
      selectCollectionView(collectionTabs[nextIndex].dataset.collectionView);
    });
  });
  window.addEventListener("hashchange", updateRoute);
  navLinks.forEach((link) => link.addEventListener("click", () => {
    if (link.hash === "#search") window.setTimeout(() => search.focus(), 0);
  }));
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  const copyrightDialog = document.querySelector("#copyright-dialog");
  const copyrightButton = document.querySelector("#copyright-button");
  const copyrightClose = copyrightDialog.querySelector(".dossier-close");
  copyrightButton.addEventListener("click", () => copyrightDialog.showModal());
  copyrightClose.addEventListener("click", () => copyrightDialog.close());
  copyrightDialog.addEventListener("click", (event) => {
    if (event.target === copyrightDialog) copyrightDialog.close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== search && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      search.focus();
    }
    if (event.key === "Escape" && document.activeElement === search) {
      search.value = "";
      renderBooks();
      search.blur();
    }
  });

  renderFilters();
  updateRoute();
  renderBooks();
  renderCollection();
})();