import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { Button } from '../components/ui/Button';
import { Confetti } from '../components/Confetti';
import { CloseIcon } from '../components/icons';
import { useGame } from '../store/game';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { useShortScreen } from '../lib/useShortScreen';
import { OTP_LENGTH } from '../cloud/config';
import { claimNickname, sendCode, useAccount, validEmail, verifyCode } from '../cloud/account';
import { suggestNickname, validateNickname, NICK_MAX } from '../cloud/nickname';
import s from './SignIn.module.css';

type Step = 'email' | 'code' | 'nickname' | 'done';
const RESEND_AFTER = 30;

/**
 * "Save your progress": email → 6-digit code → nickname → done. Also the "I already have an account" path.
 * `start='nickname'` jumps to the nickname step (signed in without one yet).
 */
export default function SignIn({ start }: { start?: string }) {
  const userId = useAccount((a) => a.userId);
  const nickname = useAccount((a) => a.nickname);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const short = useShortScreen();
  // signed in already: straight to the nickname (or done); `start` is only a hint from the caller
  const [step, setStep] = useState<Step>(() => (userId ? (nickname && start !== 'nickname' ? 'done' : 'nickname') : 'email'));
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mood, setMood] = useState<ZlatkoState>('talking');

  const close = () => {
    sfx.tap();
    navigate(useGame.getState().onboarded ? '/' : '/welcome');
  };
  const go = (next: Step) => {
    sfx.whoosh();
    setError(null);
    setMood(next === 'done' ? 'celebrate' : 'talking');
    setStep(next);
  };

  const send = async () => {
    if (!validEmail(email)) {
      setError('That email doesn’t look right. Check for typos?');
      setMood('sad');
      return;
    }
    setBusy(true);
    setError(null);
    const r = await sendCode(email);
    setBusy(false);
    if (r === 'sent') go('code');
    else {
      setMood('sad');
      setError(r === 'rate-limited' ? 'Too many codes in a short time. Wait a minute and try again.' : r === 'offline' ? 'You’re offline. Connect to the internet to sign in.' : 'Couldn’t send the code. Try again in a moment.');
    }
  };

  const steps: Step[] = ['email', 'code', 'nickname'];
  const at = steps.indexOf(step);

  return (
    <div className={s.wrap} data-testid={`signin-${step}`}>
      <div className={s.top}>
        <button className={s.close} onClick={close} aria-label="Close">
          <CloseIcon size={26} color="var(--ink-faint)" />
        </button>
        {step !== 'done' && (
          <div className={s.dots} aria-hidden>
            {steps.map((st, i) => (
              <motion.span key={st} className={s.dot} animate={{ width: i === at ? 28 : 10, background: i <= at ? 'var(--soca)' : 'var(--line)' }} />
            ))}
          </div>
        )}
        <span className={s.close} aria-hidden />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} className={s.step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
          {step === 'email' && (
            <>
              <Speech mood={mood} cosmetic={cosmetic} size={short ? 92 : 112}>
                Let’s keep your progress safe! What’s your email?
              </Speech>
              <p className={s.lead}>I’ll send you a {OTP_LENGTH}-digit code. No password to remember.</p>
              <input
                className={`${s.input} ${error ? s.inputBad : ''}`}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                  setMood('talking');
                }}
                onKeyDown={(e) => e.key === 'Enter' && !busy && void send()}
                data-testid="signin-email-input"
                aria-label="Email"
              />
              {error && <p className={s.error}>{error}</p>}
              <p className={s.privacy}>
                <LockGlyph /> We store your email to sign you in and your nickname and XP for the league.
              </p>
            </>
          )}
          {step === 'code' && (
            <CodeStep
              email={email}
              cosmetic={cosmetic}
              short={short}
              onBack={() => go('email')}
              onDone={(needsNickname) => {
                sfx.correct();
                go(needsNickname ? 'nickname' : 'done');
              }}
            />
          )}
          {step === 'nickname' && <NicknameStep cosmetic={cosmetic} short={short} onDone={() => (sfx.correct(), go('done'))} />}
          {step === 'done' && <DoneStep cosmetic={cosmetic} short={short} />}
        </motion.div>
      </AnimatePresence>

      <div className={s.footer}>
        {step === 'email' && (
          <Button block onClick={() => void send()} disabled={busy || !email.trim()} data-testid="signin-send">
            {busy ? 'Sending…' : 'Send my code'}
          </Button>
        )}
        {step === 'done' && (
          <Button block onClick={() => navigate(useGame.getState().onboarded ? '/' : '/welcome')} data-testid="signin-continue">
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

function Speech({ mood, cosmetic, size, children }: { mood: ZlatkoState; cosmetic: string; size: number; children: React.ReactNode }) {
  return (
    <div className={s.speech}>
      <Zlatko state={mood} size={size} cosmetic={cosmetic} />
      <motion.div className={s.bubble} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.1 }}>
        {children}
      </motion.div>
    </div>
  );
}

