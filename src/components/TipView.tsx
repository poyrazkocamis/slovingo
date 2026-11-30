import type { Tip } from '../content/types';
import { SpeakButton } from '../lesson/exercises';
import { RichText } from './RichText';
import s from './TipView.module.css';

/** One guidebook tip: paragraphs, an optional table, examples with audio, an optional tip box. */
export function TipView({ tip, showTitle = true }: { tip: Tip; showTitle?: boolean }) {
  return (
    <section className={s.tip}>
      {showTitle && (
        <h3 className={s.title}>
          {tip.kind === 'info' && <span className={s.kicker}>Good to know</span>}
          {tip.title}
        </h3>
      )}
      {tip.body.map((p) => (
        <p key={p} className={s.p}>
          <RichText text={p} hl={s.hl} />
        </p>
      ))}
      {tip.table && (
        <div className={s.tableWrap}>
          <table className={s.table}>
            {tip.table.caption && <caption>{tip.table.caption}</caption>}
            <thead>
              <tr>
                {tip.table.head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tip.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) => (
                    <td key={j}>
                      <RichText text={c} hl={s.hl} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tip.examples.length > 0 && (
        <div className={s.examples}>
          {tip.examples.map((e) => (
            <div key={e.sl} className={s.example}>
              <SpeakButton text={e.sl.replace(/\*\*/g, '')} />
              <div className={s.exText}>
                <div className={s.sl}>
                  <RichText text={e.sl} hl={s.hl} />
                </div>
                <div className={s.en}>{e.en}</div>
              </div>
              {e.note && <span className={s.note}>{e.note}</span>}
            </div>
          ))}
        </div>
      )}
      {tip.callout && (
        <p className={s.callout}>
          <RichText text={tip.callout} hl={s.hl} />
        </p>
      )}
    </section>
  );
}
