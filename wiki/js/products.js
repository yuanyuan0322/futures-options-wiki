document.addEventListener("DOMContentLoaded", () => {
  const tabs = document.querySelectorAll(".exchange-tabs button");
  const panels = document.querySelectorAll(".product-table-wrap");

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.target).classList.add("active");
    });
  });
});
