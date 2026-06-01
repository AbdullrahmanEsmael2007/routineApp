export default function Dropdown({ value, onChange, options, placeholder = 'Select...', style }) {
  return (
    <select
      value={value || ''}
      onChange={e => onChange(e.target.value)}
      className="input"
      style={{ cursor: 'pointer', ...style }}
    >
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {options.map(opt => (
        <option key={opt.value ?? opt} value={opt.value ?? opt}>
          {opt.label ?? opt}
        </option>
      ))}
    </select>
  )
}
