(() => {
  const section = document.querySelector("#private-calculator");
  const region = section.querySelector(".calc-geography strong").textContent;
  const form = section.querySelector(".calc-form");
  const stages = [...form.querySelectorAll("[data-step]")];
  const progress = [...section.querySelectorAll(".calc-progress li")];
  const error = form.querySelector("#calc-error");
  const heading = form.querySelector("#calc-stage-title");
  const area = form.querySelector("#calc-area");
  const unknown = form.elements.areaUnknown;
  const units = form.elements["calc-unit"];
  const details = form.querySelector("#calc-access-details");
  const next = form.querySelector("button[type=submit]");
  const back = form.querySelector("[data-calc-back]");
  const download = form.querySelector("a[download]");
  const draftNote = form.querySelector("#calc-draft-note");
  const summaries = [...section.querySelectorAll(".calc-parameters")];
  const summaryMobile = section.querySelector(".calc-summary-mobile");
  const titles = ["Площадь участка", "Что растёт на участке?", "Подъезд и дополнительные работы", "Проверьте параметры участка"];
  const titlesByField = { vegetation: "Растительность", density: "Плотность", access: "Подъезд" };
  let step = 0;
  let draft = false;
  let attempted = false;
  let unit = units.value;
  let storedArea = area.value;

  function setButtonText(button, value) {
    const text = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
    text.textContent = " " + value + " ";
  }

  function choice(key) {
    return form.querySelector('[name="calc-' + key + '"]:checked');
  }

  function getRows() {
    const squareMeters = plotArea.parse(storedArea, unit);
    const areaLabel = unknown.checked ? "Площадь не определена"
      : squareMeters === null ? null : plotArea.format(squareMeters) + " м² · " + plotArea.format(squareMeters / 10000) + " га";
    const rows = [["Площадь", areaLabel]];
    for (const [field, label] of Object.entries(titlesByField)) {
      rows.push([label, choice(field)?.getAttribute("aria-label") ?? null]);
    }
    if (choice("access")?.value === "limited" && details.value.trim()) {
      rows.push(["Особенности подъезда", details.value.trim()]);
    }
    const extras = [...form.querySelectorAll('[name="calc-extra"]:checked')]
      .map(input => input.nextElementSibling.textContent);
    rows.push(["Дополнительные работы", extras.join(", ") || "Не выбраны"]);
    rows.push(["Регион работ", region]);
    return rows;
  }

  function updateSummary(rows) {
    const listItems = rows.map(([label, value]) => {
      const item = document.createElement("div");
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = value ?? "Не указано";
      definition.dataset.empty = value === null;
      item.append(term, definition);
      return item;
    });
    for (const list of summaries) list.replaceChildren(...listItems.map(item => item.cloneNode(true)));
    summaryMobile.querySelector("small").textContent =
      rows.slice(0, 4).map(row => row[1]).filter(Boolean).slice(0, 3).join(" · ") || "Параметры пока не указаны";
    const plotLabel = section.querySelector(".calc-plot-value");
    plotLabel.textContent = rows[0][1] ?? "";
    plotLabel.hidden = rows[0][1] === null;
  }

  function validate() {
    if (step === 0 && !unknown.checked && plotArea.parse(storedArea, unit) === null) {
      return ["Введите положительную площадь, например 600 или 0,06.", area];
    }
    if (step === 1 && (!choice("vegetation") || !choice("density"))) {
      const missing = choice("vegetation") ? "density" : "vegetation";
      return ["Выберите тип и плотность растительности.", form.querySelector('[name="calc-' + missing + '"]')];
    }
    if (step === 2 && !choice("access")) {
      return ["Укажите, сможет ли техника подъехать к участку.", form.querySelector('[name="calc-access"]')];
    }
    return [];
  }

  function render(focusHeading = false) {
    const result = step === stages.length - 1;
    const [message] = attempted ? validate() : [];
    const rows = getRows();
    error.hidden = !message;
    if (error.textContent !== (message ?? "")) error.textContent = message ?? "";
    area.setAttribute("aria-invalid", Boolean(message && step === 0));
    area.setAttribute("aria-describedby", message && step === 0 ? "calc-error calc-area-help" : "calc-area-help");
    area.disabled = unknown.checked;
    units[0].closest("fieldset").disabled = unknown.checked;
    if (unknown.checked) area.removeAttribute("placeholder");
    else area.placeholder = unit === "ha" ? "0,06" : "600";
    details.closest(".calc-field").hidden = choice("access")?.value !== "limited";
    stages.forEach((stage, index) => {
      stage.hidden = index !== step;
      progress[index].dataset.completed = index < step;
      if (index === step) progress[index].setAttribute("aria-current", "step");
      else progress[index].removeAttribute("aria-current");
    });
    section.querySelector(".calc-summary-desktop").hidden = result;
    summaryMobile.hidden = result;
    section.querySelector("[data-calc-next]").hidden = !result;
    form.querySelector(".calc-actions").classList.toggle("calc-result-actions", result && !draft);
    heading.textContent = draft ? "Черновик заявки" : titles[step];
    back.hidden = step === 0;
    next.hidden = draft;
    download.hidden = !draft;
    setButtonText(back, draft ? "К результату" : "Назад");
    setButtonText(next, result ? "Подготовить черновик" : "Далее");
    if (result) next.setAttribute("aria-describedby", draftNote.id);
    else next.removeAttribute("aria-describedby");
    draftNote.textContent = (draft ? "Черновик доступен для скачивания. " : "") + "Отправка заявки пока недоступна.";
    if (draft) {
      const lines = ["ГЕОСПИЛ — параметры участка", ...rows.map(([label, value]) => label + ": " + value)];
      download.href = "data:text/plain;charset=utf-8," + encodeURIComponent(lines.join("\r\n"));
    } else download.removeAttribute("href");
    updateSummary(rows);
    if (focusHeading) heading.focus();
  }

  form.addEventListener("input", event => {
    if (event.target === area) storedArea = area.value;
    if (event.target === area || event.target === details) render();
  });
  form.addEventListener("change", event => {
    if (event.target.name === "calc-unit") {
      const newUnit = units.value;
      storedArea = plotArea.convert(storedArea, unit, newUnit);
      unit = newUnit;
      area.value = storedArea;
    }
    if (event.target === unknown) area.value = unknown.checked ? "" : storedArea;
    render();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (draft) return;
    const [message, target] = validate();
    attempted = Boolean(message);
    if (message) {
      render();
      target.focus();
      return;
    }
    if (step === stages.length - 1) draft = true;
    else step++;
    render(true);
  });
  back.addEventListener("click", () => {
    attempted = false;
    if (draft) draft = false;
    else step--;
    render(true);
  });
  render();
})();
