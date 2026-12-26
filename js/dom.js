export const $ = (id) => document.getElementById(id);

/** el("button", { class: "next", type: "button" }, "Mulai") */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === true) node.setAttribute(name, "");
    else if (value !== false && value !== null && value !== undefined)
      node.setAttribute(name, value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

/** Menulis ulang teks yang sama bisa membuat pembaca layar mengulanginya, jadi dicek dulu. */
export function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/** Susun anak-anak `parent` persis seperti `nodes`, tanpa menyentuh yang sudah pas. */
export function arrange(parent, nodes) {
  nodes.forEach((node, index) => {
    if (parent.children[index] !== node) parent.insertBefore(node, parent.children[index] ?? null);
  });
  while (parent.children.length > nodes.length) parent.lastElementChild.remove();
}

/** Tinggi kotak tulisan mengikuti isinya. */
export function autoGrow(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

/** Klik di luar isi dialog menutupnya, asal tekanannya juga dimulai di luar. */
export function closeFromOutside(dialog, close = () => dialog.close()) {
  const isOutside = ({ target, clientX: x, clientY: y }) => {
    const { left, right, top, bottom } = dialog.firstElementChild.getBoundingClientRect();
    return target === dialog && (x < left || x > right || y < top || y > bottom);
  };
  let began = false;
  dialog.addEventListener("pointerdown", (event) => {
    began = isOutside(event);
  });
  dialog.addEventListener("click", (event) => {
    if (began && isOutside(event)) close();
  });
}

/** Judul panjang cukup disebut awalnya. */
export const shorten = (text, most) =>
  text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`;
