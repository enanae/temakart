// Codes and categories are names the researcher types. Two names are the
// same code whatever their capitals and surrounding spaces.
export const sameName = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
