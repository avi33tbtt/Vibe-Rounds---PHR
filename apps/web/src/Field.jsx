// One input, limited to what the field takes. The unit is the field's and cannot be changed.
export default function Field({ field, value, onChange }) {
  const set = (e) => onChange(e.target.value);
  const shared = { value, onChange: set, required: true };
  if (field.type === 'choice' || field.type === 'boolean') {
    const options = field.options || [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }];
    return (
      <select {...shared}>
        <option value="">Choose</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (field.type === 'decimal' || field.type === 'integer') {
    return <input type="number" inputMode={field.type === 'integer' ? 'numeric' : 'decimal'} step={field.type === 'integer' ? 1 : 'any'} {...shared} />;
  }
  if (field.type === 'date') return <input type="date" {...shared} />;
  return <input type="text" maxLength={500} {...shared} />;
}
