import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    pullRequests(states: [OPEN, CLOSED, MERGED]) {
      totalCount
    }
    issues(states: [OPEN, CLOSED]) {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(weeks) {
  const days = [];
  for (const w of weeks) {
    for (const d of w.contributionDays) {
      days.push(d);
    }
  }

  let longest = { count: 0, start: null, end: null, dates: [] };
  let run = { count: 0, start: null, end: null, dates: [] };

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run.count === 0) run.start = d.date;
      run.count += 1;
      run.end = d.date;
      run.dates.push(d.date);
      if (run.count >= longest.count) {
        longest = {
          count: run.count,
          start: run.start,
          end: run.end,
          dates: [...run.dates],
        };
      }
    } else {
      run = { count: 0, start: null, end: null, dates: [] };
    }
  }

  let current = { count: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to still have 0 commits without breaking yesterday's active streak.
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    const endDate = days[idx].contributionCount > 0 ? days[idx].date : null;
    let startDate = null;
    let count = 0;
    while (idx >= 0 && days[idx].contributionCount > 0) {
      startDate = days[idx].date;
      count += 1;
      idx -= 1;
    }
    current = { count, start: startDate, end: endDate };
  }

  return { current, longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN set; skipping GitHub API fetch.');
    process.exit(0);
  }

  const configPath = path.join(__dirname, 'config.json');
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const login = config.username;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login } }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL error ${response.status}: ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const cc = user.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const streaks = computeStreaks(calendar.weeks);

  let stars = 0;
  const langMap = new Map();
  for (const repo of user.repositories.nodes) {
    stars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langMap.get(name) || {
        name,
        color: edge.node.color || '#E1141A',
        size: 0,
      };
      prev.size += edge.size || 0;
      langMap.set(name, prev);
    }
  }

  const languages = [...langMap.values()]
    .filter((l) => l.size > 0)
    .sort((a, b) => b.size - a.size);

  const totalLangBytes = languages.reduce((acc, l) => acc + l.size, 0);
  for (const l of languages) {
    l.percent = totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0;
  }

  const outData = {
    fetchedAt: new Date().toISOString(),
    username: login,
    stats: {
      commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
      prs: user.pullRequests.totalCount || cc.totalPullRequestContributions || 0,
      issues: user.issues.totalCount || cc.totalIssueContributions || 0,
      stars,
      repos: user.repositories.totalCount || 0,
      followers: user.followers.totalCount || 0,
    },
    calendar: {
      totalContributions: calendar.totalContributions || 0,
      weeks: calendar.weeks,
    },
    streaks,
    languages,
  };

  const dataDir = path.join(__dirname, 'data');
  await fs.mkdir(dataDir, { recursive: true });
  const outPath = path.join(dataDir, 'github.json');
  await fs.writeFile(outPath, `${JSON.stringify(outData, null, 2)}\n`, 'utf8');
  console.log(`Saved GitHub data for ${login} to ${path.relative(ROOT, outPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
