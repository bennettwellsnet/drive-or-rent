/** IRS standard mileage rates for 2026 (H2, in force as of Aug 2026). */
export const IRS_FULL_H2_2026 = 0.76
export const IRS_VARIABLE_H2_2026 = 0.235
export const IRS_FULL_H1_2026 = 0.725

export type Powertrain = 'gas' | 'hybrid' | 'ev'
export type OwnMethod = 'itemized' | 'irs-full' | 'irs-variable'

export interface Inputs {
  miles: number
  days: number

  ownMethod: OwnMethod
  ownPowertrain: Powertrain
  ownMpg: number
  ownKwhPer100: number
  gasPrice: number
  electricityPrice: number
  maintenanceCents: number
  depreciationCents: number
  otherCents: number
  countDepreciation: boolean

  rentalDaily: number
  rentalWeekly: number
  rentalTaxPct: number
  rentalInsurancePerDay: number
  rentalAirportFee: number
  rentalOneWayFee: number
  rentalOtherFees: number
  rentalUnlimited: boolean
  rentalIncludedMiles: number
  rentalOveragePerMile: number
  rentalPowertrain: Powertrain
  rentalMpg: number
  rentalKwhPer100: number
}

export interface Line {
  id: string
  label: string
  amount: number
}

export interface SideResult {
  lines: Line[]
  total: number
  centsPerMile: number
  fuelCentsPerMile: number
  operatingCentsPerMile: number
}

export interface Result {
  own: SideResult
  rental: SideResult
  winner: 'own' | 'rental' | 'tie'
  savings: number
  breakEvenMiles: number | null
  breakEvenNote: string
}

export const DEFAULT_INPUTS: Inputs = {
  miles: 1200,
  days: 8,

  ownMethod: 'itemized',
  ownPowertrain: 'gas',
  ownMpg: 28,
  ownKwhPer100: 28,
  gasPrice: 3.55,
  electricityPrice: 0.17,
  maintenanceCents: 11,
  depreciationCents: 15,
  otherCents: 0,
  countDepreciation: true,

  rentalDaily: 48,
  rentalWeekly: 239,
  rentalTaxPct: 15,
  rentalInsurancePerDay: 0,
  rentalAirportFee: 0,
  rentalOneWayFee: 0,
  rentalOtherFees: 0,
  rentalUnlimited: true,
  rentalIncludedMiles: 800,
  rentalOveragePerMile: 0.30,
  rentalPowertrain: 'gas',
  rentalMpg: 32,
  rentalKwhPer100: 30,
}

export const STORAGE_KEY = 'drive-or-rent-v1'

export function clampNonNeg(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0
  return n
}

export function roundCents(n: number): number {
  return Math.round(n * 100) / 100
}

export function money(n: number): string {
  const abs = Math.abs(n)
  const formatted = abs.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return n < 0 ? `−${formatted}` : formatted
}

export function moneyWhole(n: number): string {
  const abs = Math.abs(Math.round(n))
  const formatted = abs.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
  return n < 0 ? `−${formatted}` : formatted
}

export function centsLabel(cents: number): string {
  if (!Number.isFinite(cents)) return '—'
  return `${cents.toFixed(1)}¢`
}

export function fuelDollarsPerMile(
  powertrain: Powertrain,
  mpg: number,
  kwhPer100: number,
  gasPrice: number,
  electricityPrice: number,
): number {
  if (powertrain === 'ev') {
    const kwh = clampNonNeg(kwhPer100)
    if (kwh <= 0) return 0
    return (kwh / 100) * clampNonNeg(electricityPrice)
  }
  const m = clampNonNeg(mpg)
  if (m <= 0) return 0
  return clampNonNeg(gasPrice) / m
}