function CodeStep({ email, cosmetic, short, onBack, onDone }: { email: string; cosmetic: string; short: boolean; onBack: () => void; onDone: (needsNickname: boolean) => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_AFTER);
  const [shake, setShake] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const check = async (value: string) => {
    setBusy(true);
    setError(null);
    const r = await verifyCode(email, value);
    setBusy(false);
    if (r.ok) return onDone(r.needsNickname);
    sfx.wrong();
    setShake((n) => n + 1);
    setCode('');
    setError(r.reason === 'expired' ? 'That code has expired. Tap “Send a new code”.' : r.reason === 'offline' ? 'You’re offline. Connect and try again.' : 'That code isn’t right. Check the email and try again.');
    input.current?.focus();
  };

  return (
    <>
      <Speech mood={error ? 'sad' : busy ? 'happy' : 'talking'} cosmetic={cosmetic} size={short ? 92 : 112}>
        Check your inbox! Type the {OTP_LENGTH}-digit code I sent you.
      </Speech>
      <p className={s.lead}>
        Sent to <b>{email.trim()}</b>
      </p>
      <motion.label className={s.code} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} key={shake} data-testid="signin-code">
        <input
          ref={input}
          className={s.codeInput}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH}
          autoFocus
          aria-label={`${OTP_LENGTH}-digit code`}
          data-testid="signin-code-input"
          disabled={busy}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH);
            if (v.length > code.length) sfx.tick();
            setCode(v);
            setError(null);
            if (v.length === OTP_LENGTH) void check(v);
          }}
        />
        {Array.from({ length: OTP_LENGTH }, (_, i) => (
          <span key={i} className={`${s.cell} ${i === code.length && !busy ? s.cellOn : ''} ${code[i] ? s.cellFull : ''} ${error ? s.cellBad : ''}`} aria-hidden>
            {code[i] ? (
              <motion.span initial={{ scale: 0.4, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 16 }}>
                {code[i]}
              </motion.span>
            ) : null}
          </span>
        ))}
      </motion.label>
      {error && <p className={s.error}>{error}</p>}
      {busy && <p className={s.lead}>Checking…</p>}
      <div className={s.links}>
        <button
          className={s.link}
          disabled={wait > 0}
          onClick={async () => {
            sfx.tap();
            setWait(RESEND_AFTER);
            const r = await sendCode(email);
            setError(r === 'sent' ? null : r === 'rate-limited' ? 'Please wait a minute before asking for another code.' : 'Couldn’t send a new code. Try again soon.');
          }}
        >
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
        <button className={s.link} onClick={onBack}>
          Use a different email
        </button>
      </div>
      <p className={s.privacy}>On iPhone, type the code here. The link in the email opens Safari, which keeps its own copy of Slovingo.</p>
    </>
  );
}

function NicknameStep({ cosmetic, short, onDone }: { cosmetic: string; short: boolean; onDone: () => void }) {
  const name = useGame((g) => g.name);
  const [nick, setNick] = useState(() => suggestNickname(name));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const check = nick ? validateNickname(nick) : null;
  const hint = error ?? (check && !check.ok ? check.reason : null);

  const submit = async () => {
    setBusy(true);
    const r = await claimNickname(nick);
    setBusy(false);
    if (r.ok) onDone();
    else {
      sfx.wrong();
      setError(r.reason);
    }
  };

  return (
    <>
      <Speech mood={check?.ok && !error ? 'happy' : 'talking'} cosmetic={cosmetic} size={short ? 92 : 112}>
        {check?.ok && !error ? `“${check.value}” sounds great!` : 'Pick a nickname for the league!'}
      </Speech>
      <p className={s.lead}>It’s the only thing other learners see. Your email stays private.</p>
      <input
        className={`${s.input} ${hint ? s.inputBad : ''}`}
        value={nick}
        maxLength={NICK_MAX}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="Nickname"
        aria-label="Nickname"
        data-testid="signin-nick-input"
        onChange={(e) => {
          setNick(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && check?.ok && !busy && void submit()}
      />
      <p className={hint ? s.error : s.hint}>{hint ?? `3–${NICK_MAX} characters: letters, numbers, _ . -`}</p>
      <div className={s.inlineBtn}>
        <Button block onClick={() => void submit()} disabled={busy || !check?.ok} data-testid="signin-nick-save">
          {busy ? 'Saving…' : 'Join the league'}
        </Button>
      </div>
    </>
  );
}

function DoneStep({ cosmetic, short }: { cosmetic: string; short: boolean }) {
  const nickname = useAccount((a) => a.nickname);
  const status = useAccount((a) => a.status);
  useEffect(() => {
    sfx.complete();
  }, []);
  return (
    <>
      <div className={s.confetti}>
        <Confetti count={40} originY={0.35} />
      </div>
      <motion.div initial={{ scale: 0.5, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
        <Zlatko state="celebrate" size={short ? 150 : 180} cosmetic={cosmetic} />
      </motion.div>
      <h1 className={s.title}>Progress saved!</h1>
      <p className={s.lead}>
        {nickname ? (
          <>
            You’re <b>{nickname}</b> in the league.{' '}
          </>
        ) : null}
        {status === 'offline' ? 'Your XP and streak will sync as soon as you’re back online.' : 'Your XP, streak and words are safe, on every device you sign in on.'}
      </p>
    </>
  );
}

function LockGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden className={s.lock}>
      <rect x="4" y="10" width="16" height="12" rx="4" fill="var(--soca)" />
      <path d="M8 10V8a4 4 0 0 1 8 0v2" fill="none" stroke="var(--soca)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
