# Drive or rent

Live at [bennettwells.net/drive-or-rent](https://bennettwells.net/drive-or-rent/).

A cost-per-mile calculator for a long trip: **your car** vs **a rental**.

The decision that matters is not “gas vs the rental quote.” It is what extra miles on your own car actually cost — fuel, maintenance, and the resale you give up — versus the rental bill plus the rental’s fuel, spread over the same miles.

## How the math works

**Your car (recommended / itemized)**

- Fuel or electricity from your MPG or kWh/100 mi
- Maintenance, repairs, and tires (AAA-style ¢/mi)
- Mileage depreciation — the resale you lose by putting trip miles on the odometer
- Insurance, registration, and the car payment are **left out** by default. You pay those whether the car goes or sits at home.

**Rental**

- Cheapest of daily rate, weekly mix, or extra bundled weeks
- Taxes on the time charge, optional CDW, airport / one-way / other fees
- Mileage overage if the contract is not unlimited
- Fuel or electricity for the rental car

**IRS references (2026 H2)**

- 76.0¢ — full business standard mileage rate (includes ownership costs you pay either way)
- 23.5¢ — variable rate (fuel + maintenance only)

## Run locally

```bash
npm install
npm run dev
npm run build   # base `/drive-or-rent/`
```
