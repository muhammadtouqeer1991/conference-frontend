export function corporateWorkbookError(file) {
  if (!file) return "Select an XLSX workbook.";
  if (!file.name.toLowerCase().endsWith(".xlsx")) return "Use the XLSX template, not CSV, XLS or a macro-enabled workbook.";
  if (!file.size) return "The workbook is empty.";
  if (file.size > 2 * 1024 * 1024) return "The workbook must be no larger than 2 MiB.";
  return "";
}
