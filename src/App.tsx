import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { navigate, useRoute } from './lib/router';
import { unlockAudio } from './lib/sound';
import { listenOk, unlockSpeech } from './lib/speech';
import { speakOk } from './lib/listen';
import { dayKey } from './lib/date';
import { maybeNotify } from './lib/reminders';
const Dev = lazy(() => import('./screens/Dev'));
import Home from './screens/Home';
import Guidebook from './screens/Guidebook';
import Phrasebook from './screens/Phrasebook';
import { LessonPlayer } from './lesson/LessonPlayer';
import { LESSON_BY_ID } from './content/units';
import { buildLegendary, buildLesson, buildPractice, buildRefresh, buildSkipTest, buildWeakSpot, canLegendary, findWeakSpot, REFRESH_MIN_WORDS, tipExample } from './engine/build';
import { WeakSpotIntro } from './lesson/WeakSpot';
import { buildDrill, sessionPatterns, unlockedPatterns } from './engine/drills';
import { TIP_BY_ID } from './content/tips';
import { LegendaryIntro } from './lesson/Legendary';
import { SkipIntro } from './lesson/SkipTest';
import { buildMap, nextRound, skipPlan } from './engine/progress';
import type { Lesson } from './content/types';
import Practice, { practiceWordIds } from './screens/Practice';
import League from './screens/League';
import Quests from './screens/Quests';
import Sections from './screens/Sections';
import { LeagueWeekEnd } from './screens/LeagueWeekEnd';
import WordRush from './screens/WordRush';
import FlashCards from './screens/FlashCards';
import Profile from './screens/Profile';
import Onboarding from './screens/Onboarding';
import Welcome from './screens/Welcome';
import SignIn from './screens/SignIn';
import { SaveInviteSheet } from './components/SaveInvite';
import { initCloud, needsWelcome, openDay, onAppHidden, onAppVisible, onOnline, useAccount } from './cloud/account';
const IconArt = lazy(() => import('./screens/Brand').then((m) => ({ default: m.IconArt })));
const SplashArt = lazy(() => import('./screens/Brand').then((m) => ({ default: m.SplashArt })));
import { STORY_BY_ID } from './content/stories';
import { PODCAST_BY_ID } from './content/podcasts';
import { StoryPlayer } from './stories/StoryPlayer';
import { PodcastPlayer } from './stories/PodcastPlayer';
import { CallPlayer } from './stories/CallPlayer';
import { AdventurePlayer } from './adventure/AdventurePlayer';
import { ADVENTURE_BY_ID } from './content/adventures';
import { CALL_BY_ID } from './content/calls';
import { useGame } from './store/game';
import { dueWords, weakestWords } from './lib/srs';
import { GoalSheet, HeartsSheet, StreakSheet } from './components/Sheets';
import { ReminderBanner, type WelcomeBack } from './components/ReminderBanner';
import { LessonLaunchOverlay } from './components/LessonLaunch';
import { shouldPrimeNotifications } from './components/NotifyPrimer';

type Sheet = 'streak' | 'goal' | 'hearts' | null;
const TABS = ['', 'home', 'practice', 'quests', 'league', 'profile'];

