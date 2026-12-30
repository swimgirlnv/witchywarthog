// ?time=dusk&weather=storm in the address shows any light and any weather for as long as the page stays open.
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

export const previewed = <T extends string>(name: string, known: readonly T[]) => known.find(value => value === params.get(name));
