// What a round is called in each kit game: on the hub, in the top bar and in turn alerts.
// On its own so Edge Functions can use it without the browser's saves and sign-in code.
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const KIT_LABELS = {
  leadlight: (r: number) => `Firing ${r} of 5`,
  hedgerow: (r: number) => SEASONS[r - 1] ?? 'Winter',
  causeway: (r: number) => `Day ${r}`,
} satisfies Record<string, (round: number) => string>;

export type KitGameId = keyof typeof KIT_LABELS;
