export const Slider = ({ label, value, shown, hint, onChange, ...range }) => (
  <div>
    <label className="block">
      <span className="flex justify-between text-sm mb-2">
        <span className="text-neutral-300 font-semibold">{label}</span>
        <span className="text-white">{shown}</span>
      </span>
      <input type="range" value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-blue-500 disabled:opacity-50" {...range} />
    </label>
    {hint && <p className="text-[10px] text-neutral-400 mt-1 leading-tight">{hint}</p>}
  </div>
);

export const Select = ({ label, value, options, hint, onChange, disabled }) => (
  <div>
    <label className="block">
      <span className="block text-sm mb-2 text-neutral-300 font-semibold">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
        className="w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-400">
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
    {hint && <p className="text-[10px] text-neutral-400 mt-1 leading-tight">{hint}</p>}
  </div>
);

export const Line = () => <div className="h-px bg-neutral-800"></div>;
