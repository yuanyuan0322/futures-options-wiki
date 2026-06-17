document.addEventListener("DOMContentLoaded", () => {
  const navWrap = document.querySelector(".nav-wrap");
  const toggle = document.querySelector(".nav-toggle");
  const navButtons = document.querySelectorAll(".nav-links button[data-view]");
  const views = document.querySelectorAll(".view");

  if (toggle && navWrap) {
    toggle.addEventListener("click", () => navWrap.classList.toggle("open"));
  }

  function showView(name) {
    views.forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
    navButtons.forEach((b) => b.classList.toggle("active", b.dataset.view === name));
    navWrap.classList.remove("open");
    window.scrollTo(0, 0);
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });

  document.querySelectorAll(".brand[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });

  document.querySelectorAll(".feature-card[data-goto]").forEach((card) => {
    card.addEventListener("click", () => showView(card.dataset.goto));
  });

  // 基础知识页内侧边导航：点击滚动到对应章节，滚动时高亮当前章节
  const basicsNav = document.getElementById("basics-nav");
  if (basicsNav) {
    const navItems = basicsNav.querySelectorAll("button");
    const sections = Array.from(navItems).map((btn) => document.getElementById(btn.dataset.target));

    navItems.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.target);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const onScroll = () => {
      const basicsView = document.getElementById("view-basics");
      if (!basicsView.classList.contains("active")) return;
      let activeIdx = 0;
      sections.forEach((sec, i) => {
        if (sec && sec.getBoundingClientRect().top - 100 <= 0) activeIdx = i;
      });
      navItems.forEach((b, i) => b.classList.toggle("active", i === activeIdx));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
});
