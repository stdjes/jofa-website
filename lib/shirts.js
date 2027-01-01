// Which shirt picture a player gets: their number, in the goalkeeper's colours for goalkeepers.
// Without a number, the shirt shows the position instead.
export const shirtOf = p => p.number ? (p.position === 'GK' && p.number > 1 ? 'K' : '') + p.number : { GK: 'GK', DF: 'DF', CB: 'DF', MF: 'MF', FW: 'FW' }[p.position] || 'q';
// The front of the same shirt, for a player's card. Without a number it is plain.
export const frontOf = p => /\d/.test(shirtOf(p)) ? shirtOf(p) : p.position === 'GK' ? 'K0' : '0';
export const numberOn = shirt => shirt.match(/\d+/)?.[0] || '';
