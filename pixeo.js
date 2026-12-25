const screenImage = document.querySelector(".screen img");
for (const step of document.querySelectorAll(".guide details")) {
  step.addEventListener("toggle", () => {
    if (!step.open) return;
    screenImage.src = "images/pixeo/" + step.dataset.shot + ".webp";
    screenImage.alt = step.dataset.alt;
  });
}

const preview = document.querySelector("#preview");
const screenshot = preview.querySelector("img");
for (const link of document.querySelectorAll(".gallery a")) {
  link.setAttribute("aria-haspopup", "dialog");
  link.setAttribute("aria-label", link.textContent.trim().replace(/\s+/g, " ") + " — view screenshot");
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    screenshot.src = link.href;
    screenshot.alt = link.dataset.alt;
    preview.showModal();
  });
}

const round = document.querySelector("#round");
const play = document.querySelector("#try");
const again = document.querySelector("#again");
const canvas = round.querySelector("canvas");
const context = canvas.getContext("2d");
const points = round.querySelector(".points");
const choices = round.querySelector(".choices");
const result = round.querySelector(".result");
const samples = [
  { image: "panda", answer: "Panda", options: ["Tiger", "Lion", "Panda", "Cat"] },
  { image: "donut", answer: "Donut", options: ["Donut", "Pizza", "Taco", "Sushi"] },
  { image: "rocket", answer: "Rocket", options: ["Car", "Train", "Plane", "Rocket"] },
];
// Use the same resolution steps and point values as the iOS game.
const steps = [8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 112, 128];
let index = 0;
let timer;
let art;

round.addEventListener("close", () => {
  clearInterval(timer);
  art.onload = art.onerror = null;
});

function startRound() {
  const sample = samples[index];
  art = new Image();
  let step = 0;
  let score = 1000;
  again.hidden = true;
  choices.replaceChildren();
  result.textContent = "";
  points.textContent = "Loading…";
  context.clearRect(0, 0, canvas.width, canvas.height);
  canvas.setAttribute("aria-label", "Pixel art coming into focus");

  function draw(size) {
    canvas.width = canvas.height = size;
    context.imageSmoothingQuality = "high";
    context.drawImage(art, 0, 0, size, size);
  }

  function finish(guess) {
    clearInterval(timer);
    draw(art.naturalWidth);
    canvas.setAttribute("aria-label", sample.answer);
    choices.replaceChildren();
    points.textContent = guess === sample.answer ? "+" + score + " PTS" : "0 PTS";
    result.textContent = guess === sample.answer ? "Correct! " + sample.answer + "." :
      (guess ? "Not quite. " : "Time’s up! ") + "The answer was " + sample.answer + ".";
    index = (index + 1) % samples.length;
    again.hidden = false;
    again.focus();
  }

  function sharpen() {
    if (step === steps.length - 1) {
      finish(null);
      return;
    }
    draw(steps[step]);
    score = Math.floor(1000 * (steps.length - 1 - step) / (steps.length - 1));
    points.textContent = score + " PTS";
    step++;
  }

  art.onload = () => {
    art.onload = art.onerror = null;
    if (!round.open) return;
    for (const option of sample.options) {
      const button = document.createElement("button");
      button.textContent = option;
      button.addEventListener("click", () => finish(option));
      choices.append(button);
    }
    choices.firstChild.focus();
    sharpen();
    timer = setInterval(sharpen, 500);
  };
  art.onerror = () => {
    points.textContent = "Couldn’t load the picture.";
    again.hidden = false;
  };
  art.src = "images/pixeo/" + sample.image + ".webp";
}

play.hidden = false;
play.addEventListener("click", () => {
  round.showModal();
  startRound();
});
again.addEventListener("click", startRound);
