export function groupAndSortItems(items, name, id) {
  const groups = new Map();
  for (const item of items) {
    const group = item.group || '';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(item);
  }
  return [...groups.keys()]
    .sort()
    .map((group) => [
      group,
      groups
        .get(group)
        .sort((a, b) => (a[name] || a[id]).localeCompare(b[name] || b[id])),
    ]);
}
