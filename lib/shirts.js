// Which shirt picture a player gets: their number, in the goalkeeper's colours for goalkeepers.
// Without a number, the shirt shows the position instead.
export const shirtOf = p => p.number ? (p.position === 'GK' && p.number > 1 ? 'K' : '') + p.number : { GK: 'GK', DF: 'DF', CB: 'DF', MF: 'MF', FW: 'FW' }[p.position] || 'q';
export const numberOn = shirt => shirt.match(/\d+/)?.[0] || '';
