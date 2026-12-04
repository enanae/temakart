// Saves bytes made in this browser as a file in the person's downloads.
// Nothing is sent anywhere: the link points at memory in this tab.
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function saveFile(name, bytes, type = XLSX_TYPE) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A file name with today's date, such as codebook-2026-12-04.xlsx.
export const datedName = (stem, at = Date.now()) => `${stem}-${new Date(at).toISOString().slice(0, 10)}.xlsx`;