export default function App() {
  const route = useRoute();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [welcome, setWelcome] = useState<WelcomeBack | null>(null);
  const [bannerHidden, setBannerHidden] = useState(false);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      unlockSpeech();
    };
    // iOS only counts the end of a touch as a "user gesture" for sound, so listen to click as well as pointerdown
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('click', unlock);
    initCloud();
    window.addEventListener('online', onOnline);
    const prev = useGame.getState().streak.count;
    const r = openDay();
    if (r.lost || r.usedFreezes) setWelcome({ lost: r.lost, usedFreezes: r.usedFreezes, prevStreak: prev });
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        openDay();
        onAppVisible();
      } else {
        onAppHidden();
        const g = useGame.getState();
        void maybeNotify({ enabled: g.notifications, doneToday: g.streak.lastDay === dayKey(), today: dayKey() });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    const heartTimer = setInterval(() => useGame.getState().syncHearts(), 60_000);
    return () => {
      clearInterval(heartTimer);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('click', unlock);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // close sheets on navigation
  useEffect(() => setSheet(null), [route.path]);

  const onboarded = useGame((g) => g.onboarded);
  const leagueResult = useGame((g) => g.leagueResult);
  const userId = useAccount((a) => a.userId);
  const inviteSeen = useAccount((a) => a.inviteSeen);
  const lessonCount = useGame((g) => Object.keys(g.lessons).length);
  // the notification primer comes first on the map; the save invite waits for it
  const priming = useGame((g) => shouldPrimeNotifications(g));
  // needsWelcome() reads the save: re-render when XP changes (lessons are subscribed just above)
  useGame((g) => g.xpTotal);
  // "Get started" on the welcome screen when already onboarded (no progress yet): don't show it again this visit
  const [welcomeDone, setWelcomeDone] = useState(false);
  // Welcome: first launch, or signed out with nothing on this device. Signed in but never onboarded: onboarding.
  const showWelcome = !userId && (!onboarded || (!welcomeDone && needsWelcome()));
  const free = ['dev', 'lesson', 'welcome', 'signin'];
  const path = showWelcome && !free.includes(route.path) ? 'hi' : !onboarded && !free.includes(route.path) ? 'welcome' : route.path;

  let content;
  switch (path) {
    case 'hi':
      content = (
        <Welcome
          onStart={() => {
            setWelcomeDone(true);
            navigate(onboarded ? '/' : '/welcome');
          }}
          onSignIn={() => navigate('/signin')}
        />
      );
      break;
    case 'welcome':
      content = <Onboarding />;
      break;
    case 'signin':
      content = <SignIn key={route.params[0] ?? ''} start={route.params[0]} />;
      break;
    case 'dev':
      if (import.meta.env.DEV && route.params[0] === 'icon') return <Suspense fallback={null}><IconArt /></Suspense>;
      if (import.meta.env.DEV && route.params[0] === 'splash') return <Suspense fallback={null}><SplashArt /></Suspense>;
      content = <Suspense fallback={null}><Dev /></Suspense>;
      break;
    case 'lesson': {
      const lesson = LESSON_BY_ID[route.params[0]];
      if (!lesson) {
        navigate('/');
        return null;
      }
      content = <LessonPlayer key={lesson.id} lessonId={lesson.id} tipId={lesson.tip} build={() => buildLesson(lesson, { audio: listenOk(), speak: speakOk(), review: reviewCandidates(), replay: (useGame.getState().lessons[lesson.id]?.completions ?? 0) > 0, round: nextRound(useGame.getState().lessons[lesson.id], lesson) })} onExit={() => navigate('/')} />;
      break;
    }
    case 'legendary': {
      const lesson = LESSON_BY_ID[route.params[0]];
      // only a finished (all rounds played), normal lesson can be replayed as Legendary
      const node = lesson && buildMap(useGame.getState()).flatMap((u) => u.nodes).find((n) => n.id === lesson.id);
      if (!lesson || !canLegendary(lesson) || !node || node.kind !== 'lesson' || (node.status !== 'done' && node.status !== 'perfect')) {
        navigate('/');
        return null;
      }
      content = <LegendaryRun key={lesson.id} lesson={lesson} />;
      break;
    }
    case 'skip':
      content = <SkipRun key={route.params[0]} unitId={route.params[0]} />;
      break;
    case 'practice':
      content = <Practice onStreak={() => setSheet('streak')} onXp={() => setSheet('goal')} onHearts={() => setSheet('hearts')} />;
      break;
    case 'review':
      content = <ReviewSession />;
      break;
    case 'rush':
      content = <WordRush />;
      break;
    case 'cards':
      content = <FlashCards />;
      break;
    case 'refresh':
      content = <RefreshRun />;
      break;
    case 'weak':
      content = <WeakRun />;
      break;
    case 'build':
      content = <DrillRun />;
      break;
    case 'story': {
      const story = STORY_BY_ID[route.params[0]];
      const back = route.params[1] === 'practice' ? '/practice' : '/';
      if (!story) {
        navigate(back);
        return null;
      }
      content = <StoryPlayer key={story.id} storyId={story.id} onExit={() => navigate(back)} />;
      break;
    }
    case 'podcast': {
      const pod = PODCAST_BY_ID[route.params[0]];
      const back = route.params[1] === 'practice' ? '/practice' : '/';
      if (!pod) {
        navigate(back);
        return null;
      }
      content = <PodcastPlayer key={pod.id} podcastId={pod.id} onExit={() => navigate(back)} />;
      break;
    }
    case 'call': {
      const call = CALL_BY_ID[route.params[0]];
      const back = route.params[1] === 'practice' ? '/practice' : '/';
      if (!call) {
        navigate(back);
        return null;
      }
      content = <CallPlayer key={call.id} callId={call.id} onExit={() => navigate(back)} />;
      break;
    }
    case 'adventure': {
      const adv = ADVENTURE_BY_ID[route.params[0]];
      const back = route.params[1] === 'practice' ? '/practice' : '/';
      if (!adv) {
        navigate(back);
        return null;
      }
      content = <AdventurePlayer key={adv.id} adventureId={adv.id} onExit={() => navigate(back)} />;
      break;
    }
    case 'phrases':
      content = <Phrasebook key="phrases" situation={route.params[0]} />;
      break;
    case 'guide':
      content = <Guidebook key={route.params[0]} unitId={route.params[0]} onBack={() => navigate('/')} />;
      break;
    case 'sections':
      content = <Sections onBack={() => navigate('/')} />;
      break;
    case 'quests':
      content = <Quests onStreak={() => setSheet('streak')} onXp={() => setSheet('goal')} onHearts={() => setSheet('hearts')} />;
      break;
    case 'league':
      content = <League onStreak={() => setSheet('streak')} onXp={() => setSheet('goal')} onHearts={() => setSheet('hearts')} />;
      break;
    case 'profile':
      content = <Profile onStreak={() => setSheet('streak')} onXp={() => setSheet('goal')} onHearts={() => setSheet('hearts')} onGoal={() => setSheet('goal')} />;
      break;
    default:
      content = (
        <Home
          onTips={(u) => navigate(`/guide/${u.id}`)}
          onStreak={() => setSheet('streak')}
          onXp={() => setSheet('goal')}
          onHearts={() => setSheet('hearts')}
          banner={
            !bannerHidden && (
              <ReminderBanner
                welcome={welcome}
                onDismiss={() => {
                  setBannerHidden(true);
                  setWelcome(null);
                }}
              />
            )
          }
        />
      );
  }

  return (
    <div className="app-frame">
      {content}
      <LessonLaunchOverlay />
      <AnimatePresence>
        {/* week-end league result: only over the tab screens, never mid-lesson */}
        {leagueResult && onboarded && TABS.includes(path) && <LeagueWeekEnd key="league-weekend" result={leagueResult} onClose={() => useGame.getState().dismissLeagueResult()} />}
      </AnimatePresence>
      <AnimatePresence>
        {/* after the first lesson, once: invite a guest to save their progress (never over the week-end result) */}
        {!userId && !inviteSeen && onboarded && lessonCount > 0 && !leagueResult && !priming && (path === '' || path === 'home') && !sheet && <SaveInviteSheet key="save-invite" />}
      </AnimatePresence>
      <AnimatePresence>
        {sheet === 'streak' && <StreakSheet key="streak" onClose={() => setSheet(null)} />}
        {sheet === 'goal' && <GoalSheet key="goal" onClose={() => setSheet(null)} />}
        {sheet === 'hearts' && <HeartsSheet key="hearts" onClose={() => setSheet(null)} />}
      </AnimatePresence>
    </div>
  );
}

/** Older words to mix into a new lesson: weakest first, with some randomness so it isn't always the same two. */
function reviewCandidates(): string[] {
  const srs = useGame.getState().srs;
  const pool = Array.from(new Set([...dueWords(srs, new Date()), ...weakestWords(srs, 6)])).slice(0, 6);
  return pool.sort(() => Math.random() - 0.5);
}

/** Legendary replay: the dark intro, then the run; "Try again" starts a fresh run straight away (unlimited, free). */
function LegendaryRun({ lesson }: { lesson: Lesson }) {
  const [run, setRun] = useState(0);
  if (!run) return <LegendaryIntro lessonTitle={lesson.title} onStart={() => setRun(1)} onLater={() => navigate('/')} />;
  return (
    <LessonPlayer
      key={run}
      mode="legendary"
      lessonId={lesson.id}
      lessonTitle={lesson.title}
      build={() => buildLegendary(lesson, { audio: listenOk() })}
      onRetry={() => setRun((n) => n + 1)}
      onExit={() => navigate('/')}
    />
  );
}

/**
 * Unit skip test ("Jump here?"): intro, then the test; "Try again" starts a fresh one. The plan (which unit, which
 * lessons get skipped) is frozen on entry so the pass, which changes the map, doesn't bounce the results away.
 */
function SkipRun({ unitId }: { unitId: string }) {
  const [plan] = useState(() => skipPlan(useGame.getState(), unitId));
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!plan) navigate('/');
  }, [plan]);
  if (!plan) return null;
  if (!run) return <SkipIntro unit={plan.unit} onStart={() => setRun(1)} onLater={() => navigate('/')} />;
  return (
    <LessonPlayer
      key={run}
      mode="test"
      lessonId={null}
      testUnit={plan.unit}
      build={() => buildSkipTest(plan.unit, plan.lessonIds.map((id) => LESSON_BY_ID[id]).filter(Boolean), { audio: listenOk() })}
      onRetry={() => setRun((n) => n + 1)}
      onExit={() => navigate('/')}
    />
  );
}

