import type { ReactNode } from "react"

export interface Column<T> {
  header: string
  accessorKey?: keyof T
  cell?: (item: T) => ReactNode
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  keyExtractor?: (item: T) => string | number
  onRowClick?: (item: T) => void
  emptyMessage?: string
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  emptyMessage = "No matching records.",
}: DataTableProps<T>) {
  if (data.length === 0) {
    return <p className="border-y border-rule-soft py-6 text-[13px] text-ink-muted">{emptyMessage}</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-ink text-[12px] font-medium text-ink-muted">
            {columns.map((col, idx) => (
              <th key={idx} className={`whitespace-nowrap px-2.5 py-2 font-medium first:pl-0 ${col.className || ""}`}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((item, index) => {
            const key = keyExtractor
              ? keyExtractor(item)
              : (item as any)?.alert_id ??
                (item as any)?.flow_id ??
                (item as any)?.packet_id ??
                (item as any)?.rule_id ??
                (item as any)?.id ??
                index

            return (
              <tr
                key={key}
                onClick={() => onRowClick && onRowClick(item)}
                className={`border-b border-rule-soft ${onRowClick ? "cursor-pointer hover:bg-raised" : ""}`}
              >
                {columns.map((col, idx) => (
                  <td key={idx} className={`px-2.5 py-2 align-middle text-ink first:pl-0 ${col.className || ""}`}>
                    {col.cell ? col.cell(item) : col.accessorKey ? String(item[col.accessorKey] ?? "–") : "–"}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
