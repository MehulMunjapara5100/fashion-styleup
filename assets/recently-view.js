class RecentlyViewed extends HTMLElement {
  constructor() {
    super();
    this.storageKey = "recently_viewed_products";
    this.currentHandle = this.dataset.handle;

    if (this.currentHandle) {
      this.trackProduct();
      this.renderProducts();
    }
  }

  trackProduct() {
    let products = localStorage.getItem(this.storageKey)
      ? JSON.parse(localStorage.getItem(this.storageKey))
      : [];
    products = products.filter((handle) => handle !== this.currentHandle);
    products.unshift(this.currentHandle);
    localStorage.setItem(this.storageKey, JSON.stringify(products.slice(0, 8)));
  }

  async renderProducts() {
    let products = localStorage.getItem(this.storageKey)
      ? JSON.parse(localStorage.getItem(this.storageKey))
      : [];
    products = products.filter((handle) => handle !== this.currentHandle);

    if (!products.length) return;

    const url = `?/sections=recently-view&handles=${products.join(",")}`;
    console.log(url);

    const response = await fetch(url);
    const data = await response.text();
    const html = new DOMParser().parseFromString(data, "text/html");

    const recentlyViewProducts = html.querySelector(
      "recently-viewed-products .product-grid",
    );
    if (recentlyViewProducts) {
      document.querySelector(
        "recently-viewed-products .product-grid",
      ).innerHTML = recentlyViewProducts.innerHTML;
    } else {
      console.error("No recently-view-products element found in the response.");
    }
  }
  catch(error) {
    console.error("Error fetching section:", error);
  }
}

customElements.define("recently-viewed-products", RecentlyViewed);

document.addEventListener("DOMContentLoaded", () => {
  new RecentlyViewed();
});