export function rentalTimeCharge(
  daily: number,
  weekly: number,
  days: number,
): { amount: number; label: string } {
  const d = Math.max(0, Math.round(clampNonNeg(days)))
  const dayRate = clampNonNeg(daily)
  const weekRate = clampNonNeg(weekly)
  const dailyTotal = dayRate * d

  if (d === 0) return { amount: 0, label: 'No rental days' }
  if (weekRate <= 0) {
    return {
      amount: roundCents(dailyTotal),
      label: `${d} day${d === 1 ? '' : 's'} × ${money(dayRate)}`,
    }
  }

  const weeks = Math.floor(d / 7)
  const extra = d % 7
  const mixed = weeks * weekRate + extra * dayRate
  const ceilWeeks = Math.ceil(d / 7) * weekRate

  const options = [
    { amount: dailyTotal, label: `${d} day${d === 1 ? '' : 's'} × ${money(dayRate)}` },
    {
      amount: mixed,
      label:
        extra === 0
          ? `${weeks} week${weeks === 1 ? '' : 's'} × ${money(weekRate)}`
          : `${weeks} wk × ${money(weekRate)} + ${extra} day${extra === 1 ? '' : 's'} × ${money(dayRate)}`,
    },
    {
      amount: ceilWeeks,
      label: `${Math.ceil(d / 7)} week${Math.ceil(d / 7) === 1 ? '' : 's'} × ${money(weekRate)}`,
    },
  ]

  options.sort((a, b) => a.amount - b.amount)
  const best = options[0]
  return { amount: roundCents(best.amount), label: best.label }
}

function ownVariablePerMile(input: Inputs): {
  dollars: number
  fuel: number
  operating: number
} {
  const fuel = fuelDollarsPerMile(
    input.ownPowertrain,
    input.ownMpg,
    input.ownKwhPer100,
    input.gasPrice,
    input.electricityPrice,
  )
  const maint = clampNonNeg(input.maintenanceCents) / 100
  const other = clampNonNeg(input.otherCents) / 100
  const dep =
    input.countDepreciation ? clampNonNeg(input.depreciationCents) / 100 : 0
  const operating = fuel + maint
  return { dollars: fuel + maint + other + dep, fuel, operating }
}

export function ownCostAtMiles(input: Inputs, miles: number): SideResult {
  const m = clampNonNeg(miles)
  const fuelCpm = fuelDollarsPerMile(
    input.ownPowertrain,
    input.ownMpg,
    input.ownKwhPer100,
    input.gasPrice,
    input.electricityPrice,
  )
  const maint = clampNonNeg(input.maintenanceCents) / 100
  const other = clampNonNeg(input.otherCents) / 100
  const dep =
    input.countDepreciation ? clampNonNeg(input.depreciationCents) / 100 : 0

  if (input.ownMethod === 'irs-full') {
    const total = roundCents(m * IRS_FULL_H2_2026)
    return {
      lines: [
        {
          id: 'irs-full',
          label: 'IRS business rate (76.0¢ / mi, H2 2026)',
          amount: total,
        },
      ],
      total,
      centsPerMile: m > 0 ? (total / m) * 100 : IRS_FULL_H2_2026 * 100,
      fuelCentsPerMile: fuelCpm * 100,
      operatingCentsPerMile: IRS_VARIABLE_H2_2026 * 100,
    }
  }

  if (input.ownMethod === 'irs-variable') {
    const total = roundCents(m * IRS_VARIABLE_H2_2026)
    return {
      lines: [
        {
          id: 'irs-var',
          label: 'IRS variable rate (23.5¢ / mi, fuel + maintenance)',
          amount: total,
        },
      ],
      total,
      centsPerMile: m > 0 ? (total / m) * 100 : IRS_VARIABLE_H2_2026 * 100,
      fuelCentsPerMile: fuelCpm * 100,
      operatingCentsPerMile: IRS_VARIABLE_H2_2026 * 100,
    }
  }

  const fuelAmt = roundCents(m * fuelCpm)
  const maintAmt = roundCents(m * maint)
  const depAmt = roundCents(m * dep)
  const otherAmt = roundCents(m * other)
  const lines: Line[] = [
    {
      id: 'fuel',
      label:
        input.ownPowertrain === 'ev'
          ? `Electricity (${input.ownKwhPer100} kWh/100 mi)`
          : `Fuel (${input.ownMpg} mpg)`,
      amount: fuelAmt,
    },
    { id: 'maint', label: 'Maintenance, repairs & tires', amount: maintAmt },
  ]
  if (input.countDepreciation) {
    lines.push({
      id: 'dep',
      label: 'Mileage depreciation (resale lost)',
      amount: depAmt,
    })
  }
  if (otherAmt > 0) {
    lines.push({ id: 'other', label: 'Other per-mile costs', amount: otherAmt })
  }

  const total = roundCents(fuelAmt + maintAmt + depAmt + otherAmt)
  return {
    lines,
    total,
    centsPerMile: m > 0 ? (total / m) * 100 : (fuelCpm + maint + dep + other) * 100,
    fuelCentsPerMile: fuelCpm * 100,
    operatingCentsPerMile: (fuelCpm + maint) * 100,
  }
}

