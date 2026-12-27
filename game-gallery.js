// The links still open the full-size captures without dialog support.
const shots = [...document.querySelectorAll(".gallery a")];
const viewer = document.createElement("dialog");

if (shots.length && viewer.showModal) {
  viewer.setAttribute("aria-label", "Gameplay screenshots");
  viewer.innerHTML = `
    <img alt="">
    <div class="viewer-controls">
      <button type="button" aria-label="Previous screenshot">←</button>
      <span aria-live="polite"></span>
      <button type="button" aria-label="Next screenshot">→</button>
      <button type="button" aria-label="Close screenshots" autofocus>×</button>
    </div>`;
  document.body.append(viewer);

  const image = viewer.querySelector("img");
  const [previous, next, closeButton] = viewer.querySelectorAll("button");
  let current = 0;

  function show(index) {
    current = (index + shots.length) % shots.length;
    image.src = shots[current].href;
    image.alt = shots[current].querySelector("img").alt;
    viewer.querySelector("span").textContent = `${current + 1} / ${shots.length}`;
  }

  shots.forEach((shot, index) => {
    shot.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(index);
      viewer.showModal();
    });
  });
  previous.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  closeButton.onclick = () => viewer.close();
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
  onHorizontalSwipe(image, direction => show(current - direction));
}

function onHorizontalSwipe(element, handleSwipe) {
  let start;
  element.draggable = false;
  element.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) {
      start = null;
      return;
    }
    start = event;
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener("pointercancel", () => { start = null; });
  element.addEventListener("pointerup", event => {
    if (start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) handleSwipe(Math.sign(dx));
  });
}
