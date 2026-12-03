import { useState } from "react";

// `rows` is the currently visible page; toggleAll only affects those rows.
export function useRowSelection(rows) {
  const [selected, setSelected] = useState([]);

  const allSelected =
    rows.length > 0 && rows.every((row) => selected.includes(row.id));

  const toggleAll = () => {
    const pageIds = rows.map((row) => row.id);

    setSelected((prev) =>
      allSelected
        ? prev.filter((id) => !pageIds.includes(id))
        : [...new Set([...prev, ...pageIds])]
    );
  };

  const toggleOne = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return { selected, setSelected, allSelected, toggleAll, toggleOne };
}
