/** Sharing Slovingo with a friend: the phone's own share sheet, or the link on the clipboard where there is none. */
export type InviteResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export const appUrl = () => window.location.origin + window.location.pathname;

export async function inviteFriend(text = 'I’m learning Slovenian with Slovingo. Race me in this week’s league!'): Promise<InviteResult> {
  const url = appUrl();
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Slovingo', text, url });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
