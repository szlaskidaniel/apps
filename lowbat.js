const gallery = document.querySelector(".gallery");
const controls = document.querySelector(".controls");
const [previous, next] = controls.querySelectorAll("button");

function updateControls() {
  previous.disabled = gallery.scrollLeft <= 1;
  next.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 1;
}

for (const button of [previous, next]) {
  button.addEventListener("click", () => {
    const [first, second] = gallery.children;
    const step = second.offsetLeft - first.offsetLeft;
    gallery.scrollBy({ left: Number(button.dataset.step) * step });
  });
}

controls.hidden = false;
gallery.addEventListener("scroll", updateControls);
new ResizeObserver(updateControls).observe(gallery);
updateControls();
