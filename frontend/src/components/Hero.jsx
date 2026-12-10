import envelope from '../assets/envelope.webp'
import magnifierPills from '../assets/magnifier-pills.webp'
import numberTable from '../assets/number-table.webp'
import pills from '../assets/pills.webp'

/**
 * The top of the page: a big poster-like title with a hand-drawn circle,
 * a solid ramen-packet green background, and one colored card per feature.
 * Color lives here; the working area below stays calm (cream and white).
 */
export default function Hero() {
  return (
    <header className="overflow-hidden bg-ramen text-ramen-cream">
      <div className="relative mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
        <img
          src={pills}
          alt=""
          width="600"
          height="900"
          className="float-slow pointer-events-none absolute top-0 right-0 hidden h-[34rem] w-auto rotate-[8deg] drop-shadow-2xl lg:block xl:-right-6"
        />
        <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-ramen-ink">
          For clinical research associates
        </p>
        <h1 className="relative mt-4 font-display text-[clamp(3rem,10vw,7.5rem)] font-extrabold leading-[0.88] tracking-tight">
          Clinical{' '}
          <Circled>
            <span className="font-serif font-normal italic">Query</span>
          </Circled>{' '}
          <br />
          Assistant
        </h1>
        <p className="mt-6 max-w-xl font-serif text-2xl italic leading-snug text-ramen-ink sm:text-3xl">
          Find the inconsistencies in trial data and query the site in minutes, not hours.
        </p>
        <a
          href="#start"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-ramen-cream px-6 py-3 font-display text-lg font-bold text-ramen-ink shadow-lg transition-transform hover:-translate-y-0.5"
        >
          Start with sample data <span aria-hidden="true">↓</span>
        </a>

        <ul aria-label="What it does" className="relative mt-12 grid gap-4 pb-12 sm:grid-cols-2 sm:pb-16">
          <Card
            className="bg-matcha-800 text-butter"
            title="Spot every issue"
            text="Missing data, impossible dates and vital signs out of range, point by point. Rules, not guesses."
            delay={0}
          >
            <div className="relative min-h-44 sm:min-h-52">
              <div className="relative z-10 flex flex-col items-start gap-2 pt-6">
                <Pill className="bg-chili-50 text-chili-700">✕ Critical range · 210 mmHg</Pill>
                <Pill className="bg-ochre-50 text-ochre-700 sm:ml-6">! Outside normal · 105 bpm</Pill>
                <Pill className="bg-paper text-ink sm:ml-2">Temperature · <i className="font-serif">not recorded</i></Pill>
              </div>
              <Photo src={magnifierPills} className="absolute -right-3 -bottom-7 h-44 rotate-[6deg] sm:-bottom-8 sm:h-56" />
            </div>
          </Card>
          <Card
            className="bg-chili-600 text-white"
            title="Draft queries with AI"
            text="Only when you ask, one patient at a time. Neutral wording, and you review every draft."
            delay={1}
          >
            <p className="w-fit rotate-[-2deg] rounded-2xl bg-white px-4 py-3 font-serif text-xl leading-snug text-ink shadow-lg">
              “Heart rate is 180 bpm at Visit 2. Please verify against source and correct or confirm.”
            </p>
          </Card>
          <Card
            className="bg-butter text-ink"
            title="Emails ready to paste"
            text="A follow-up for the site and an escalation for the medical monitor, with subject and body."
            delay={2}
          >
            <div className="relative flex items-center">
              <Photo src={envelope} className="h-40 shrink-0 -rotate-[8deg] sm:h-44" />
              <div className="-ml-14 rotate-[2deg] rounded-2xl bg-white p-4 text-sm shadow-lg ring-1 ring-ink/10">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Subject</p>
                <p className="font-semibold">Open data queries (8 patients)</p>
                <p className="mt-2 text-ink-soft">Dear [Site coordinator name], …</p>
              </div>
            </div>
          </Card>
          <Card
            className="bg-ink text-paper"
            title="Export for your tracker"
            text="One CSV with every issue and every AI draft, ready for the query log."
            delay={3}
          >
            <div className="relative">
              <Photo src={numberTable} className="h-48 w-full rounded-2xl object-cover object-[50%_55%]" />
              <p className="absolute -bottom-3 left-3 right-6 rotate-[-1.5deg] overflow-hidden rounded-2xl bg-white px-4 py-3 font-mono text-[0.6rem] leading-relaxed sm:text-xs text-ink shadow-lg">
                Row,Patient ID,Severity,Rule<br />
                5,P005,critical,SYSTOLIC_BP_OUT_OF_RANGE<br />
                7,P007,critical,MISSING_TEMPERATURE
              </p>
            </div>
          </Card>
        </ul>
      </div>
    </header>
  )
}

function Card({ className, title, text, delay, children }) {
  return (
    <li
      style={{ '--delay': `${0.15 * delay + 0.6}s` }}
      className={`card-rise flex flex-col overflow-hidden justify-between gap-6 rounded-3xl p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7 ${className}`}
    >
      <div>
        <h2 className="font-display text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed opacity-90">{text}</p>
      </div>
      <div aria-hidden="true">{children}</div>
    </li>
  )
}

/** A decorative photo: screen readers skip it (alt=""). */
function Photo({ src, className }) {
  return <img src={src} alt="" loading="lazy" className={`pointer-events-none drop-shadow-xl ${className}`} />
}

function Pill({ className, children }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold shadow-md ${className}`}>{children}</span>
  )
}

/** A loop drawn by hand around a word, with three little "look here" lines. */
function Circled({ children }) {
  return (
    <span className="relative ml-[0.2em] mr-[0.15em] inline-block">
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 220 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-x-[14%] -inset-y-[18%] h-[136%] w-[128%] overflow-visible"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      >
        <path
          className="draw text-ramen-ink"
          pathLength="1"
          strokeWidth="4"
          d="M168 14C120 2 40 6 14 34C-6 58 40 92 120 90C190 88 222 64 210 38C198 14 140 6 92 12"
        />
        <g className="sparks text-ramen-ink" strokeWidth="4">
          <path d="M222 30l24-14" />
          <path d="M226 52h28" />
          <path d="M220 74l22 14" />
        </g>
      </svg>
    </span>
  )
}
