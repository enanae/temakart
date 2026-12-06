// Cmd+Enter (Mac) or Ctrl+Enter (Windows, Linux) in a text box of several
// lines sends its form, as in GitHub, Slack and most web apps: Save memo,
// Mark saturated. Enter alone still starts a new line.
// (Look and feel review, 6 Dec.)

export function submitsForm(event) {
  return event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
    && event.target?.tagName === 'TEXTAREA' && Boolean(event.target.form);
}

export function startSubmitKey(doc = document) {
  doc.addEventListener('keydown', (event) => {
    if (!submitsForm(event) || event.defaultPrevented) return;
    event.preventDefault();
    event.target.form.requestSubmit();
  });
}
