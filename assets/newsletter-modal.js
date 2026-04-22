document.addEventListener("DOMContentLoaded", () => {
  const modal = document.querySelector("#newsletter-modal");
  if (!modal) return;

  const closeBtn = modal.querySelector(".newsletter-modal__close");
  const overlay = modal.querySelector(".newsletter-modal__overlay");

  const delayAttr = modal.getAttribute("data-delay");
  const delay = delayAttr ? parseInt(delayAttr, 10) : 4000;

  const isFormSubmitted = window.location.hash === "#NewsletterModalForm";

  if (isFormSubmitted) {
    modal.classList.add("is-active");
    document.body.classList.add("newsletter-modal-open");
  } else if (!localStorage.getItem("newsletter_dismissed")) {
    setTimeout(() => {
      if (!localStorage.getItem("newsletter_dismissed")) {
        modal.classList.add("is-active");
        document.body.classList.add("newsletter-modal-open");
      }
    }, delay);
  }

  const dismissModal = () => {
    modal.classList.remove("is-active");
    document.body.classList.remove("newsletter-modal-open");
    localStorage.setItem("newsletter_dismissed", "true");
  };

  if (closeBtn) {
    closeBtn.addEventListener("click", dismissModal);
  }

  if (overlay) {
    overlay.addEventListener("click", dismissModal);
  }

  // Also dismiss if Esc key pressed
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-active")) {
      dismissModal();
    }
  });
});
