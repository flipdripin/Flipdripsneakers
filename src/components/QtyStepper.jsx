import { Minus, Plus } from './Icons'

export default function QtyStepper({ value, onChange, min = 1, max = 5 }) {
  return (
    <div className="qty">
      <button onClick={() => onChange(value - 1)} disabled={value <= min && min > 0} aria-label="Decrease"><Minus width={14} height={14} /></button>
      <span>{value}</span>
      <button onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase"><Plus width={14} height={14} /></button>
    </div>
  )
}
