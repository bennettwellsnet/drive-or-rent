import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  compare,
  centsLabel,
  DEFAULT_INPUTS,
  depreciationCentsFromValue,
  effectiveDepreciationCents,
  IRS_FULL_H2_2026,
  IRS_VARIABLE_H2_2026,
  money,
  moneyWhole,
  ownCostAtMiles,
  rentalCostAtMiles,
  sampleSeries,
  STORAGE_KEY,
  TYPICAL_AIRPORT_FEE,
  TYPICAL_AIRPORT_TAX_PCT,
  TYPICAL_CDW_PER_DAY,
  type Inputs,
  type Line,
  type OwnMethod,
  type Result,
  type Winner,
} from './data/calc'
import {
  applyOwnPreset,
  applyRentalPreset,
  OWN_PRESETS,
  RENTAL_PRESETS,
} from './data/presets'

function loadInputs(): Inputs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_INPUTS }
    const parsed = JSON.parse(raw) as Partial<Inputs>
    return { ...DEFAULT_INPUTS, ...parsed }
  } catch {
    return { ...DEFAULT_INPUTS }
  }
}

function NumField({
  label,
  value,
  onChange,
  suffix,
  step = 1,
  min = 0,
  hint,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  suffix?: string
  step?: number
  min?: number
  hint?: string
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <div className="mt-1 flex items-center rounded-lg border border-white/10 bg-black/30 focus-within:border-sky-400/50">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full bg-transparent px-3 py-2 font-mono text-sm text-slate-100 outline-none"
        />
        {suffix ? (
          <span className="pr-3 text-xs text-slate-500 whitespace-nowrap">{suffix}</span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-[11px] text-slate-500">{hint}</p> : null}
    </label>
  )
}

function Pills<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { id: T; label: string }[]
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              on
                ? 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-400/40'
                : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function StackBar({
  lines,
  total,
  tone,
}: {
  lines: Line[]
  total: number
  tone: 'own' | 'rent'
}) {
  const palette =
    tone === 'own'
      ? ['bg-sky-400', 'bg-sky-500/80', 'bg-cyan-600/80', 'bg-indigo-400/70', 'bg-slate-500']
      : ['bg-amber-400', 'bg-amber-500/80', 'bg-orange-500/70', 'bg-yellow-600/70', 'bg-stone-500', 'bg-orange-300/80']
  const parts = lines.filter((l) => l.amount > 0.004)
  const denom = Math.max(total, 0.01)
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-white/10 flex">
      {parts.map((l, i) => (
        <div
          key={l.id}
          className={palette[i % palette.length]}
          style={{ width: `${(l.amount / denom) * 100}%` }}
          title={`${l.label}: ${money(l.amount)}`}
        />
      ))}
    </div>
  )
}

function CostChart({ input, result }: { input: Inputs; result: Result }) {
  const trip = Math.max(0, input.miles)
  const maxMiles = Math.max(
    2400,
    Math.ceil((trip * 2.1) / 100) * 100,
    result.breakEvenMiles ? Math.ceil((result.breakEvenMiles * 1.3) / 100) * 100 : 0,
  )
  const series = useMemo(
    () => sampleSeries(input, maxMiles, 56),
    [input, maxMiles],
  )
  const w = 640
  const h = 268
  const pad = { l: 52, r: 12, t: 18, b: 36 }
  const iw = w - pad.l - pad.r
  const ih = h - pad.t - pad.b
  const yMax = Math.max(
    1,
    ...series.map((s) => Math.max(s.own, s.rental)),
    ownCostAtMiles(input, trip).total,
    rentalCostAtMiles(input, trip).total,
  ) * 1.08

  const x = (m: number) => pad.l + (m / maxMiles) * iw
  const y = (v: number) => pad.t + ih - (v / yMax) * ih
  const toPts = (key: 'own' | 'rental') =>
    series.map((s) => `${x(s.miles).toFixed(1)},${y(s[key]).toFixed(1)}`).join(' ')

  const ticks = 4
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => (yMax * i) / ticks)
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((p) => p * maxMiles)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Trip cost versus miles">
      {yTicks.map((v) => (
        <g key={v}>
          <line
            x1={pad.l}
            x2={w - pad.r}
            y1={y(v)}
            y2={y(v)}
            stroke="rgba(255,255,255,0.06)"
          />
          <text
            x={pad.l - 8}
            y={y(v) + 3}
            textAnchor="end"
            className="fill-slate-500"
            fontSize="10"
          >
            {moneyWhole(v)}
          </text>
        </g>
      ))}
      {xTicks.map((m) => (
        <text
          key={m}
          x={x(m)}
          y={h - 10}
          textAnchor="middle"
          className="fill-slate-500"
          fontSize="10"
        >
          {Math.round(m).toLocaleString()} mi
        </text>
      ))}
      <polyline fill="none" stroke="#38bdf8" strokeWidth="2.2" points={toPts('own')} />
      <polyline fill="none" stroke="#fbbf24" strokeWidth="2.2" points={toPts('rental')} />
      {trip > 0 && trip <= maxMiles ? (
        <>
          <line
            x1={x(trip)}
            x2={x(trip)}
            y1={pad.t}
            y2={pad.t + ih}
            stroke="rgba(226,232,240,0.35)"
            strokeDasharray="4 4"
          />
          <circle cx={x(trip)} cy={y(result.own.total)} r="4" fill="#38bdf8" />
          <circle cx={x(trip)} cy={y(result.rental.total)} r="4" fill="#fbbf24" />
        </>
      ) : null}
      {result.breakEvenMiles != null &&
      result.breakEvenMiles > 0 &&
      result.breakEvenMiles <= maxMiles ? (
        <>
          <line
            x1={x(result.breakEvenMiles)}
            x2={x(result.breakEvenMiles)}
            y1={pad.t}
            y2={pad.t + ih}
            stroke="rgba(52,211,153,0.45)"
            strokeDasharray="2 3"
          />
          <text
            x={x(result.breakEvenMiles) + 6}
            y={pad.t + 12}
            className="fill-emerald-300"
            fontSize="10"
          >
            Break-even {result.breakEvenMiles.toLocaleString()} mi
          </text>
        </>
      ) : null}
    </svg>
  )
}

