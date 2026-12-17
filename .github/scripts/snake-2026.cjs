// Limit the pinned snake generator's GitHub calendar request to calendar-year 2026.
const from = '2026-01-01T00:00:00Z';
const last = '2026-12-31T23:59:59Z';
const originalFetch = globalThis.fetch;
let verified = false;

globalThis.fetch = async (url, init) => {
  if (url !== 'https://api.github.com/graphql' || init?.method !== 'POST') {
    throw new Error('Unexpected contribution request destination');
  }
  const body = JSON.parse(init.body);
  const marker = 'contributionsCollection {';
  if (body.variables?.login !== 'CrystalJohn' || body.query.split(marker).length !== 2) {
    throw new Error('Unexpected contribution query');
  }
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const to = now < last ? now : last;
  body.query = body.query.replace(marker, `contributionsCollection(from: "${from}", to: "${to}") {`);
  const response = await originalFetch(url, { ...init, body: JSON.stringify(body) });
  if (!response.ok) return response;
  const { data, errors } = await response.clone().json();
  if (errors?.length) return response;
  const days = data?.user?.contributionsCollection?.contributionCalendar?.weeks
    ?.flatMap(({ contributionDays }) => contributionDays);
  if (days?.[0]?.date !== from.slice(0, 10) || days.at(-1).date !== to.slice(0, 10) ||
      days.some(({ date }) => date < from.slice(0, 10) || date > to.slice(0, 10))) {
    throw new Error('GitHub returned a calendar outside the requested 2026 range');
  }
  verified = true;
  console.log(`Verified contribution calendar: ${days[0].date} to ${days.at(-1).date}`);
  return response;
};
process.on('exit', () => {
  if (!verified) process.exitCode = 1;
});
