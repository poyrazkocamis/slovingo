import { useState } from 'react';
import { Button } from './ui/Button';
import { appUrl, inviteFriend, type InviteResult } from '../lib/invite';

/** "Invite a friend": opens the share sheet; on a computer it copies the link and says so. */
export function InviteButton({ text, label = 'Invite a friend' }: { text?: string; label?: string }) {
  const [res, setRes] = useState<InviteResult | null>(null);
  return (
    <>
      <Button block variant="white" onClick={() => void inviteFriend(text).then(setRes)}>
        {res === 'copied' ? 'Link copied' : label}
      </Button>
      {res === 'failed' && (
        <p role="status" style={{ textAlign: 'center', fontWeight: 700, userSelect: 'text', overflowWrap: 'anywhere' }}>
          Send them this link: {appUrl()}
        </p>
      )}
    </>
  );
}