function SideCard({
  title,
  tone,
  total,
  cpm,
  lines,
  children,
}: {
  title: string
  tone: 'own' | 'rent'
  total: number
  cpm: number
  lines: Line[]
  children: ReactNode
}) {
  const ring = tone === 'own' ? 'ring-sky-400/25' : 'ring-amber-400/25'
  const label = tone === 'own' ? 'text-sky-300' : 'text-amber-300'
  return (
    <section className={`rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 ring-1 ${ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${label}`}>{title}</p>
          <p className="font-display mt-1 text-3xl font-semibold tabular-nums text-white">
            {centsLabel(cpm)}
            <span className="ml-1 text-base font-medium text-slate-400">/mi</span>
          </p>
        </div>
        <p className="text-right">
          <span className="block text-[11px] uppercase tracking-wider text-slate-500">Trip total</span>
          <span className="font-display text-xl font-semibold tabular-nums text-slate-100">
            {money(total)}
          </span>
        </p>
      </div>
      <div className="mt-3">
        <StackBar lines={lines} total={total} tone={tone} />
        <ul className="mt-3 space-y-1.5 text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 text-slate-300">
              <span className="truncate">{l.label}</span>
              <span className="font-mono tabular-nums text-slate-200">{money(l.amount)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 space-y-3 border-t border-white/10 pt-4">{children}</div>
    </section>
  )
}

export default function App() {
  const [input, setInput] = useState<Inputs>(loadInputs)
  const [ownPreset, setOwnPreset] = useState<string>('c-suv')
  const [rentPreset, setRentPreset] = useState<string>('compact')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(input))
  }, [input])

  const set = <K extends keyof Inputs>(key: K, value: Inputs[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }))
  }

  const result = useMemo(() => compare(input), [input])
  const itemized = input.ownMethod === 'itemized'
  const derivedDepCents = depreciationCentsFromValue(
    input.vehicleValue,
    input.remainingMiles,
  )
  const allInDepCents = effectiveDepreciationCents(input)

  const mileMarks = [500, 1000, 1500, 2000, 3000]
  const table = mileMarks.map((m) => ({
    miles: m,
    own: ownCostAtMiles(input, m),
    rental: rentalCostAtMiles(input, m),
  }))

  const noMiles = !(input.miles > 0)

  function sliceTitle(winner: Winner, savings: number): string {
    if (noMiles) return 'Enter trip miles'
    if (winner === 'tie') return 'A wash'
    if (winner === 'own') return `Drive — save ${money(savings)}`
    return `Rent — save ${money(savings)}`
  }

  const synthesis = noMiles
    ? 'Enter your round-trip miles to compare driving with renting.'
    : result.disagree
    ? input.ownMethod === 'irs-full'
      ? 'Cash at the pump says drive. The IRS full rate says rent — that rate includes insurance and other costs you pay either way.'
      : 'If you only count cash at the pump, drive. If extra miles on the odometer matter, rent.'
    : result.cash.winner === 'own' && result.allIn.winner === 'own'
      ? 'Drive your car. Cash and all-in both say so.'
      : result.cash.winner === 'rental' && result.allIn.winner === 'rental'
        ? `Rent. Cash and all-in both say so, and you spare ${Math.round(input.miles).toLocaleString()} miles.`
        : result.breakEvenNote

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-400">
            Long-trip calculator
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Drive your car, or rent?
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            The fair test is <strong className="text-slate-200">cost per mile</strong>. Extra miles
            on your car cost fuel, wear, and resale. A rental costs a daily rate that gets cheaper
            per mile the farther you go — plus its own fuel.
          </p>
        </div>
        <a
          href="/projects"
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
        >
          ← Projects
        </a>
      </header>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/25 p-4 sm:col-span-2">
          <div className="grid grid-cols-2 gap-3">
            <NumField
              label="Trip miles"
              value={input.miles}
              onChange={(n) => set('miles', n)}
              suffix="mi"
              step={50}
              hint="Round trip, including side drives."
            />
            <NumField
              label="Trip length"
              value={input.days}
              onChange={(n) => set('days', Math.max(1, Math.round(n)))}
              suffix="days"
              step={1}
              hint="Calendar days the rental is out."
            />
            <NumField
              label="Fuel price"
              value={input.gasPrice}
              onChange={(n) => set('gasPrice', n)}
              suffix="$/gal"
              step={0.05}
              hint="Same road price for both cars."
            />
            <NumField
              label="Electricity"
              value={input.electricityPrice}
              onChange={(n) => set('electricityPrice', n)}
              suffix="$/kWh"
              step={0.01}
              hint="Home or public charging, whichever you’ll use."
            />
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Your-car method
          </p>
          <div className="mt-2">
            <Pills<OwnMethod>
              value={input.ownMethod}
              onChange={(v) => set('ownMethod', v)}
              options={[
                { id: 'itemized', label: 'Itemized' },
                { id: 'irs-full', label: 'IRS 76¢' },
                { id: 'irs-variable', label: 'IRS 23.5¢' },
              ]}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {input.ownMethod === 'itemized' &&
              'Fuel + wear + optional mileage depreciation. Leaves out insurance and the car payment — you pay those either way.'}
            {input.ownMethod === 'irs-full' &&
              `Full IRS business rate, ${(IRS_FULL_H2_2026 * 100).toFixed(0)}¢/mi (H2 2026). Includes ownership costs you pay even if the car stays home — a high ceiling, not the trip decision.`}
            {input.ownMethod === 'irs-variable' &&
              `IRS medical/moving rate, ${(IRS_VARIABLE_H2_2026 * 100).toFixed(1)}¢/mi. Fuel and maintenance only — no depreciation. A floor.`}
          </p>
        </div>
      </div>

      <div
        className={`mb-6 rounded-2xl border px-4 py-4 sm:px-6 ${
          result.disagree
            ? 'border-white/20 bg-white/5'
            : result.allIn.winner === 'rental'
              ? 'border-amber-400/30 bg-amber-400/10'
              : result.allIn.winner === 'own'
                ? 'border-sky-400/30 bg-sky-400/10'
                : 'border-white/10 bg-white/5'
        }`}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
          Two verdicts
        </p>
        <p className="font-display mt-1 text-2xl font-semibold text-white sm:text-3xl">
          {result.disagree
            ? `Cash says ${result.cash.winner === 'own' ? 'drive' : 'rent'}. Counting resale, ${result.allIn.winner === 'own' ? 'drive' : 'rent'}.`
            : sliceTitle(result.allIn.winner, result.allIn.savings)}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cash this trip
            </p>
            <p className="font-display mt-1 text-xl font-semibold text-white">
              {sliceTitle(result.cash.winner, result.cash.savings)}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Fuel {money(result.cash.own)} vs rental {money(result.cash.rental)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Pump and the rental counter only. No wear, no resale.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              All-in ¢/mi
            </p>
            <p className="font-display mt-1 text-xl font-semibold text-white">
              {sliceTitle(result.allIn.winner, result.allIn.savings)}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {noMiles
                ? '— vs —'
                : `${centsLabel(result.own.centsPerMile)} vs ${centsLabel(result.rental.centsPerMile)}`}
              {!noMiles && result.allIn.winner === 'rental'
                ? ` · spare ${Math.round(input.miles).toLocaleString()} mi`
                : ''}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {input.ownMethod === 'irs-full'
                ? 'IRS 76¢ business rate vs the full rental bill.'
                : input.ownMethod === 'irs-variable'
                  ? 'IRS 23.5¢ variable rate vs the full rental bill.'
                  : 'Fuel, maintenance, and lost resale vs the full rental bill.'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-400">{synthesis}</p>
        {!noMiles && synthesis !== result.breakEvenNote && (
          <p className="mt-1 text-[11px] text-slate-500">{result.breakEvenNote}</p>
        )}
      </div>

      <div className="mb-6 rounded-2xl border border-white/10 bg-black/25 p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-slate-200">Total trip cost vs distance</p>
          <div className="flex gap-4 text-[11px] uppercase tracking-wider">
            <span className="text-sky-300">● Your car</span>
            <span className="text-amber-300">● Rental</span>
          </div>
        </div>
        <CostChart input={input} result={result} />
        <p className="mt-1 text-[11px] text-slate-500">
          Days held constant. Your car is a straight line through the origin. The rental starts
          with a daily-rate floor, then climbs with fuel
          {input.rentalUnlimited ? '.' : ' and any mileage overage.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SideCard
          title="Your car"
          tone="own"
          total={result.own.total}
          cpm={result.own.centsPerMile}
          lines={result.own.lines}
        >
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Vehicle class
          </p>
          <div className="flex flex-wrap gap-1.5">
            {OWN_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setOwnPreset(p.id)
                  setInput((prev) => applyOwnPreset(prev, p))
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  ownPreset === p.id
                    ? 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-400/40'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            {OWN_PRESETS.find((p) => p.id === ownPreset)?.blurb} · starting points, not your VIN.
          </p>

          {itemized ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block col-span-2 sm:col-span-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Powertrain
                  </span>
                  <div className="mt-1">
                    <Pills
                      value={input.ownPowertrain}
                      onChange={(v) => set('ownPowertrain', v)}
                      options={[
                        { id: 'gas', label: 'Gas' },
                        { id: 'hybrid', label: 'Hybrid' },
                        { id: 'ev', label: 'EV' },
                      ]}
                    />
                  </div>
                </label>
                {input.ownPowertrain === 'ev' ? (
                  <NumField
                    label="Efficiency"
                    value={input.ownKwhPer100}
                    onChange={(n) => set('ownKwhPer100', n)}
                    suffix="kWh/100 mi"
                    step={1}
                  />
                ) : (
                  <NumField
                    label="Fuel economy"
                    value={input.ownMpg}
                    onChange={(n) => set('ownMpg', n)}
                    suffix="mpg"
                    step={1}
                  />
                )}
                <NumField
                  label="Maintenance & tires"
                  value={input.maintenanceCents}
                  onChange={(n) => set('maintenanceCents', n)}
                  suffix="¢/mi"
                  step={1}
                  hint="AAA 2025 average is about 11¢."
                />
                <NumField
                  label="Other"
                  value={input.otherCents}
                  onChange={(n) => set('otherCents', n)}
                  suffix="¢/mi"
                  step={1}
                />
                <NumField
                  label="What it's worth now"
                  value={input.vehicleValue}
                  onChange={(n) => {
                    setInput((prev) => ({
                      ...prev,
                      vehicleValue: n,
                      depreciationOverride: false,
                    }))
                  }}
                  suffix="$"
                  step={500}
                  hint="Private-party value today, not what you paid."
                />
                <NumField
                  label="Miles left before you'd sell"
                  value={input.remainingMiles}
                  onChange={(n) => {
                    setInput((prev) => ({
                      ...prev,
                      remainingMiles: n,
                      depreciationOverride: false,
                    }))
                  }}
                  suffix="mi"
                  step={5000}
                  hint="How many miles you still expect to put on it."
                />
              </div>
              <p className="text-sm text-slate-300">
                Resale lost:{' '}
                <span className="font-mono tabular-nums text-sky-200">
                  {centsLabel(input.depreciationOverride ? input.depreciationCents : derivedDepCents)}
                </span>
                <span className="text-slate-500">
                  {input.depreciationOverride
                    ? ' / mi (manual)'
                    : ` / mi = ${money(input.vehicleValue)} ÷ ${Math.max(0, input.remainingMiles).toLocaleString()} mi`}
                </span>
              </p>
              {input.depreciationOverride ? (
                <div className="grid grid-cols-2 gap-3">
                  <NumField
                    label="Mileage depreciation"
                    value={input.depreciationCents}
                    onChange={(n) => set('depreciationCents', n)}
                    suffix="¢/mi"
                    step={1}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setInput((prev) => ({ ...prev, depreciationOverride: false }))
                    }
                    className="self-end rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
                  >
                    Use value ÷ miles
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setInput((prev) => ({
                      ...prev,
                      depreciationOverride: true,
                      depreciationCents: derivedDepCents,
                    }))
                  }
                  className="text-xs text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
                >
                  Enter ¢/mi instead
                </button>
              )}
              <label className="flex items-start gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={input.countDepreciation}
                  onChange={(e) => set('countDepreciation', e.target.checked)}
                  className="mt-1"
                />
                <span>
                  Include resale in the all-in verdict
                  {input.countDepreciation ? ` (${centsLabel(allInDepCents)} / mi)` : ''}.
                  <span className="block text-[11px] text-slate-500">
                    Cash this trip never includes it. Insurance and the car payment stay out
                    either way.
                  </span>
                </span>
              </label>
            </>
          ) : (
            <p className="text-sm text-slate-400">
              Itemized fuel and wear are ignored while an IRS rate is selected. Switch back to
              Itemized to edit MPG, maintenance, and depreciation.
            </p>
          )}
        </SideCard>

        <SideCard
          title="Rental"
          tone="rent"
          total={result.rental.total}
          cpm={result.rental.centsPerMile}
          lines={result.rental.lines}
        >
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Class
          </p>
          <div className="flex flex-wrap gap-1.5">
            {RENTAL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setRentPreset(p.id)
                  setInput((prev) => applyRentalPreset(prev, p))
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  rentPreset === p.id
                    ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/40'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            {RENTAL_PRESETS.find((p) => p.id === rentPreset)?.blurb} · replace with your quote.
          </p>

          <label className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-3 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={input.typicalAddons}
              onChange={(e) => set('typicalAddons', e.target.checked)}
              className="mt-1"
            />
            <span>
              Add typical airport CDW + fees
              <span className="mt-0.5 block text-[11px] font-normal text-slate-400">
                Fills empty quote fields with ${TYPICAL_CDW_PER_DAY}/day CDW,{' '}
                {money(TYPICAL_AIRPORT_FEE)} airport fee, and {TYPICAL_AIRPORT_TAX_PCT}% tax.
                Amounts you already typed are left alone.
              </span>
            </span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <NumField
              label="Daily rate"
              value={input.rentalDaily}
              onChange={(n) => set('rentalDaily', n)}
              suffix="$/day"
              step={1}
            />
            <NumField
              label="Weekly rate"
              value={input.rentalWeekly}
              onChange={(n) => set('rentalWeekly', n)}
              suffix="$/wk"
              step={1}
              hint="Used when a week (or extra bundled week) is cheaper than daily."
            />
            <NumField
              label="Taxes & concession"
              value={input.rentalTaxPct}
              onChange={(n) => set('rentalTaxPct', n)}
              suffix="%"
              step={1}
              hint="Airport counters often land 12–25% on the time charge."
            />
            <NumField
              label="CDW / insurance"
              value={input.rentalInsurancePerDay}
              onChange={(n) => set('rentalInsurancePerDay', n)}
              suffix="$/day"
              step={1}
              hint="Leave 0 if a card or policy covers collision."
            />
            <NumField
              label="Airport / location"
              value={input.rentalAirportFee}
              onChange={(n) => set('rentalAirportFee', n)}
              suffix="$"
              step={1}
            />
            <NumField
              label="One-way drop"
              value={input.rentalOneWayFee}
              onChange={(n) => set('rentalOneWayFee', n)}
              suffix="$"
              step={1}
            />
            <NumField
              label="Other fees"
              value={input.rentalOtherFees}
              onChange={(n) => set('rentalOtherFees', n)}
              suffix="$"
              step={1}
            />
            {input.rentalPowertrain === 'ev' ? (
              <NumField
                label="Rental efficiency"
                value={input.rentalKwhPer100}
                onChange={(n) => set('rentalKwhPer100', n)}
                suffix="kWh/100 mi"
                step={1}
              />
            ) : (
              <NumField
                label="Rental fuel economy"
                value={input.rentalMpg}
                onChange={(n) => set('rentalMpg', n)}
                suffix="mpg"
                step={1}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Pills
              value={input.rentalPowertrain}
              onChange={(v) => set('rentalPowertrain', v)}
              options={[
                { id: 'gas', label: 'Gas rental' },
                { id: 'hybrid', label: 'Hybrid rental' },
                { id: 'ev', label: 'EV rental' },
              ]}
            />
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={input.rentalUnlimited}
              onChange={(e) => set('rentalUnlimited', e.target.checked)}
              className="mt-1"
            />
            <span>Unlimited miles</span>
          </label>
          {!input.rentalUnlimited ? (
            <div className="grid grid-cols-2 gap-3">
              <NumField
                label="Miles included"
                value={input.rentalIncludedMiles}
                onChange={(n) => set('rentalIncludedMiles', n)}
                suffix="mi"
                step={50}
              />
              <NumField
                label="Overage"
                value={input.rentalOveragePerMile}
                onChange={(n) => set('rentalOveragePerMile', n)}
                suffix="$/mi"
                step={0.05}
              />
            </div>
          ) : null}
        </SideCard>
      </div>

      <section className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-black/25">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="sr-only">Cost at other distances, same number of days</caption>
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Same days, other distances</th>
              <th className="px-4 py-3 font-medium text-sky-300">Your car</th>
              <th className="px-4 py-3 font-medium text-amber-300">Rental</th>
              <th className="px-4 py-3 font-medium">Cheaper</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => {
              const gap = row.own.total - row.rental.total
              const who = Math.abs(gap) < 0.5 ? 'Tie' : gap > 0 ? 'Rent' : 'Your car'
              const highlight = row.miles === 1000 || row.miles === 2000
              return (
                <tr
                  key={row.miles}
                  className={`border-b border-white/5 ${highlight ? 'bg-white/[0.03]' : ''}`}
                >
                  <td className="px-4 py-2.5 tabular-nums text-slate-200">
                    {row.miles.toLocaleString()} mi
                    <span className="ml-2 text-slate-500">
                      {centsLabel(row.own.centsPerMile)} vs {centsLabel(row.rental.centsPerMile)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-200">
                    {money(row.own.total)}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-slate-200">
                    {money(row.rental.total)}
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">
                    {who}
                    {Math.abs(gap) >= 0.5 ? (
                      <span className="ml-1 text-slate-500">by {money(Math.abs(gap))}</span>
                    ) : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <footer className="mt-8 space-y-2 text-[11px] leading-relaxed text-slate-500">
        <p>
          Estimates only. IRS figures are the H2 2026 standard mileage rates (business 76.0¢,
          medical/moving 23.5¢). Maintenance defaults follow AAA Your Driving Costs 2025. Fuel
          and electricity prices are yours to set. Mileage depreciation is value now ÷ miles
          left — resale from extra odometer, not the car getting older while it sits. Typical
          airport add-ons are a $25/day CDW, $35 location fee, and 22% tax.
        </p>
        <p>
          Not counted: your time, hotel vs flying, child seats, cargo, breakdown risk away from
          home, or warranty miles remaining. Those can outweigh a $40 gap.
        </p>
        <button
          type="button"
          onClick={() => {
            setOwnPreset('c-suv')
            setRentPreset('compact')
            setInput({ ...DEFAULT_INPUTS })
          }}
          className="text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
        >
          Reset to defaults
        </button>
      </footer>
    </div>
  )
}
