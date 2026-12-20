type Cell = string | number | undefined

function escapeCell(cell: Cell): string {
  if (cell === undefined) return ''
  const text = typeof cell === 'number' ? String(cell).replace('.', ',') :
    (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(cell) ? "'" + cell : cell)
  return /[;"\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

export function serializeCsv(headers: string[], rows: Cell[][]): string {
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCell).join(';')).join('\r\n') + '\r\n'
}

export function downloadFile(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCsv(filename: string, headers: string[], rows: Cell[][]): void {
  downloadFile(filename, serializeCsv(headers, rows), 'text/csv;charset=utf-8')
}
