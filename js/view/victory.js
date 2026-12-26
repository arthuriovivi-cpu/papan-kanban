// Semua tugas sudah ditumpuk: map-mapnya memantul keluar dari tumpukan dan
// meninggalkan jejak, seperti saat menang solitaire.

import { isCalm } from "./motion.js";

const GRAVITY = 1500; // px per detik kuadrat
const BOUNCE = 0.78;
const EVERY = 260; // ms antar map
const LONGEST = 9000; // ms

export function celebrate(cards, origin) {
  if (isCalm() || document.querySelector(".victory")) return;
  const canvas = document.createElement("canvas");
  const ratio = Math.min(2, devicePixelRatio);
  canvas.className = "victory";
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);

  const width = Math.min(150, innerWidth * 0.3);
  const height = width * 0.62;
  const start = origin.getBoundingClientRect();
  const colors = cards.map((card) => {
    const style = getComputedStyle(card);
    return { front: style.getPropertyValue("--front"), back: style.getPropertyValue("--back") };
  });
  const count = Math.max(10, Math.min(20, cards.length * 2));
  const folders = Array.from({ length: count }, (_, i) => ({
    ...colors[i % colors.length],
    x: Math.max(0, Math.min(innerWidth - width, start.left + start.width / 2 - width / 2)),
    y: Math.min(start.top, innerHeight - height * 1.6),
    // Bergantian ke kiri dan ke kanan, lebih sering ke sisi yang lapang.
    across: (i % 3 === 2 ? 1 : -1) * (150 + Math.random() * 330) * (start.left > 60 ? 1 : 0.7),
    down: -200 - Math.random() * 420,
    born: i * EVERY,
  }));

  let began = 0;
  let last = 0;
  let frame = requestAnimationFrame(function draw(now) {
    began ||= now;
    // Jejaknya dibuat rapat dengan langkah kecil, berapa pun kecepatan layarnya.
    const until = Math.min(now - began, last + 60);
    for (; last < until; last += 1000 / 90) for (const folder of folders) move(folder, last);
    const done = folders.every(({ x }) => x < -width || x > innerWidth);
    if (done || last > LONGEST) stop();
    else frame = requestAnimationFrame(draw);
  });

  function move(folder, time) {
    if (time < folder.born || folder.x < -width || folder.x > innerWidth) return;
    const seconds = 1 / 90;
    folder.down += GRAVITY * seconds;
    folder.x += folder.across * seconds;
    folder.y += folder.down * seconds;
    if (folder.y > innerHeight - height) {
      folder.y = innerHeight - height;
      folder.down *= -BOUNCE;
    }
    drawFolder(context, folder, width, height);
  }

  function stop() {
    cancelAnimationFrame(frame);
    canvas.removeEventListener("pointerdown", stop);
    removeEventListener("keydown", stop, true);
    canvas
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" })
      .finished.finally(() => canvas.remove());
  }
  // Boleh dilewati kapan saja. Kanvasnya menahan ketukan, supaya map di baliknya tidak terbuka.
  canvas.addEventListener("pointerdown", stop);
  addEventListener("keydown", stop, true);
}

function drawFolder(context, { x, y, front, back }, width, height) {
  const tab = height * 0.17;
  context.lineWidth = 1;
  context.strokeStyle = "rgb(0 0 0 / 0.35)";
  context.fillStyle = back;
  context.beginPath();
  context.moveTo(x + 4, y + tab);
  context.lineTo(x + 9, y);
  context.lineTo(x + width * 0.42, y);
  context.lineTo(x + width * 0.48, y + tab);
  context.lineTo(x + width, y + tab);
  context.lineTo(x + width, y + height);
  context.lineTo(x, y + height);
  context.lineTo(x, y + tab);
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = front;
  context.fillRect(x, y + tab * 1.5, width, height - tab * 1.5);
  context.strokeRect(x, y + tab * 1.5, width, height - tab * 1.5);
}
