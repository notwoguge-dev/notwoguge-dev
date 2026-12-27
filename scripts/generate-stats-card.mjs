import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "notwoguge-dev";
const DISPLAY_NAME = process.env.DISPLAY_NAME || "yanggggg";
const OUT_DIR = resolve(process.env.OUT_DIR || "dist");

const QUERY = `
query ($login: String!) {
  user(login: $login) {
    name
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100) {
      totalCount
      nodes {
        stargazerCount
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
      }
    }
  }
}
`;

async function fetchStats() {
  if (process.argv.includes("--stdin")) {
    const raw = readFileSync(0, "utf8");
    return JSON.parse(raw);
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("Missing GITHUB_TOKEN environment variable.");
  }

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-stats-generator",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${await res.text()}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }
  return payload;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatNum(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function buildSvg(stats, mode) {
  const isDark = mode === "dark";
  const palette = isDark
    ? {
        bg: "#0D1117",
        bgAccent: "#111827",
        border: "#1E293B",
        title: "#38BDF8",
        icon: "#34D399",
        label: "#C9D1D9",
        value: "#F8FAFC",
        muted: "#8B949E",
        ringTrack: "#1E293B",
        ringStart: "#38BDF8",
        ringEnd: "#34D399",
      }
    : {
        bg: "#F8FAFC",
        bgAccent: "#F1F5F9",
        border: "#E2E8F0",
        title: "#0284C7",
        icon: "#059669",
        label: "#334155",
        value: "#0F172A",
        muted: "#64748B",
        ringTrack: "#E2E8F0",
        ringStart: "#0284C7",
        ringEnd: "#10B981",
      };

  const rows = [
    {
      label: "Total Stars Earned",
      value: formatNum(stats.totalStars),
      icon: "M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z",
    },
    {
      label: "Total Commits (1Y)",
      value: formatNum(stats.totalCommits),
      icon: "M10.5 7.75a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm1.43.75a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5h-3.32Z",
    },
    {
      label: "Total Pull Requests",
      value: formatNum(stats.totalPRs),
      icon: "M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354Z",
    },
    {
      label: "Total Issues",
      value: formatNum(stats.totalIssues),
      icon: "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z",
    },
    {
      label: "Public Repositories",
      value: formatNum(stats.publicRepos),
      icon: "M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z",
    },
  ];

  // Smooth progress ring proportion (log-scaled so early & veteran accounts both look balanced)
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(0.92, Math.max(0.28, Math.log10(stats.totalContributions + 10) / 3.2));
  const dashOffset = (circumference * (1 - ratio)).toFixed(1);

  const rowsMarkup = rows
    .map((row, idx) => {
      const y = 64 + idx * 25;
      return `
    <g transform="translate(26, ${y})">
      <svg x="0" y="-12" width="15" height="15" viewBox="0 0 16 16" fill="${palette.icon}">
        <path d="${row.icon}"/>
      </svg>
      <text x="24" y="0" class="stat-label">${escapeXml(row.label)}:</text>
      <text x="268" y="0" text-anchor="end" class="stat-value">${escapeXml(row.value)}</text>
    </g>`;
    })
    .join("");

  return `<svg width="495" height="195" viewBox="0 0 495 195" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(DISPLAY_NAME)}'s GitHub Stats">
  <defs>
    <linearGradient id="ring-${mode}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.ringStart}"/>
      <stop offset="100%" stop-color="${palette.ringEnd}"/>
    </linearGradient>
  </defs>
  <style>
    .header {
      font: 700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      fill: ${palette.title};
    }
    .stat-label {
      font: 600 13.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      fill: ${palette.label};
    }
    .stat-value {
      font: 700 13.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      fill: ${palette.value};
    }
    .ring-num {
      font: 800 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      fill: ${palette.value};
    }
    .ring-caption {
      font: 600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      fill: ${palette.muted};
      letter-spacing: 0.03em;
    }
  </style>

  <rect x="0.5" y="0.5" width="494" height="194" rx="10" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1"/>

  <text x="26" y="34" class="header">${escapeXml(DISPLAY_NAME)}'s GitHub Stats</text>

  ${rowsMarkup}

  <g transform="translate(402, 108)">
    <circle cx="0" cy="0" r="${radius}" stroke="${palette.ringTrack}" stroke-width="6.5" fill="none"/>
    <circle
      cx="0"
      cy="0"
      r="${radius}"
      stroke="url(#ring-${mode})"
      stroke-width="6.5"
      stroke-linecap="round"
      stroke-dasharray="${circumference.toFixed(1)}"
      stroke-dashoffset="${dashOffset}"
      transform="rotate(-90)"
      fill="none"
    />
    <text x="0" y="3" text-anchor="middle" class="ring-num">${escapeXml(formatNum(stats.totalContributions))}</text>
    <text x="0" y="21" text-anchor="middle" class="ring-caption">CONTRIBS</text>
  </g>
</svg>
`;
}

async function main() {
  const payload = await fetchStats();
  const user = payload?.data?.user;
  if (!user) {
    throw new Error(`User "${USERNAME}" not found in GraphQL response.`);
  }

  const totalStars = (user.repositories?.nodes || []).reduce(
    (sum, repo) => sum + (repo?.stargazerCount || 0),
    0
  );
  const cc = user.contributionsCollection || {};
  const totalCommits =
    (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
  const totalContributions = cc.contributionCalendar?.totalContributions || totalCommits;

  const stats = {
    totalStars,
    totalCommits,
    totalPRs: user.pullRequests?.totalCount || 0,
    totalIssues: user.issues?.totalCount || 0,
    publicRepos: user.repositories?.totalCount || 0,
    totalContributions,
  };

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resolve(OUT_DIR, "github-stats-dark.svg"), buildSvg(stats, "dark"), "utf8");
  writeFileSync(resolve(OUT_DIR, "github-stats-light.svg"), buildSvg(stats, "light"), "utf8");

  console.log("Generated GitHub stats cards:", stats);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
