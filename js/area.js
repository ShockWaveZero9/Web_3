// Shared by the two forms. Keep the entered precision when switching units.
const plotArea = (() => {
  const format = new Intl.NumberFormat("ru", { maximumSignificantDigits: 15 });

  function parse(value, unit) {
    const decimal = value.trim().replace(",", ".");
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(decimal)) return null;
    const squareMeters = Number(unit === "ha" ? decimal + "e4" : decimal);
    return squareMeters > 0 && squareMeters <= Number.MAX_SAFE_INTEGER ? squareMeters : null;
  }

  function convert(value, from, to) {
    if (from === to || parse(value, from) === null) return value;
    const [whole, fraction = ""] = value.trim().replace(",", ".").split(".");
    const digits = whole + fraction;
    const point = whole.length + (from === "ha" ? 4 : -4);
    const left = point <= 0 ? "0" : digits.slice(0, point).padEnd(point, "0");
    const right = point < 0 ? "0".repeat(-point) + digits : digits.slice(point);
    const parts = [left.replace(/^0+(?=\d)/, ""), right.replace(/0+$/, "")];
    return parts[1] ? parts.join(",") : parts[0];
  }

  return { parse, convert, format: value => format.format(value) };
})();
