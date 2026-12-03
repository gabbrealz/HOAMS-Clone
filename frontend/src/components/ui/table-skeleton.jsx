export default function TableSkeleton({ columnsCount = 8, rowsCount = 5 }) {
  return (
    <tbody>
      {Array.from({ length: rowsCount }).map((_, rowIndex) => (
        <tr
          key={rowIndex}
          className={rowIndex % 2 === 0 ? "bg-white" : "bg-[#F8F9FC]"}
        >
          <td className="px-5 py-3.5">
            <div className="h-4 w-4 rounded bg-gray-200 animate-pulse" />
          </td>
          <td className="px-3 py-3.5">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-gray-200 animate-pulse" />
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded bg-gray-200 animate-pulse" />
                <div className="h-2 w-20 rounded bg-gray-200 animate-pulse" />
              </div>
            </div>
          </td>
          {Array.from({ length: columnsCount - 2 }).map((_, colIndex) => (
            <td key={colIndex} className="px-3 py-3.5">
              <div className="h-3 w-20 rounded bg-gray-200 animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
