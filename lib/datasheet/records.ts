import type { DatasheetBlock } from "circuit-json"

/** Select children of one concrete record type. The index has already sorted siblings. */
export function childrenOfType<T extends DatasheetBlock["type"]>(
  children: DatasheetBlock[],
  type: T,
) {
  return children.filter(
    (row): row is Extract<DatasheetBlock, { type: T }> => row.type === type,
  )
}

// Detail rows are consumed by their owning block and do not get printed anchors.
export const detailParents = {
  datasheet_block_text_run: "datasheet_block_paragraph",
  datasheet_block_contents_entry: "datasheet_block_contents",
  datasheet_block_list_item: "datasheet_block_list",
  datasheet_block_link: "datasheet_block_links",
  datasheet_block_table_row: "datasheet_block_table",
  datasheet_block_table_column_group: "datasheet_block_table",
  datasheet_block_pin: "datasheet_block_pinout",
  datasheet_block_plot_series: "datasheet_block_plot",
  datasheet_block_schematic_element: "datasheet_block_schematic",
} as const satisfies Partial<
  Record<DatasheetBlock["type"], DatasheetBlock["type"]>
>

export function isDetail(
  row: DatasheetBlock,
): row is Extract<DatasheetBlock, { type: keyof typeof detailParents }> {
  return row.type in detailParents
}
