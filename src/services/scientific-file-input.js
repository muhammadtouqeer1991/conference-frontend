export const MAX_SCIENTIFIC_FILE_BYTES = 10 * 1024 * 1024;

export function scientificFileError(file) {
  if (!file) return "Choose a PDF file first.";
  if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) return "Only PDF documents are accepted.";
  if (file.size <= 0) return "The PDF file is empty.";
  if (file.size > MAX_SCIENTIFIC_FILE_BYTES) return "The PDF must be 10 MB or smaller.";
  return "";
}
