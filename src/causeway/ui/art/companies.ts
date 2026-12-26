// The five invented railway companies. A seat's colour (from the kit's player colours) picks its
// company, so colour, line pattern and badge always go together.

export type Pattern = 'solid' | 'blocks' | 'beads' | 'spine' | 'slant';
export interface Company {
  id: 'mockingbird' | 'windmill' | 'pecan' | 'lonelamp' | 'thistle';
  /** full name for sheets and labels */
  name: string;
  /** the kit's seat colour this company wears */
  seat: string;
  /** its track on the map: a little deeper than the seat colour so it holds on the painted ground */
  line: string;
  /** darker, for rails and outlines */
  dark: string;
  /** what its pattern is drawn in */
  mark: string;
  /** how its line looks in any colour, or none */
  pattern: Pattern;
}

export const COMPANIES: Company[] = [
  { id: 'mockingbird', name: 'Mockingbird Line', seat: '#e4574a', line: '#cf3b2c', dark: '#7e1d14', mark: '#fdf3dc', pattern: 'solid' },
  { id: 'windmill', name: 'Windmill & Western', seat: '#4a9fe4', line: '#2b78c6', dark: '#123f70', mark: '#fdf3dc', pattern: 'blocks' },
  { id: 'pecan', name: 'Pecan Bend', seat: '#5fc07a', line: '#2f8f50', dark: '#12482a', mark: '#fdf3dc', pattern: 'beads' },
  { id: 'lonelamp', name: 'Lone Lamp', seat: '#e8c547', line: '#f0c02e', dark: '#6b4a06', mark: '#2a2417', pattern: 'spine' },
  { id: 'thistle', name: 'Thistle Coast', seat: '#b077e0', line: '#8d4bc4', dark: '#44206a', mark: '#fdf3dc', pattern: 'slant' },
];

/** The company that wears a seat's colour. */
export const companyOf = (color: string): Company => COMPANIES.find((c) => c.seat === color.toLowerCase()) ?? COMPANIES[0];
