import { AnimatePresence, motion } from 'motion/react';
import { GlossText } from '../components/Gloss';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useGame } from '../store/game';
import { buildMap, jumpTarget, type MapNode } from '../engine/progress';
import { JumpButton } from '../lesson/SkipTest';
import { Scene, REGION_NAMES } from '../components/Scenes';
import { TopBar } from '../components/ui/TopBar';
import { BottomNav } from '../components/ui/BottomNav';
import { Button } from '../components/ui/Button';
import { ChestModal, chestSrc } from '../components/ChestModal';
import { BookIcon, CheckIcon, LockIcon, TrophyIcon } from '../components/icons';
import { RoundGlyph } from '../components/RoundGlyph';
import { roundInfo } from '../engine/rounds';
import { listenOk } from '../lib/speech';
import { Zlatko, type ZlatkoState } from '../characters/Zlatko';
import { NotifyPrimer, shouldPrimeNotifications } from '../components/NotifyPrimer';
import { CastMember } from '../characters/Cast';
import { CAST, MASCOT_NAME, type CastId } from '../characters/names';
import { BookGlyph, ControllerGlyph, HeadphonesGlyph, PhoneGlyph } from '../stories/glyphs';
import { LESSON_BY_ID } from '../content/units';
import { SECTIONS } from '../content/sections';
import { launchLesson } from '../components/LessonLaunch';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { dayKey } from '../lib/date';
import { streakStatus, STREAK_MILESTONES } from '../lib/streak';
import type { Unit } from '../content/types';
import { unitPalette, type UnitPalette } from '../content/unitColors';
import { HornMark } from '../lesson/Legendary';
import { canLegendary } from '../engine/build';
import { LEGENDARY } from '../lib/xp';
import s from './Home.module.css';


const STEP = 100; // vertical distance between nodes
const xOffset = (i: number) => Math.round(Math.sin(i * 0.85) * 86);
const STICKY_COVER = 80; // height of the compact sticky unit header (wrap padding + header), from the top of the map

interface Props {
  banner?: ReactNode;
  onStreak?: () => void;
  onHearts?: () => void;
  onXp?: () => void;
  onTips?: (unit: Unit) => void;
}

