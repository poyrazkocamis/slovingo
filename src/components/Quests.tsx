/**
 * Quest pieces shared by the Quests screen and the Results chain: the monthly challenge card (bar ending in the
 * month's medallion) and the daily quest rows (bar ending in the quest's tiered chest).
 */
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { MONTH_TARGET, type Quest, type QuestKind } from "../lib/quests";
import { ProgressBar } from "./ui/ProgressBar";
import { chestSrc } from "./ChestModal";
import { Medallion, MONTH_MEDALS, monthIndex, monthName } from "./Medallion";
import { FlameIcon, StarIcon, TargetIcon, XpIcon } from "./icons";
import s from "./Quests.module.css";

const GLYPH: Record<QuestKind, (p: { size: number }) => React.ReactNode> = {
  xp: XpIcon,
  lessons: StarIcon,
  combo: FlameIcon,
  perfect: TargetIcon,
};

/** Delays a value change so bars can visibly fill from `before` to `after`. */
function useLater(before: number, after: number, delayMs: number) {
  const [v, setV] = useState(before);
  useEffect(() => {
    const t = setTimeout(() => setV(after), delayMs);
    return () => clearTimeout(t);
  }, [after, delayMs]);
  return v;
}

export function QuestChest({
  tier,
  done,
  size = 40,
}: {
  tier: Quest["tier"];
  done: boolean;
  size?: number;
}) {
  return (
    <motion.img
      key={done ? "open" : "closed"}
      src={chestSrc(tier, done)}
      alt={`${tier} chest${done ? ", earned" : ""}`}
      data-tier={tier}
      draggable={false}
      className={s.chest}
      style={{ width: size, height: size }}
      initial={done ? { scale: 0.4, rotate: -10 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 10 }}
    />
  );
}

/** One daily quest: glyph, label, a bar with "n / target" inside, the tiered chest at the end. */
export function QuestRow({
  quest,
  before,
  after,
  delay = 0,
}: {
  quest: Quest;
  before: number;
  after: number;
  delay?: number;
}) {
  const v = useLater(before, after, delay * 1000);
  const done = v >= quest.target;
  const Glyph = GLYPH[quest.kind];
  return (
    <div className={s.quest} data-testid="quest-row">
      <span className={s.glyph}>
        <Glyph size={34} />
      </span>
      <div className={s.questMain}>
        <span className={s.questLabel}>{quest.label}</span>
        <div className={s.barRow}>
          <div className={s.bar}>
            <ProgressBar
              value={v / quest.target}
              color={done ? "gold" : "alpine"}
              height={20}
              glint={false}
              pulse={done && after > before ? 1 : 0}
            />
            <span className={s.barText}>
              {v} / {quest.target}
            </span>
          </div>
          <QuestChest tier={quest.tier} done={done} />
        </div>
      </div>
    </div>
  );
}

export function QuestList({
  rows,
  stagger = 0.25,
  start = 0.3,
}: {
  rows: { quest: Quest; before: number; after: number }[];
  stagger?: number;
  start?: number;
}) {
  return (
    <div className={s.list}>
      {rows.map((r, i) => (
        <QuestRow
          key={r.quest.id}
          quest={r.quest}
          before={r.before}
          after={r.after}
          delay={start + i * stagger}
        />
      ))}
    </div>
  );
}

/**
 * The monthly challenge card, in the month medallion's colours: month tag, title, days left, and the
 * "n / 20" bar ending in the medallion. `before` → `after` animates the bar (Results); the medallion
 * pops when the target is reached.
 */
export function MonthCard({
  month,
  before,
  after,
  daysLeft,
  delay = 0.4,
  onMedal,
  hideMedal,
}: {
  month: string;
  before: number;
  after: number;
  daysLeft?: number;
  delay?: number;
  onMedal?: () => void;
  hideMedal?: boolean;
}) {
  const v = useLater(
    Math.min(before, MONTH_TARGET),
    Math.min(after, MONTH_TARGET),
    delay * 1000,
  );
  const m = MONTH_MEDALS[monthIndex(month)];
  const done = v >= MONTH_TARGET;
  const name = monthName(month);
  return (
    <section
      className={s.month}
      style={{ ["--face" as string]: m.face, ["--deep" as string]: m.deep }}
      data-testid="month-card"
    >
      <div className={s.monthText}>
        <div className={s.tagRow}>
          <span className={s.tag}>{name}</span>
          {daysLeft !== undefined && !done && (
            <span className={s.left}>
              {daysLeft} day{daysLeft === 1 ? "" : "s"} left
            </span>
          )}
        </div>
        <h2 className={s.monthTitle}>{name} challenge</h2>
        <p className={s.monthSub}>
          {done
            ? `You earned the ${m.name} medallion!`
            : `Finish ${MONTH_TARGET} quests this month for the ${m.name} medallion.`}
        </p>
        <div className={s.monthBarRow}>
          <div className={s.bar}>
            <ProgressBar
              value={v / MONTH_TARGET}
              color="gold"
              height={22}
              glint={false}
              pulse={done && after > before ? 1 : 0}
            />
            <span className={s.barText} data-testid="month-count">
              {Math.min(v, MONTH_TARGET)} / {MONTH_TARGET}
            </span>
          </div>
        </div>
      </div>
      {!hideMedal && (
        <motion.button
          type="button"
          className={s.monthMedal}
          onClick={onMedal}
          aria-label={`${m.name} medallion`}
          animate={
            done && after > before
              ? { scale: [1, 1.35, 0.92, 1.08, 1], rotate: [0, -8, 6, 0] }
              : {}
          }
          transition={{ duration: 0.9, delay: delay + 0.5 }}
        >
          <Medallion month={monthIndex(month)} size={84} />
        </motion.button>
      )}
    </section>
  );
}
