// The order in which focused and selective coding go through the answers that
// are left (backlog 29.2; 29 Dec 2026). The list began with answers that had
// been coded before, so the first thing asked was to code them once more. New
// material comes first: Charmaz (2014) uses focused codes to go through large
// batches of data, and an answer that was opened and left without a code may
// have been left so on purpose. Within each group the order stays random.
const NOT_OPENED = 0;
const WITHOUT_CODE = 1;
const CODED = 2;

export function newMaterialFirst(ids, { isOpened, isCoded }) {
  const groupOf = (id) => (isCoded(id) ? CODED : isOpened(id) ? WITHOUT_CODE : NOT_OPENED);
  return ids.map((id) => [groupOf(id), id]).sort((a, b) => a[0] - b[0]).map(([, id]) => id);
}