export function rentalCostAtMiles(input: Inputs, miles: number): SideResult {
  const m = clampNonNeg(miles)
  const days = Math.max(0, Math.round(clampNonNeg(input.days)))
  const time = rentalTimeCharge(input.rentalDaily, input.rentalWeekly, days)
  const tax = roundCents(time.amount * (clampNonNeg(input.rentalTaxPct) / 100))
  const insurance = roundCents(clampNonNeg(input.rentalInsurancePerDay) * days)
  const airport = roundCents(clampNonNeg(input.rentalAirportFee))
  const oneWay = roundCents(clampNonNeg(input.rentalOneWayFee))
  const other = roundCents(clampNonNeg(input.rentalOtherFees))

  let overage = 0
  let overageMiles = 0
  if (!input.rentalUnlimited) {
    const included = clampNonNeg(input.rentalIncludedMiles)
    overageMiles = Math.max(0, m - included)
    overage = roundCents(overageMiles * clampNonNeg(input.rentalOveragePerMile))
  }

  const fuelCpm = fuelDollarsPerMile(
    input.rentalPowertrain,
    input.rentalMpg,
    input.rentalKwhPer100,
    input.gasPrice,
    input.electricityPrice,
  )
  const fuelAmt = roundCents(m * fuelCpm)

  const lines: Line[] = [
    { id: 'time', label: time.label, amount: time.amount },
  ]
  if (tax > 0) {
    lines.push({
      id: 'tax',
      label: `Taxes & fees (${input.rentalTaxPct}%)`,
      amount: tax,
    })
  }
  if (insurance > 0) {
    lines.push({
      id: 'cdw',
      label: `Rental insurance / CDW (${days} days)`,
      amount: insurance,
    })
  }
  if (airport > 0) lines.push({ id: 'airport', label: 'Airport / location fee', amount: airport })
  if (oneWay > 0) lines.push({ id: 'oneway', label: 'One-way drop fee', amount: oneWay })
  if (other > 0) lines.push({ id: 'other', label: 'Other rental fees', amount: other })
  if (overage > 0) {
    lines.push({
      id: 'overage',
      label: `Mileage overage (${overageMiles.toLocaleString()} mi)`,
      amount: overage,
    })
  }
  lines.push({
    id: 'fuel',
    label:
      input.rentalPowertrain === 'ev'
        ? `Rental electricity (${input.rentalKwhPer100} kWh/100 mi)`
        : `Rental fuel (${input.rentalMpg} mpg)`,
    amount: fuelAmt,
  })

  const total = roundCents(
    time.amount + tax + insurance + airport + oneWay + other + overage + fuelAmt,
  )
  const variable = fuelCpm + (!input.rentalUnlimited ? clampNonNeg(input.rentalOveragePerMile) : 0)

  return {
    lines,
    total,
    centsPerMile: m > 0 ? (total / m) * 100 : 0,
    fuelCentsPerMile: fuelCpm * 100,
    operatingCentsPerMile: variable * 100,
  }
}

function rentalFixedDollars(input: Inputs): number {
  const days = Math.max(0, Math.round(clampNonNeg(input.days)))
  const time = rentalTimeCharge(input.rentalDaily, input.rentalWeekly, days)
  const tax = time.amount * (clampNonNeg(input.rentalTaxPct) / 100)
  const insurance = clampNonNeg(input.rentalInsurancePerDay) * days
  return (
    time.amount +
    tax +
    insurance +
    clampNonNeg(input.rentalAirportFee) +
    clampNonNeg(input.rentalOneWayFee) +
    clampNonNeg(input.rentalOtherFees)
  )
}

