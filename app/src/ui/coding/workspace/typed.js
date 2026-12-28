// What the person is typing while the screen is drawn again or left, and
// where the cursor goes next.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { $ } from '../../dom.js';
import { landingPlace } from '../readCode/landing.js';
import { asksAboutTyped } from '../readCode/typedCode.js';

export class WorkspaceTyped {
  // For the list of steps (routeBar.js), before it leaves the coding step.
  asksAboutTyped(goOn) { return asksAboutTyped(this, goOn); }

  // The computer finished something: what the person is typing stays (full
  // route check, 23 Dec: a code half typed was gone when the similar
  // answers came).
  renderKeepingTyped() {
    const fields = () => [...this.container.querySelectorAll('#tabBody :is(textarea, input):not([type=checkbox], [type=radio])')].filter((f) => f.dataset.focus);
    const typed = new Map(fields().filter((f) => f.value).map((f) => [f.dataset.focus, f.value]));
    const asked = Boolean($('#addToCodebook', this.container));
    this.render();
    for (const field of fields()) if (typed.has(field.dataset.focus)) field.value = typed.get(field.dataset.focus);
    const field = document.activeElement;
    if (field?.id === 'codeField') field.setSelectionRange?.(field.value.length, field.value.length);
    if (asked) this.askAboutCodebook?.();
  }

  // The cursor where the next work starts (readCode/landing.js), also after
  // an Undo or a closed panel: left on the button, the first space of the
  // next code pressed Undo again (simulated users, 28 Dec 2026). Returns
  // whether this screen has such a place.
  toNextWork() {
    const place = this.tab === 'code' ? landingPlace(this) : null;
    if (!place || !$(`#tabBody [data-focus="${place}"]`, this.container)) return false;
    this.refocus(place);
    return true;
  }
}
