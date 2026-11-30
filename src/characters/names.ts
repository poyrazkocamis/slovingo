/** Rename the mascot in one place. */
export const MASCOT_NAME = 'Zlatko';

export const CAST = {
  nika: { name: 'Nika', role: 'Student at the University of Maribor' },
  gregor: { name: 'Gregor', role: 'Owner of the pekarna' },
  marta: { name: 'Babica Marta', role: 'Your chatty neighbour' },
  luka: { name: 'Luka', role: 'City bus driver' },
} as const;

export type CastId = keyof typeof CAST;
