/** Who you'd be playing with, in words: "With Ana, Ben and 2 CPUs" ('' for nobody else yet). */
export function company(people: string[], cpus: number): string {
  const xs = cpus > 0 ? [...people, `${cpus} CPU${cpus === 1 ? '' : 's'}`] : people;
  return xs.length === 0 ? '' : `With ${xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]}`;
}
