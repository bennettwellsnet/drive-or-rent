import type { Inputs, Powertrain } from './calc'

export interface OwnPreset {
  id: string
  label: string
  blurb: string
  powertrain: Powertrain
  mpg: number
  kwhPer100: number
  maintenanceCents: number
  vehicleValue: number
  remainingMiles: number
}

export interface RentalPreset {
  id: string
  label: string
  blurb: string
  daily: number
  weekly: number
  powertrain: Powertrain
  mpg: number
  kwhPer100: number
}

/**
 * Starting points from AAA Your Driving Costs 2025 operating figures
 * (fuel ¢/mi implied by typical economy; maintenance is AAA's
 * "maintenance, repair & tires"). Depreciation is a mileage-only
 * slice — not AAA's full annual depreciation, which also includes aging.
 */
export const OWN_PRESETS: OwnPreset[] = [
  {
    id: 'sedan',
    label: 'Small sedan',
    blurb: 'Civic / Corolla class · 33 mpg',
    powertrain: 'gas',
    mpg: 33,
    kwhPer100: 28,
    maintenanceCents: 10,
    vehicleValue: 12000,
    remainingMiles: 120000,
  },
  {
    id: 'c-suv',
    label: 'Compact SUV',
    blurb: 'Rogue / Escape class · 28 mpg',
    powertrain: 'gas',
    mpg: 28,
    kwhPer100: 28,
    maintenanceCents: 12,
    vehicleValue: 18200,
    remainingMiles: 130000,
  },
  {
    id: 'm-suv',
    label: 'Medium SUV',
    blurb: 'Pilot / Highlander class · 22 mpg',
    powertrain: 'gas',
    mpg: 22,
    kwhPer100: 28,
    maintenanceCents: 12,
    vehicleValue: 27000,
    remainingMiles: 150000,
  },
  {
    id: 'pickup',
    label: 'Half-ton pickup',
    blurb: 'F-150 / Silverado class · 18 mpg',
    powertrain: 'gas',
    mpg: 18,
    kwhPer100: 28,
    maintenanceCents: 11,
    vehicleValue: 35200,
    remainingMiles: 160000,
  },
  {
    id: 'hybrid',
    label: 'Hybrid',
    blurb: 'Camry Hybrid class · 48 mpg',
    powertrain: 'hybrid',
    mpg: 48,
    kwhPer100: 28,
    maintenanceCents: 10,
    vehicleValue: 18000,
    remainingMiles: 150000,
  },
  {
    id: 'ev',
    label: 'EV',
    blurb: 'Model Y class · 28 kWh/100 mi',
    powertrain: 'ev',
    mpg: 28,
    kwhPer100: 28,
    maintenanceCents: 7,
    vehicleValue: 30000,
    remainingMiles: 150000,
  },
]

export const RENTAL_PRESETS: RentalPreset[] = [
  {
    id: 'econ',
    label: 'Economy',
    blurb: 'Spark / Versa · ~36 mpg',
    daily: 38,
    weekly: 189,
    powertrain: 'gas',
    mpg: 36,
    kwhPer100: 30,
  },
  {
    id: 'compact',
    label: 'Compact',
    blurb: 'Corolla / Civic · ~32 mpg',
    daily: 48,
    weekly: 239,
    powertrain: 'gas',
    mpg: 32,
    kwhPer100: 30,
  },
  {
    id: 'mid',
    label: 'Midsize',
    blurb: 'Camry / Accord · ~30 mpg',
    daily: 55,
    weekly: 269,
    powertrain: 'gas',
    mpg: 30,
    kwhPer100: 30,
  },
  {
    id: 'suv',
    label: 'SUV',
    blurb: 'Rogue / Tucson · ~24 mpg',
    daily: 72,
    weekly: 359,
    powertrain: 'gas',
    mpg: 24,
    kwhPer100: 30,
  },
  {
    id: 'van',
    label: 'Minivan',
    blurb: 'Pacifica / Odyssey · ~22 mpg',
    daily: 85,
    weekly: 419,
    powertrain: 'gas',
    mpg: 22,
    kwhPer100: 30,
  },
  {
    id: 'ev-rental',
    label: 'EV rental',
    blurb: 'Model 3 / Ioniq · ~30 kWh/100',
    daily: 79,
    weekly: 389,
    powertrain: 'ev',
    mpg: 30,
    kwhPer100: 30,
  },
]

export function applyOwnPreset(input: Inputs, preset: OwnPreset): Inputs {
  return {
    ...input,
    ownPowertrain: preset.powertrain,
    ownMpg: preset.mpg,
    ownKwhPer100: preset.kwhPer100,
    maintenanceCents: preset.maintenanceCents,
    vehicleValue: preset.vehicleValue,
    remainingMiles: preset.remainingMiles,
    depreciationOverride: false,
    depreciationCents: (preset.vehicleValue / preset.remainingMiles) * 100,
  }
}

export function applyRentalPreset(input: Inputs, preset: RentalPreset): Inputs {
  return {
    ...input,
    rentalDaily: preset.daily,
    rentalWeekly: preset.weekly,
    rentalPowertrain: preset.powertrain,
    rentalMpg: preset.mpg,
    rentalKwhPer100: preset.kwhPer100,
  }
}