export default function Home({ banner, onStreak, onHearts, onXp, onTips }: Props) {
  const lessons = useGame((g) => g.lessons);
  const claimedChests = useGame((g) => g.claimedChests);
  const streak = useGame((g) => g.streak);
  const cosmetic = useGame((g) => g.cosmeticEquipped);
  const primeNotify = useGame((g) => shouldPrimeNotifications(g));
  const grantChest = useGame((g) => g.grantChest);
  const pendingChests = useGame((g) => g.chests);
  const map = useMemo(() => buildMap({ lessons, claimedChests }), [lessons, claimedChests]);
  // "Jump here?": the first fully locked unit offers a skip test (on its header, and on its section divider when it opens a section)
  const jump = useMemo(() => jumpTarget({ lessons, claimedChests }), [lessons, claimedChests]);
  const onJump = (u: Unit) => navigate(`/skip/${u.id}`);
  const hasFrontier = map.some((u) => u.nodes.some((n) => n.kind === 'lesson' && n.frontier));
  const [selected, setSelected] = useState<string | null>(null);
  const [chestOpen, setChestOpen] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);
  const bannerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [stickyUnit, setStickyUnit] = useState<number | null>(null);

  // Compact sticky unit header once a unit's big banner has scrolled away
  const onScroll = () => {
    const sc = scrollRef.current;
    if (!sc) return;
    const top = sc.getBoundingClientRect().top;
    let idx: number | null = null;
    bannerRefs.current.forEach((b, i) => {
      // Show a unit's compact header only once its big banner (and its 5px edge) is fully under it. Switching
      // earlier left the banner's bottom edge peeking out below the sticky header, like a second teal strip.
      if (b && b.getBoundingClientRect().bottom + 5 <= top + STICKY_COVER) idx = i;
    });
    setStickyUnit(idx);
  };

  const status = streakStatus(streak, dayKey());
  const mascot: ZlatkoState = status === 'done' ? (STREAK_MILESTONES.includes(streak.count) ? 'celebrate' : 'happy') : status === 'at-risk' ? 'idle' : status === 'away' ? 'sleeping' : 'idle';

  // Scroll so the current node is in view
  useEffect(() => {
    const t = setTimeout(() => {
      const el = currentRef.current;
      const sc = scrollRef.current;
      if (!el || !sc) return;
      const offset = el.getBoundingClientRect().top - sc.getBoundingClientRect().top;
      if (offset > sc.clientHeight - 170) sc.scrollTop = Math.max(0, offset - sc.clientHeight / 2 + 60);
    }, 60);
    return () => clearTimeout(t);
  }, []);

  const onNode = (n: MapNode) => {
    sfx.tap();
    if (n.kind === 'chest') {
      if (n.status === 'ready') {
        grantChest(n.id, `${REGION_NAMES[n.unit.region]} checkpoint`, n.tier);
        setChestOpen(n.id);
        return;
      }
      if (n.status === 'claimed' && pendingChests.some((c) => c.id === n.id)) {
        setChestOpen(n.id);
        return;
      }
    }
    setSelected(selected === n.id ? null : n.id);
  };

  return (
    <div className="screen">
      <AnimatePresence>{primeNotify && <NotifyPrimer key="np" />}</AnimatePresence>
      <TopBar onStreak={onStreak} onHearts={onHearts} onXp={onXp} />
      {banner}
      <div className={s.stickyHost}>
        <AnimatePresence>
          {stickyUnit !== null && map[stickyUnit] && (
            <StickyHeader key="sticky" unit={map[stickyUnit].unit} onTips={onTips} />
          )}
        </AnimatePresence>
      </div>
      <div className={`scroll ${s.scroll}`} ref={scrollRef} onScroll={onScroll} onClick={() => setSelected(null)}>
        {map.map(({ unit, nodes, unlocked }, ui) => {
          const pal = unitPalette(unit.color);
          const { base, shadow } = pal;
          const height = nodes.length * STEP + 70;
          const pts = nodes.map((_, i) => ({ x: xOffset(i), y: 86 + i * STEP }));
          return (
            <section key={unit.id} className={`${s.unit} ${unlocked ? '' : s.unitLocked}`}>
              {(unit.section ?? 1) !== (map[ui - 1]?.unit.section ?? 0) && <SectionHead index={unit.section ?? 1} jump={jump?.id === unit.id ? <JumpButton unit={unit} onJump={onJump} /> : null} />}
              {/* the region's picture only where the journey reaches a new place */}
              {unit.region !== map[ui - 1]?.unit.region && (
                <div className={s.sceneWrap}>
                  <Scene region={unit.region} />
                </div>
              )}
              <div className={`${s.banner} ${unit.region === map[ui - 1]?.unit.region ? s.bannerPlain : ''}`} ref={(el) => void (bannerRefs.current[ui] = el)} style={{ background: base, color: pal.ink, boxShadow: `0 5px 0 ${shadow}` }}>
                <div>
                  <p className={s.bannerKicker}>
                    Unit {unit.index} · {REGION_NAMES[unit.region]}
                  </p>
                  <h2 className={s.bannerTitle}>{unit.title}</h2>
                  <p className={s.bannerDesc}>{unit.description}</p>
                </div>
                {unit.lessons.length > 0 && (
                  <button
                    className={s.tipsBtn}
                    style={{ boxShadow: `0 4px 0 ${shadow}` }}
                    aria-label="Unit guidebook"
                    onClick={(e) => {
                      e.stopPropagation();
                      sfx.tap();
                      onTips?.(unit);
                    }}
                  >
                    <BookIcon size={26} />
                  </button>
                )}
              </div>

              {jump?.id === unit.id && (map[ui - 1]?.unit.section ?? 0) === (unit.section ?? 1) && (
                <div className={s.jumpRow}>
                  <JumpButton unit={unit} onJump={onJump} />
                </div>
              )}
              {unit.lessons.length > 0 && (
              <UnitPath height={height} root={scrollRef} eager={ui === 0 || nodes.some((n) => n.kind === 'lesson' && n.status === 'current')}>
                {() => nodes.map((n, i) => {
                  const p = pts[i];
                  // Zlatko and the "Start" tag stand at your frontier; other open lessons (e.g. one added behind you) just glow
                  const isCurrent = n.kind === 'lesson' && n.status === 'current' && (!!n.frontier || (!!n.lesson.review && !hasFrontier));
                  return (
                    <div key={n.id} ref={isCurrent ? currentRef : undefined} className={s.nodeWrap} style={{ top: p.y - 38, transform: `translateX(${p.x}px)`, zIndex: selected === n.id ? 20 : 2 }}>
                      {isCurrent && (
                        <>
                          <motion.div className={s.startTag} style={{ color: pal.label }} animate={{ y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
                            Start
                          </motion.div>
                          <div className={s.mascot} style={{ [p.x > 0 ? 'right' : 'left']: 50 } as React.CSSProperties}>
                            <Zlatko state={mascot} size={110} cosmetic={cosmetic} />
                          </div>
                        </>
                      )}
                      {peekCast(nodes, i, isCurrent) && (
                        <div className={s.castPeek} style={{ [p.x > 0 ? 'right' : 'left']: 50 } as React.CSSProperties}>
                          <CastMember who={peekCast(nodes, i, isCurrent)!} size={64} />
                        </div>
                      )}
                      <Node n={n} pal={pal} onTap={onNode} progress={n.kind === 'lesson' ? n.round / n.rounds : 0} />
                      <AnimatePresence>{selected === n.id && <Popover n={n} pal={pal} x={p.x} />}</AnimatePresence>
                    </div>
                  );
                })}
              </UnitPath>
              )}
              {(unit.planned?.length ?? 0) > 0 && (
                <div className={s.ahead}>
                  <p className={s.aheadTitle}>
                    <LockIcon size={20} /> The trail ahead
                  </p>
                  <div className={s.aheadStops}>
                    {(unit.planned ?? []).map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                  <p className={s.aheadNote}>
                    {(unit.lessons.length ? allDone(nodes) : !!map[ui - 1]?.unit.lessons.length && allDone(map[ui - 1].nodes))
                      ? `You've reached the edge of the map! ${MASCOT_NAME} is still scouting this part of the trail. Keep your streak alive with Practice.`
                      : `Finish the lessons above to explore more of ${REGION_NAMES[unit.region]}.`}
                  </p>
                </div>
              )}
            </section>
          );
        })}
        <div className={s.end}>
          <Zlatko state="celebrate" size={90} cosmetic={cosmetic} />
          <p>
            <GlossText text="Maribor, your new home. {Dobrodošli|Welcome}!" />
          </p>
        </div>
      </div>
      <BottomNav active="" />
      <AnimatePresence>{chestOpen && <ChestModal chestId={chestOpen} onClose={() => setChestOpen(null)} />}</AnimatePresence>
    </div>
  );
}

/**
 * A unit's stretch of path. Its height is known up front, so the nodes are only drawn when it comes near the screen:
 * with a dozen units the map opens several times faster on an older phone, and nothing moves when they appear.
 */
function UnitPath({ height, root, eager, children }: { height: number; root: RefObject<HTMLDivElement | null>; eager: boolean; children: () => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(eager || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setNear(eager || e.isIntersecting), { root: root.current, rootMargin: '900px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [root, eager]);
  return (
    <div className={s.path} style={{ height }} ref={ref}>
      {near && children()}
    </div>
  );
}

/** Who stands next to a node: lesson cast once unlocked, or the cast of an open story/podcast (never the same person twice in a row). */
function peekCast(nodes: MapNode[], i: number, isCurrent: boolean): CastId | null {
  const who = (n: MapNode | undefined, current = false): CastId | null => {
    if (!n) return null;
    if (n.kind === 'lesson') return n.lesson.cast && n.status !== 'locked' && !current ? n.lesson.cast : null;
    if (n.kind === 'story' && n.status === 'open') return n.story.cast;
    if (n.kind === 'podcast' && n.status === 'open') return n.podcast.guest;
    if (n.kind === 'call' && n.status === 'open') return n.call.cast;
    if (n.kind === 'adventure' && n.status === 'open') return 'gregor';
    return null;
  };
  const mine = who(nodes[i], isCurrent);
  if (!mine) return null;
  const prev = nodes.slice(0, i).reverse().find((n) => n.kind !== 'chest');
  return prev && who(prev) === mine ? null : mine;
}

function SectionHead({ index, jump }: { index: number; jump?: ReactNode }) {
  const sec = SECTIONS.find((x) => x.index === index);
  if (!sec) return null;
  return (
    <>
    <div className={s.sectionHead}>
      <span className={s.sectionLine} />
      <button
        className={s.sectionText}
        aria-label={`Section ${sec.index}, ${sec.cefr}: ${sec.title}. See all sections`}
        onClick={(e) => {
          e.stopPropagation();
          sfx.tap();
          navigate('/sections');
        }}
      >
        <p className={s.sectionKicker}>
          Section {sec.index} · {sec.cefr}
        </p>
        <h2 className={s.sectionTitle}>{sec.title}</h2>
        <span className={s.sectionLink}>See sections</span>
      </button>
      <span className={s.sectionLine} />
    </div>
    {jump && <div className={s.sectionJump}>{jump}</div>}
    </>
  );
}

const allDone = (nodes: MapNode[]) => nodes.every((n) => n.kind !== 'lesson' || n.status === 'done' || n.status === 'perfect');

function WhiteStar({ color = '#fff' }: { color?: string }) {
  return (
    <svg width={34} height={34} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.9c.4 0 .8.2 1 .6l2.6 5.2 5.7.8c.9.1 1.3 1.3.6 1.9l-4.1 4 1 5.7c.2.9-.8 1.6-1.6 1.2L12 18.6l-5.1 2.7c-.8.4-1.8-.3-1.6-1.2l1-5.7-4.1-4c-.7-.6-.3-1.8.6-1.9l5.7-.8L11 2.5c.2-.4.6-.6 1-.6Z" fill={color} />
    </svg>
  );
}

function StickyHeader({ unit, onTips }: { unit: Unit; onTips?: (u: Unit) => void }) {
  const { base, shadow, ink } = unitPalette(unit.color);
  return (
    <motion.div className={s.stickyWrap} initial={{ y: -90 }} animate={{ y: 0 }} exit={{ y: -90 }} transition={{ type: 'spring', stiffness: 500, damping: 36 }}>
    <motion.div className={s.sticky} style={{ color: ink }} animate={{ backgroundColor: base, boxShadow: `0 4px 0 ${shadow}` }}>
      <div>
        <p className={s.bannerKicker}>
          Unit {unit.index} · {REGION_NAMES[unit.region]}
        </p>
        <p className={s.stickyTitle}>{unit.title}</p>
      </div>
      {unit.lessons.length > 0 && (
        <button
          className={s.stickyBtn}
          aria-label="Unit guidebook"
          onClick={() => {
            sfx.tap();
            onTips?.(unit);
          }}
        >
          <BookIcon size={22} />
        </button>
      )}
    </motion.div>
    </motion.div>
  );
}

/** Spoken after the node's name by screen readers. */
function nodeState(n: MapNode): string {
  if (n.kind === 'planned') return '';
  if (n.status === 'locked') return ', locked';
  if (n.kind === 'lesson' && n.legendary) return ', legendary';
  if (n.status === 'done' || n.status === 'perfect' || n.status === 'claimed') return ', done';
  return n.kind === 'lesson' && n.rounds > 1 ? `, round ${Math.min(n.round + 1, n.rounds)} of ${n.rounds}` : '';
}

function Node({ n, pal, onTap, progress = 0 }: { n: MapNode; pal: UnitPalette; onTap: (n: MapNode) => void; progress?: number }) {
  const { base, shadow, light } = pal;
  let face = base;
  let edge = shadow;
  let icon: ReactNode;
  let ring = false;
  let done = false;
  if (n.kind === 'lesson') {
    if (n.status === 'locked') {
      face = 'var(--line)';
      edge = 'var(--line-strong)';
      icon = n.lesson.review ? <TrophyIcon size={34} muted /> : <WhiteStar color="#bcc3c5" />;
    } else if (n.legendary) {
      // Legendary: a deeper gold coin with Zlatorog's horn crown, so it never reads as "perfect"
      face = 'var(--legend)';
      edge = 'var(--legend-shadow)';
      icon = (
        <span className={s.legendFace}>
          <HornMark size={38} color="var(--legend-shadow)" />
        </span>
      );
    } else if (n.status === 'perfect') {
      face = 'var(--gold)';
      edge = 'var(--gold-shadow)';
      icon = (
        <svg width={36} height={36} viewBox="0 0 24 24" aria-hidden>
          <path d="M12 1.9c.4 0 .8.2 1 .6l2.6 5.2 5.7.8c.9.1 1.3 1.3.6 1.9l-4.1 4 1 5.7c.2.9-.8 1.6-1.6 1.2L12 18.6l-5.1 2.7c-.8.4-1.8-.3-1.6-1.2l1-5.7-4.1-4c-.7-.6-.3-1.8.6-1.9l5.7-.8L11 2.5c.2-.4.6-.6 1-.6Z" fill="#fff" />
        </svg>
      );
    } else if (n.lesson.review) {
      icon = <TrophyIcon size={38} />;
      ring = n.status === 'current';
    } else if (n.status === 'done') icon = <CheckIcon size={34} color="#fff" />;
    else {
      icon = <WhiteStar />;
      ring = true;
    }
  } else if (n.kind === 'story' || n.kind === 'podcast' || n.kind === 'call' || n.kind === 'adventure') {
    const Glyph = n.kind === 'story' ? BookGlyph : n.kind === 'call' ? PhoneGlyph : n.kind === 'adventure' ? ControllerGlyph : HeadphonesGlyph;
    if (n.status === 'locked') {
      face = 'var(--line)';
      edge = 'var(--line-strong)';
      icon = <Glyph color="#bcc3c5" />;
    } else {
      // extras get a light face with a coloured glyph, so they read as bonus stops on the trail
      face = light;
      edge = base;
      icon = <Glyph color={shadow} />;
      done = n.status === 'done';
    }
  } else if (n.kind === 'chest') {
    face = n.status === 'locked' ? '#e1ebec' : n.status === 'claimed' ? '#f4ede2' : 'var(--gold-light)';
    edge = n.status === 'locked' ? '#c3d3d6' : n.status === 'claimed' ? '#e2d6c2' : 'var(--gold-shadow)';
    icon = (
      <img
        src={chestSrc(n.tier, n.status === 'claimed')}
        alt=""
        draggable={false}
        style={{ width: 50, height: 50, objectFit: 'contain', ...(n.status === 'locked' ? { filter: 'grayscale(1) brightness(1.15) contrast(0.85)', opacity: 0.75 } : null) }}
      />
    );
  } else {
    face = '#e1ebec';
    edge = '#c3d3d6';
    icon = <LockIcon size={30} />;
  }
  return (
    <motion.button
      className={`${s.node} ${n.kind === 'chest' ? s.chestNode : ''}`}
      data-node={n.id}
      style={{ background: edge }}
      onClick={(e) => {
        e.stopPropagation();
        onTap(n);
      }}
      animate={n.kind === 'chest' && n.status === 'ready' ? { rotate: [0, -6, 6, -4, 0], transition: { duration: 0.8, repeat: Infinity, repeatDelay: 1.4 } } : {}}
      whileTap={{ scale: 0.94 }}
      aria-label={`${n.kind === 'lesson' ? n.lesson.title : n.kind === 'chest' ? 'Checkpoint chest' : n.kind === 'story' ? `Story: ${n.story.title}` : n.kind === 'podcast' ? `Podcast: ${n.podcast.title}` : n.kind === 'call' ? `Call: ${n.call.title}` : n.kind === 'adventure' ? `Adventure: ${n.adventure.title}` : n.title}${nodeState(n)}`}
    >
      {ring && (
        // Oval ring around the whole button (70×57 face + 8px edge = 70×65) with an even 7px gap; starts at the top.
        // It fills with the lesson's practice rounds (round / rounds), empty on a lesson not started yet.
        <svg className={s.ring} viewBox="0 0 98 93" aria-hidden>
          <path d="M49 3.5 A45.5 43 0 1 1 48.99 3.5" fill="none" stroke="var(--line)" strokeWidth="7" />
          {progress > 0 && (
          <motion.path
            d="M49 3.5 A45.5 43 0 1 1 48.99 3.5"
            fill="none"
            stroke={base}
            strokeWidth="7"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: progress }}
            transition={{ duration: 0.9, delay: 0.3, ease: 'easeOut' }}
          />
          )}
        </svg>
      )}
      <span className={s.nodeFace} style={{ background: face }} data-face>
        {icon}
      </span>
      {done && (
        <span className={s.doneBadge} aria-hidden>
          <CheckIcon size={16} color="#fff" />
        </span>
      )}
    </motion.button>
  );
}

function Popover({ n, pal, x }: { n: MapNode; pal: UnitPalette; x: number }) {
  const { base, shadow, ink, label } = pal;
  const rec = useGame((g) => (n.kind === 'lesson' ? g.lessons[n.id] : undefined));
  const advStars = useGame((g) => (n.kind === 'adventure' ? (g.adventureStars?.[n.id] ?? 0) : 0));
  // a finished lesson's popover has two buttons: make sure both are on screen above the bottom nav
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 260);
    return () => clearTimeout(t);
  }, []);
  // the four rounds of a node: which one is next, and what it's about
  const audio = listenOk();
  const playing = n.kind === 'lesson' && n.rounds > 1 && n.status === 'current' ? n.round : -1;
  // (stories and podcasts show no score line: they're about reading and listening)
  let title = '';
  let sub = '';
  let action: ReactNode = null;
  let locked = true;
  if (n.kind === 'lesson') {
    title = n.lesson.title;
    sub = n.status === 'locked' ? (n.lesson.review ? 'Finish the unit to unlock its review.' : 'Finish the lessons before this one to unlock it.') : n.lesson.review ? 'Build, type and listen: prove you know this unit.' : playing > 0 ? roundInfo(playing, audio).blurb : n.lesson.subtitle;
    locked = n.status === 'locked';
    if (!locked)
      action = (
        <>
          <Button block variant="white" style={{ ['--text' as string]: label }} onClick={() => launchLesson(`/lesson/${n.id}`, { from: document.querySelector(`[data-node="${n.id}"]`), color: base, ink, go: playing > 0 ? roundInfo(playing, audio).go : undefined })}>
            {n.status === 'current' && n.round > 0 ? `Start round ${n.round + 1}  +10 XP` : n.status === 'current' || rec?.skipped ? 'Start  +10 XP' : 'Practise  +10 XP'}
          </Button>
          {rec && n.status !== 'current' && canLegendary(n.lesson) && (
            <Button block variant="gold" className={s.legendBtn} icon={<HornMark size={22} />} onClick={() => navigate(`/legendary/${n.id}`)}>
              {rec.legendary ? 'Legendary again' : 'Legendary'}  +{LEGENDARY.total} XP
            </Button>
          )}
        </>
      );
  } else if (n.kind === 'story' || n.kind === 'podcast') {
    const isStory = n.kind === 'story';
    const item = isStory ? n.story : n.podcast;
    title = isStory ? `Story: ${item.title}` : `Podcast, episode ${n.podcast.episode}: ${item.title}`;
    locked = n.status === 'locked';
    sub = locked ? `Finish all rounds of “${LESSON_BY_ID[item.after]?.title}” to unlock this ${isStory ? 'story' : 'episode'}.` : isStory ? `${item.blurb} With ${CAST[n.story.cast].name}.` : `${item.blurb} With ${MASCOT_NAME} and ${CAST[n.podcast.guest].name}.`;
    if (!locked)
      action = (
        <Button block variant="white" style={{ ['--text' as string]: label }} onClick={() => navigate(`/${isStory ? 'story' : 'podcast'}/${n.id}`)}>
          {n.status === 'done' ? (isStory ? 'Read again' : 'Listen again') : isStory ? 'Read story  +XP' : 'Listen  +XP'}
        </Button>
      );
  } else if (n.kind === 'call') {
    const c = n.call;
    title = `Call with ${CAST[c.cast].name}: ${c.title}`;
    locked = n.status === 'locked';
    sub = locked ? `Finish all rounds of “${LESSON_BY_ID[c.after]?.title}” and ${CAST[c.cast].name} will ring you.` : `${c.blurb} Tap a reply to answer.`;
    if (!locked)
      action = (
        <Button block variant="white" style={{ ['--text' as string]: label }} onClick={() => navigate(`/call/${n.id}`)}>
          {n.status === 'done' ? 'Call again' : 'Pick up  +XP'}
        </Button>
      );
  } else if (n.kind === 'adventure') {
    const a = n.adventure;
    title = `Adventure: ${a.title}`;
    locked = n.status === 'locked';
    sub = locked ? `Finish all rounds of “${LESSON_BY_ID[a.after]?.title}” to unlock this adventure.` : a.blurb;
    if (!locked)
      action = (
        <Button block variant="white" style={{ ['--text' as string]: label }} onClick={() => navigate(`/adventure/${n.id}`)}>
          {n.status === 'done' ? `Play again${advStars ? ` · ${advStars}/3 stars` : ''}` : 'Play  +XP'}
        </Button>
      );
  } else if (n.kind === 'chest') {
    title = 'Checkpoint chest';
    sub = n.status === 'locked' ? 'Reach this point on the trail to open it.' : 'Already opened. Well done!';
  } else {
    title = n.title;
    sub = `This stretch of the trail is still locked. Finish the lessons above to reach ${REGION_NAMES[n.unit.region]}.`;
  }
  return (
    <motion.div
      ref={ref}
      className={s.popover}
      style={{ background: locked ? '#fff' : base, color: locked ? 'var(--ink)' : ink, borderColor: locked ? 'var(--line)' : shadow, marginLeft: -x }}
      initial={{ opacity: 0, scale: 0.8, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: -8 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      onClick={(e) => e.stopPropagation()}
    >
      <span className={s.popArrow} style={{ left: `calc(50% + ${x}px)`, background: locked ? '#fff' : base, borderColor: locked ? 'var(--line)' : shadow }} />
      <h3 className={s.popTitle}>{title}</h3>
      <p className={s.popSub} style={{ color: locked ? 'var(--ink-soft)' : ink }}>
        {sub}
      </p>
      {playing >= 0 && n.kind === 'lesson' && (
        <ol className={s.rounds} style={{ color: ink }}>
          {Array.from({ length: n.rounds }, (_, i) => {
            const r = roundInfo(i, audio);
            const state = i < playing ? 'done' : i === playing ? 'now' : 'next';
            return (
              <li key={i} className={`${s.round} ${state === 'now' ? s.roundNow : state === 'next' ? s.roundNext : ''}`} aria-label={`Round ${i + 1}: ${r.name}${state === 'done' ? ', done' : state === 'now' ? ', up next' : ''}`}>
                <span className={s.roundDot} style={state === 'done' ? { background: shadow, color: '#fff' } : { color: label }}>
                  {state === 'done' ? <CheckIcon size={20} color="#fff" /> : <RoundGlyph kind={r.kind} size={24} />}
                </span>
                {r.name}
              </li>
            );
          })}
        </ol>
      )}
      {rec && playing < 0 && (
        <p className={s.popMeta}>
          {rec.skipped ? 'Skipped with a unit test' : `${rec.legendary ? 'Legendary · ' : ''}Completed ${rec.completions}× · best ${Math.round(rec.bestAccuracy * 100)}%`}
        </p>
      )}
      {action}
    </motion.div>
  );
}
