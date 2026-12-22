// "12 of 225 coded cells charted": the framework matrix's one count, worded
// the same on the charting step and in the report. A column per question has
// a cell for every student who answered it, coded or not.
import { plural } from './plural.js';

export const chartedWords = ({ byQuestion }, charted, cells) => `${charted.toLocaleString('en-GB')} of ${plural(cells, byQuestion ? 'cell' : 'coded cell')} charted`;
