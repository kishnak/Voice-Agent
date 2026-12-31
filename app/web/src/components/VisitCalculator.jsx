import { useState } from 'react';

const inputs = [
  'Earlier missed callers',
  'Earlier paid visits',
  'Pilot missed callers',
  'Pilot paid visits',
  'Margin per visit (₹)',
  'Total pilot cost (₹)',
];
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export default function VisitCalculator() {
  const [values, setValues] = useState(inputs.map(() => ''));
  const [previous, before, pilot, paid, margin, cost] = values.map(Number);
  const complete = values.every((v) => v !== '');
  const valid =
    complete &&
    values.every((v, i) => +v >= 0 && +v < 1e9 && (i > 3 || Number.isInteger(+v))) &&
    previous > 0 &&
    pilot > 0 &&
    before <= previous &&
    paid <= pilot;
  const delta = valid && paid - (pilot * before) / previous;
  return (
    <section id="calculator" className="mx-auto max-w-5xl px-5 py-16 text-slate-900">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
        <h2 className="text-3xl font-bold">Did your pilot pay for itself?</h2>
        <p className="my-4 text-slate-600">
          Compare two similar periods. Count each missed caller once and at most one paid visit per caller, with
          the same time to follow up. Include subscription, messages, telephony and staff costs.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {inputs.map((label, i) => (
            <label className="text-sm font-medium" key={label}>
              {label}
              <input
                type="number"
                min="0"
                step={i < 4 ? 1 : 0.01}
                value={values[i]}
                onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
                className="mt-1 block w-full rounded-lg bg-slate-50 p-3 border border-slate-300"
              />
            </label>
          ))}
        </div>
        <div aria-live="polite" className="my-5 rounded-xl bg-blue-950 p-5 text-white">
          {valid ? (
            <>
              Estimated net change <b className="text-2xl">{rupees.format(delta * margin - cost)}</b> ·{' '}
              {delta.toFixed(1)} visits above or below baseline
            </>
          ) : complete ? (
            'Check the inputs. Use positive caller counts and no more visits than callers.'
          ) : (
            'Enter your results to see the estimate.'
          )}
        </div>
        <p className="text-sm text-slate-500">
          We apply the earlier paid-visit rate to pilot call volume. The difference in visits times margin, less
          pilot cost, can be negative. Other factors can also change conversions. Your inputs stay in this
          browser.
        </p>
      </div>
    </section>
  );
}
