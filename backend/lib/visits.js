// Adds one visit and/or one new visitor to a counter, in the total and in today's bucket (UTC).
function bump(entry, { visit, visitor }, day = new Date().toISOString().slice(0, 10)) {
  const out = { visits: 0, visitors: 0, days: {}, ...entry };
  const today = { visits: 0, visitors: 0, ...out.days[day] };
  if (visit) { out.visits += 1; today.visits += 1; }
  if (visitor) { out.visitors += 1; today.visitors += 1; }
  out.days = { ...out.days, [day]: today };
  return out;
}

module.exports = { bump };
