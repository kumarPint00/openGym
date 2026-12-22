// Native per-day totals replace the rolling 30-day snapshot; only explicit finite values
// are accepted. Missing/deleted records disappear rather than being treated as zero.
export function nutritionSnapshot(raw, from, today) {
  const days = {}
  for (const row of Array.isArray(raw?.rows) ? raw.rows : []) {
    const day = row?.d
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < from || day > today ||
        !Number.isFinite(Date.parse(day+'T12:00:00Z')) || new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day) continue
    const clean = {}
    for (const key of ['kcal','protein','carbs','fat']) {
      const v=row[key]
      if (typeof v==='number' && Number.isFinite(v) && v>=0) clean[key]=v
    }
    // Native returns at most one row per day. Never sum duplicate rows.
    if (Object.keys(clean).length) days[day] = {...(days[day]||{}),...clean}
  }
  return {days}
}
