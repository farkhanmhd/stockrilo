const whitespace = /\s+/u;

export function initials(name: string) {
  const [first = "", second] = name.trim().split(whitespace, 2);
  const letters = second
    ? [Array.from(first)[0], Array.from(second)[0]]
    : Array.from(first).slice(0, 2);
  return letters.join("").toLocaleUpperCase();
}