/**
 * Daily refresh: today's seeded set (the day and the learned words are frozen on entry, so finishing it, which
 * changes SRS, doesn't rebuild it). The first finish of the day pays a wood chest.
 */
function RefreshRun() {
  const [setup] = useState(() => {
    const g = useGame.getState();
    const learned = Object.keys(g.srs);
    const day = dayKey();
    return { day, learned, done: Object.keys(g.lessons), first: !g.refreshDone?.[day], ok: learned.length >= REFRESH_MIN_WORDS };
  });
  useEffect(() => {
    if (!setup.ok) navigate('/practice');
  }, [setup.ok]);
  if (!setup.ok) return null;
  return (
    <LessonPlayer
      mode="refresh"
      lessonId={null}
      build={() => buildRefresh(setup.day, setup.learned, setup.done, { audio: listenOk() })}
      resultsText={{
        heading: 'Daily refresh done!',
        message: setup.first ? "That's today's set. Here's a bonus chest, and a fresh set waits tomorrow." : 'Same set as earlier today. A fresh one waits tomorrow.',
      }}
      onExit={() => navigate('/practice')}
    />
  );
}

/** Sentence builder: patterns filled with words you know (learned words and finished lessons frozen on entry). */
function DrillRun() {
  const [setup] = useState(() => {
    const g = useGame.getState();
    return { learned: new Set(Object.keys(g.srs)), done: new Set(Object.keys(g.lessons)), lastDone: g.patternsDone ?? {} };
  });
  const ok = unlockedPatterns(setup.learned, setup.done).length > 0;
  useEffect(() => {
    if (!ok) navigate('/practice');
  }, [ok]);
  if (!ok) return null;
  return (
    <LessonPlayer
      lessonId={null}
      build={() => {
        const exs = buildDrill(setup.learned, setup.done, { lastDone: setup.lastDone });
        // remember the patterns as practised now, so the next session starts with others
        const now = Date.now();
        useGame.setState((g) => ({ patternsDone: { ...(g.patternsDone ?? {}), ...Object.fromEntries(sessionPatterns(exs).map((id) => [id, now])) } }));
        return exs;
      }}
      resultsText={{ heading: 'Sentences built!', message: 'You made those sentences yourself. That is how real conversations start.' }}
      onExit={() => navigate('/practice')}
    />
  );
}

