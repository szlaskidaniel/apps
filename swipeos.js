// One sample decision from tutorial_2 in SwipeOS.
const incident = document.querySelector(".incident");
const art = incident.querySelector("img");
const promptText = incident.querySelector("p");
const choices = incident.querySelector(".choices");
const outcomes = {
  retry: { src: art.src, alt: art.alt, text: promptText.textContent },
  bed: {
    src: "images/swipeos/upgrade.webp",
    alt: "The OS gets to work while the user sleeps.",
    text: "Power +4 · RAM 0 · Heat −5 · Mood −10"
  },
  play: {
    src: "images/swipeos/battery.webp",
    alt: "The exhausted OS looks up at a draining battery.",
    text: "Power −15 · RAM +8 · Heat +12 · Mood +15"
  }
};

const bed = choices.querySelector('[data-choice="bed"]');
const play = choices.querySelector('[data-choice="play"]');
const retry = choices.querySelector('[data-choice="retry"]');

function decide(choice) {
  const outcome = outcomes[choice];
  art.src = outcome.src;
  art.alt = outcome.alt;
  promptText.textContent = outcome.text;
  const choosing = choice === "retry";
  bed.hidden = play.hidden = !choosing;
  retry.hidden = choosing;
  (choosing ? bed : retry).focus({ preventScroll: true });
}

choices.hidden = false;
for (const button of choices.children) {
  button.onclick = () => decide(button.dataset.choice);
}
onHorizontalSwipe(art, direction => {
  if (retry.hidden) decide(direction < 0 ? "bed" : "play");
});
