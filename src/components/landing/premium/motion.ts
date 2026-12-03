/**
 * Mouvement de la page, sans bibliothèque.
 * La fonction doit rester autonome (aucune référence externe) et renvoie son nettoyage.
 * Sans JavaScript, tout le contenu reste visible : on ne masque qu'après avoir posé `anime`.
 */
export function initMotion(root: HTMLElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  root.classList.add("anime");

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("vu");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  root.querySelectorAll("[data-reveal]").forEach((el) => observer.observe(el));

  let attente = 0;
  const defiler = () => {
    if (attente) return;
    attente = requestAnimationFrame(() => {
      attente = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      root.style.setProperty("--progres", String(max > 0 ? window.scrollY / max : 0));
      root.style.setProperty("--defile", String(Math.min(window.scrollY, 900)));
    });
  };
  window.addEventListener("scroll", defiler, { passive: true });
  defiler();

  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", defiler);
    if (attente) cancelAnimationFrame(attente);
    root.classList.remove("anime");
  };
}
