(() => {
  const section = document.querySelector("#corporate-solutions");
  const trigger = section.querySelector('[aria-haspopup="dialog"]');
  const dialog = section.querySelector(".business-dialog");
  const title = dialog.querySelector("#inquiry-title");
  const form = dialog.querySelector("form");
  const result = dialog.querySelector(".inquiry-result");
  const download = result.querySelector("a[download]");
  const fields = form.elements;
  const attachments = [];
  const mimeTypes = {
    pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  };
  const allowedRegions = new Set([...fields.region.options].map(option => option.value).filter(Boolean));
  const errorFields = ["organization", "contact", "phone", "email", "region", "area"];
  const errorNodes = Object.fromEntries(errorFields.map(name => {
    const note = document.createElement("small");
    note.className = "inquiry-error";
    note.id = "inquiry-error-" + name;
    note.role = "alert";
    note.hidden = true;
    fields[name].closest("label").after(note);
    return [name, note];
  }));
  const documents = fields.brief.closest("fieldset");
  const fileErrors = document.createElement("ul");
  fileErrors.className = "inquiry-error";
  fileErrors.role = "alert";
  fileErrors.hidden = true;
  const filesList = document.createElement("ul");
  filesList.className = "inquiry-file-list";
  filesList.setAttribute("aria-label", "Прикреплённые файлы");
  filesList.hidden = true;
  documents.append(fileErrors, filesList);
  let attempted = false;
  let unit = fields.unit.value;

  const value = name => fields[name].value.trim();
  const optional = name => value(name) || undefined;

  function validate() {
    const errors = {};
    const phone = value("phone");
    const email = value("email");
    if (!value("organization")) errors.organization = "Укажите название организации.";
    if (!value("contact")) errors.contact = "Укажите контактное лицо.";
    if (!phone && !email) errors.phone = "Укажите телефон или электронную почту.";
    if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))) {
      errors.phone = "Проверьте телефон. Нужны от 7 до 15 цифр.";
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Проверьте адрес электронной почты.";
    if (!allowedRegions.has(value("region"))) errors.region = "Выберите регион Центрального федерального округа.";
    if (!fields.areaUnknown.checked && value("area") && plotArea.parse(value("area"), unit) === null) {
      errors.area = "Укажите положительную площадь или отметьте, что она неизвестна.";
    }
    return errors;
  }

  function renderErrors(errors) {
    for (const name of errorFields) {
      const field = fields[name];
      const note = errorNodes[name];
      const message = errors[name] ?? "";
      note.hidden = !message;
      if (note.textContent !== message) note.textContent = message;
      field.setAttribute("aria-invalid", Boolean(message));
      const description = [message && note.id, name === "region" && "inquiry-region-help"].filter(Boolean).join(" ");
      if (description) field.setAttribute("aria-describedby", description);
      else field.removeAttribute("aria-describedby");
    }
  }

  function showFiles(errors = [], focusIndex = null) {
    fileErrors.replaceChildren(...errors.map(message => {
      const row = document.createElement("li");
      row.textContent = message;
      return row;
    }));
    fileErrors.hidden = !errors.length;
    filesList.replaceChildren(...attachments.map(({file}, index) => {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const size = document.createElement("small");
      const remove = document.createElement("button");
      size.textContent = file.size < 1024 ? file.size + " Б" : plotArea.format(Math.round(file.size / 102.4) / 10) + " КиБ";
      label.append(file.name + " ", size);
      remove.type = "button";
      remove.className = "inquiry-close";
      remove.setAttribute("aria-label", "Удалить " + file.name);
      remove.append(dialog.querySelector("button[aria-label='Закрыть форму'] svg").cloneNode(true));
      remove.addEventListener("click", () => {
        attachments.splice(index, 1);
        showFiles([], index);
      });
      row.append(label, remove);
      return row;
    }));
    filesList.hidden = !attachments.length;
    if (focusIndex !== null) {
      const buttons = filesList.querySelectorAll("button");
      (buttons[Math.min(focusIndex, buttons.length - 1)] || fields.brief).focus();
    }
  }

  function attach(field) {
    const errors = [];
    for (const file of field.files) {
      const extension = file.name.includes(".") && file.name.split(".").at(-1).toLowerCase();
      const expected = Object.hasOwn(mimeTypes, extension) ? mimeTypes[extension] : null;
      if (!expected || (file.type && file.type !== "application/octet-stream" && file.type !== expected)) {
        errors.push(file.name + " — поддерживаются PDF, DOCX, JPG, PNG и WebP.");
      } else if (!file.size || file.size > 10 * 1024 * 1024) {
        errors.push(file.name + " — файл должен быть от 1 байта до 10 МиБ.");
      } else if (attachments.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) {
        errors.push(file.name + " — уже прикреплён.");
      } else if (attachments.length >= 5) {
        errors.push("Всего можно прикрепить до 5 файлов.");
        break;
      } else attachments.push({ file, purpose: field.name });
    }
    field.value = "";
    showFiles(errors);
  }

  function makeDraft() {
    const squareMeters = plotArea.parse(value("area"), unit);
    const area = fields.areaUnknown.checked ? { kind: "unknown" }
      : squareMeters === null ? { kind: "unspecified" } : { kind: "known", squareMeters };
    return {
      organization: value("organization"), contact: value("contact"),
      phone: optional("phone"), email: optional("email"),
      object: {
        type: optional("objectType"),
        otherDetails: value("objectType") === "other" ? optional("otherObject") : undefined,
        region: value("region"), area, location: optional("location"), locationDetails: optional("locationDetails"),
      },
      project: {
        timing: optional("timing"),
        timingDetails: value("timing") === "specific" ? optional("timingDetails") : undefined,
        task: optional("task"), requirements: optional("requirements"),
      },
      attachments: attachments.map(({file, purpose}) => ({ name: file.name, bytes: file.size, type: file.type, purpose })),
    };
  }

  function showDraft(draft = null) {
    form.hidden = Boolean(draft);
    result.hidden = !draft;
    title.textContent = draft ? "Черновик корпоративного запроса" : "Корпоративный запрос";
    if (draft) {
      const area = draft.object.area;
      const formattedArea = area.kind === "known" ? plotArea.format(area.squareMeters) + " м²"
        : area.kind === "unknown" ? "Площадь не определена" : "Не указана";
      const values = [draft.organization, draft.contact, [draft.phone, draft.email].filter(Boolean).join(" · "), draft.object.region, formattedArea, draft.attachments.length];
      result.querySelectorAll("dd").forEach((el, index) => { el.textContent = values[index]; });
      download.href = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(draft, null, 2));
    } else download.removeAttribute("href");
    dialog.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  form.addEventListener("input", () => {
    if (attempted) renderErrors(validate());
  });
  form.addEventListener("change", event => {
    const field = event.target;
    if (field.type === "file") attach(field);
    if (field === fields.unit) {
      fields.area.value = plotArea.convert(fields.area.value, unit, field.value);
      unit = field.value;
    }
    if (field === fields.areaUnknown) fields.area.disabled = fields.unit.disabled = field.checked;
    fields.otherObject.closest("label").hidden = value("objectType") !== "other";
    fields.timingDetails.closest("label").hidden = value("timing") !== "specific";
    if (attempted) renderErrors(validate());
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    attempted = true;
    const errors = validate();
    renderErrors(errors);
    const first = Object.keys(errors)[0];
    if (first) fields[first].focus();
    else showDraft(makeDraft());
  });
  trigger.addEventListener("click", () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    (result.hidden ? fields.organization : title).focus({ preventScroll: true });
  });
  result.querySelector("button").addEventListener("click", () => showDraft());
  dialog.querySelector(".inquiry-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => trigger.focus({ preventScroll: true }));
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const items = [...dialog.querySelectorAll("button:enabled,input:enabled,select:enabled,textarea:enabled,a[href]")]
      .filter(el => !el.closest("[hidden]"));
    const first = items[0];
    const last = items.at(-1);
    if (document.activeElement !== (event.shiftKey ? first : last)) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  });
})();