/**
 * Miles at which rental total drops below own-car total, holding days fixed.
 * Own-car cost starts at $0; rental has a daily-rate floor — so a short trip
 * almost always favors driving your car. A long trip can flip if your ¢/mi
 * (especially depreciation) is higher than the rental's fuel/overage.
 */
export function breakEvenMiles(input: Inputs): {
  miles: number | null
  note: string
} {
  const own = ownVariablePerMile(input)
  const ownSlope =
    input.ownMethod === 'irs-full'
      ? IRS_FULL_H2_2026
      : input.ownMethod === 'irs-variable'
        ? IRS_VARIABLE_H2_2026
        : own.dollars

  const fixed = rentalFixedDollars(input)
  const fuel = fuelDollarsPerMile(
    input.rentalPowertrain,
    input.rentalMpg,
    input.rentalKwhPer100,
    input.gasPrice,
    input.electricityPrice,
  )
  const overage = input.rentalUnlimited ? 0 : clampNonNeg(input.rentalOveragePerMile)
  const included = input.rentalUnlimited
    ? Number.POSITIVE_INFINITY
    : clampNonNeg(input.rentalIncludedMiles)

  const solve = (slopeRental: number, intercept: number): number | null => {
    const diff = ownSlope - slopeRental
    if (diff <= 1e-9) return null
    return intercept / diff
  }

  // Segment A: miles ≤ included (no overage)
  const a = solve(fuel, fixed)
  if (a != null && a > 0 && a <= included + 1e-6) {
    return {
      miles: Math.round(a),
      note: `Beyond about ${Math.round(a).toLocaleString()} miles, the rental's daily rate is spread thin enough to beat your per-mile cost.`,
    }
  }

  // Segment B: miles > included (overage kicks in)
  if (Number.isFinite(included) && overage > 0) {
    // rental(m) = fixed + overage*(m - included) + fuel*m
    //           = (fixed - overage*included) + (fuel+overage)*m
    const intercept = fixed - overage * included
    const b = solve(fuel + overage, intercept)
    if (b != null && b > included) {
      return {
        miles: Math.round(b),
        note: `Beyond about ${Math.round(b).toLocaleString()} miles (after the included-mile cap), renting is cheaper.`,
      }
    }
  }

  if (ownSlope <= fuel + (Number.isFinite(included) ? 0 : 0)) {
    if (ownSlope <= fuel + overage + 1e-9) {
      return {
        miles: null,
        note: 'Your car stays cheaper at any distance — its cost per mile is at or below the rental\'s fuel (and overage).',
      }
    }
  }

  if (ownSlope <= fuel + 1e-9 && (input.rentalUnlimited || ownSlope <= fuel + overage + 1e-9)) {
    return {
      miles: null,
      note: 'Your car stays cheaper at any distance — its cost per mile is at or below the rental\'s running cost.',
    }
  }

  return {
    miles: null,
    note: 'No crossover in a realistic range. Compare the totals for this trip instead.',
  }
}

export function compare(input: Inputs): Result {
  const miles = clampNonNeg(input.miles)
  const own = ownCostAtMiles(input, miles)
  const rental = rentalCostAtMiles(input, miles)
  const delta = roundCents(own.total - rental.total)
  let winner: Result['winner'] = 'tie'
  if (delta > 0.5) winner = 'rental'
  else if (delta < -0.5) winner = 'own'

  const be = breakEvenMiles(input)

  return {
    own,
    rental,
    winner,
    savings: Math.abs(delta),
    breakEvenMiles: be.miles,
    breakEvenNote: be.note,
  }
}

export function sampleSeries(
  input: Inputs,
  maxMiles: number,
  steps = 48,
): { miles: number; own: number; rental: number }[] {
  const cap = Math.max(100, maxMiles)
  const out: { miles: number; own: number; rental: number }[] = []
  for (let i = 0; i <= steps; i++) {
    const miles = (cap * i) / steps
    out.push({
      miles,
      own: ownCostAtMiles(input, miles).total,
      rental: rentalCostAtMiles(input, miles).total,
    })
  }
  return out
}


