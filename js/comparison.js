(() => {
  const scene = document.querySelector(".comparison-scene");
  const range = scene.querySelector("input");
  const status = scene.querySelector(".comparison-status");
  const before = scene.querySelector(".comparison-label-before");
  const after = scene.querySelector(".comparison-label-after");
  let drag = null;

  function render() {
    const value = range.valueAsNumber;
    scene.style.setProperty("--comparison-split", (100 - value) + "%");
    scene.dataset.edge = value === 0 || value === 100;
    before.hidden = value > 85;
    after.hidden = value < 18;
    range.setAttribute("aria-valuetext", value === 0 ? "До расчистки"
      : value === 100 ? "После расчистки" : value + "% кадра после расчистки");
  }

  const images = [...scene.querySelectorAll("img")];
  scene.dataset.ready = "false";
  range.disabled = true;
  status.hidden = false;
  status.textContent = "Загрузка изображений…";
  Promise.all(images.map(image => image.decode())).then(() => {
    scene.dataset.ready = "true";
    range.disabled = false;
    status.hidden = true;
  }).catch(() => {
    status.textContent = "Сравнение недоступно. Обновите страницу, чтобы повторить загрузку.";
  });

  function moveSplit(event) {
    const { left, width } = scene.getBoundingClientRect();
    const fraction = (event.clientX - left) / width;
    range.value = Math.max(0, Math.min(100, Math.round(100 * (1 - fraction))));
    render();
  }

  range.addEventListener("input", render);
  scene.addEventListener("pointerdown", event => {
    if (range.disabled || !event.isPrimary || event.button !== 0) return;
    const mouse = event.pointerType === "mouse";
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: mouse ? "horizontal" : null };
    if (mouse) {
      scene.setPointerCapture(event.pointerId);
      range.focus({ preventScroll: true });
      moveSplit(event);
    }
  });
  scene.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.axis) {
      const dx = Math.abs(event.clientX - drag.x);
      const dy = Math.abs(event.clientY - drag.y);
      if (Math.max(dx, dy) < 7) return;
      drag.axis = dx > dy ? "horizontal" : "vertical";
    }
    if (drag.axis === "horizontal") moveSplit(event);
  });
  scene.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.axis !== "vertical") moveSplit(event);
    drag = null;
  });
  scene.addEventListener("lostpointercapture", () => { drag = null; });
  scene.addEventListener("pointercancel", () => { drag = null; });
  render();
})();
