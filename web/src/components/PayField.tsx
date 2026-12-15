export function PayField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-semibold">
      Pay per contributor
      <input
        required
        maxLength={100}
        pattern=".*[1-9].*"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g. ₹15,000 per month or USD 500 fixed"
        className="mt-2 block w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
      />
      <span className="mt-1 block text-xs font-normal text-slate-600">
        Include the currency, amount and payment schedule.
      </span>
    </label>
  );
}