/** Weak spot: the concept is picked once on entry, then the intro card, then the session. */
function WeakRun() {
  const [weak] = useState(() => {
    const g = useGame.getState();
    const w = findWeakSpot(g.srs, g.lessons);
    const tip = w ? TIP_BY_ID[w.tipId] : undefined;
    const example = w ? tipExample(w.tipId, w.words) : null;
    return w && tip && example ? { ...w, tip, example } : null;
  });
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!weak) navigate('/practice');
  }, [weak]);
  if (!weak) return null;
  if (!run) return <WeakSpotIntro tip={weak.tip} example={weak.example} strength={weak.strength} onStart={() => setRun(1)} onLater={() => navigate('/practice')} />;
  return (
    <LessonPlayer
      key={run}
      mode="weak"
      lessonId={null}
      build={() => buildWeakSpot(weak.lessonIds, weak.words, { audio: listenOk() })}
      resultsText={{ heading: 'Weak spot stronger!', message: `“${weak.tip.title}” is sticking better now, and you won back a heart.` }}
      onExit={() => navigate('/practice')}
    />
  );
}

/** Freezes the review word list for the whole session (SRS updates on completion must not remount it). */
function ReviewSession() {
  const [ids] = useState(() => practiceWordIds(useGame.getState().srs));
  useEffect(() => {
    if (!ids.length) navigate('/practice');
  }, [ids]);
  if (!ids.length) return null;
  return <LessonPlayer lessonId={null} build={() => buildPractice(ids, { audio: listenOk() })} onExit={() => navigate('/practice')} />;
}
