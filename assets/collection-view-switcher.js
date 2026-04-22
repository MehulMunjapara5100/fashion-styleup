(function () {
  const STORAGE_KEY = "cc_collection_view";
  const VIEWS = { two: "2", three: "3", four: "4", list: "list" };

  const selectors = {
    container: ".collection-grid-container",
    grid: ".collection-grid-container #product-grid",
    toolbar: ".collection-view-switcher-toolbar",
    btn: ".collection-view-switcher__btn",
    card: ".grid__item .card-wrapper .card",
  };

  function getStoredView() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return Object.values(VIEWS).includes(v) ? v : null;
    } catch (_) {
      return null;
    }
  }

  function setStoredView(view) {
    try {
      localStorage.setItem(STORAGE_KEY, view);
    } catch (_) {}
  }

  function applyView(view) {
    const container = document.querySelector(selectors.container);
    const grid = document.querySelector(selectors.grid);
    if (!container || !grid) return;

    grid.className = grid.className
      .replace(/\bgrid--(1|2|3|4)-col-desktop\b/g, "")
      .replace(/\bproduct-grid--list\b/g, "")
      .trim();
    container.classList.remove("collection-grid-container--list");

    const cards = grid.querySelectorAll(selectors.card);

    if (view === VIEWS.list) {
      grid.classList.add("grid--1-col-desktop", "product-grid--list");
      container.classList.add("collection-grid-container--list");
      cards.forEach((card) => card.classList.add("card--horizontal"));
    } else {
      grid.classList.add("grid--" + view + "-col-desktop");
      cards.forEach((card) => card.classList.remove("card--horizontal"));
    }

    updateButtons(view);
    setStoredView(view);
  }

  function updateButtons(activeView) {
    document.querySelectorAll(selectors.btn).forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        btn.getAttribute("data-view") === activeView ? "true" : "false",
      );
    });
  }

  function getAvailableViews() {
    const views = new Set();
    document.querySelectorAll(selectors.btn).forEach((btn) => {
      const view = btn.getAttribute("data-view");
      if (view) views.add(view);
    });
    return Array.from(views);
  }

  function bindEvents() {
    document.querySelectorAll(selectors.btn).forEach((btn) => {
      if (btn.dataset.eventBound === "true") return;

      btn.addEventListener("click", function () {
        const view = this.getAttribute("data-view");
        if (view) applyView(view);
      });

      btn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const view = this.getAttribute("data-view");
          if (view) applyView(view);
        }
      });

      btn.dataset.eventBound = "true";
    });
  }

  function init() {
    const container = document.querySelector(selectors.container);
    const grid = document.querySelector(selectors.grid);
    if (!container || !grid) return;

    const availableViews = getAvailableViews();
    if (availableViews.length === 0) return;

    let initialView = getStoredView();

    if (!initialView || !availableViews.includes(initialView)) {
      const liquidDefault = container.getAttribute("data-default-view");

      if (liquidDefault && availableViews.includes(liquidDefault)) {
        initialView = liquidDefault;
      } else {
        initialView = VIEWS.three;
      }
    }

    applyView(initialView);
    bindEvents();
  }

  function onProductGridUpdated() {
    const availableViews = getAvailableViews();
    if (availableViews.length === 0) return;

    const stored = getStoredView();
    const view =
      stored && availableViews.includes(stored)
        ? stored
        : availableViews[0] || VIEWS.four;

    applyView(view);
    bindEvents();
  }

  function onGridContentAdded() {
    if (getStoredView() !== VIEWS.list) return;
    document
      .querySelectorAll(selectors.card + ":not(.card--horizontal)")
      .forEach((card) => {
        card.classList.add("card--horizontal");
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  document.addEventListener(
    "collection:productGridUpdated",
    onProductGridUpdated,
  );

  window.CollectionViewSwitcher = {
    applyView,
    getStoredView,
    onGridContentAdded,
    onProductGridUpdated,
  };
})();
