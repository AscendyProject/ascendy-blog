// 빌드 결과(dist/) 검사: 모든 HTML 페이지의 RSS 자동 검색 링크가 실제 피드 파일을 가리키는지 확인한다.
//
// 배경: 영어 Devlog가 이미 /en 이 붙은 feedPath를 넘겨 BaseHead가 한 번 더 접두를 붙였고,
// 자동 검색 주소가 /en/en/devlog/rss.xml(404)로 나갔다. 목록 하단의 직접 링크는 정상이라
// 눈으로는 놓치기 쉽다. 그래서 빌드 산출물 기준으로 막는다.
//
// pnpm build 마지막 단계로 실행된다(CI build-and-scan, Cloudflare Pages 빌드 모두). 단독 실행: pnpm check:dist
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SITE_ORIGIN = 'https://blog.ascendy.ai';

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4]) : undefined;
}

function feedLinks(html) {
  return [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => attr(tag, 'rel') === 'alternate' && attr(tag, 'type') === 'application/rss+xml')
    .map((tag) => attr(tag, 'href'));
}

// href → dist 안의 파일 경로. 외부 도메인이면 null.
function toDistPath(href) {
  const url = new URL(href, SITE_ORIGIN + '/');
  if (url.origin !== SITE_ORIGIN) return null;
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  return join(DIST, p);
}

async function isRssFile(path) {
  try {
    if (!(await stat(path)).isFile()) return false;
    const body = await readFile(path, 'utf8');
    return /<rss\b/.test(body);
  } catch {
    return false;
  }
}

// 페이지 URL 경로(예: /en/devlog/page/2/) 기준으로 기대 피드를 정한다.
function expectedFeed(pagePath) {
  const m = pagePath.match(/^\/(en\/)?devlog\//);
  if (!m) return null;
  return m[1] ? '/en/devlog/rss.xml' : '/devlog/rss.xml';
}

const errors = [];
const files = await walk(DIST);
let checked = 0;
const devlogSeen = { ko: 0, en: 0 };

for (const file of files) {
  const rel = relative(DIST, file).split(sep).join('/');
  // 404.html 같은 단독 파일은 /404.html, 나머지는 디렉터리 URL로 본다.
  const pagePath = '/' + rel.replace(/(^|\/)index\.html$/, '$1');
  const html = await readFile(file, 'utf8');
  if (!/<html\b/i.test(html)) continue; // 리다이렉트 조각 등
  const hrefs = feedLinks(html);
  const expected = expectedFeed(pagePath);

  if (expected) {
    devlogSeen[expected.startsWith('/en/') ? 'en' : 'ko'] += 1;
    if (hrefs.length === 0) {
      errors.push(`${pagePath}: Devlog 페이지에 RSS 자동 검색 링크가 없음`);
      continue;
    }
    if (!hrefs.includes(expected)) {
      errors.push(`${pagePath}: 자동 검색 링크 ${hrefs.join(', ')} (기대값 ${expected})`);
    }
  }

  for (const href of hrefs) {
    checked += 1;
    if (!href) {
      errors.push(`${pagePath}: href 없는 RSS 자동 검색 링크`);
      continue;
    }
    const target = toDistPath(href);
    if (target === null) continue;
    if (!(await isRssFile(target))) {
      errors.push(`${pagePath}: RSS 자동 검색 링크 ${href} 가 dist에 없거나 RSS가 아님`);
    }
  }
}

// Devlog 목록은 글이 0개여도 생성되므로 두 언어 모두 최소 1페이지는 있어야 한다.
for (const lang of ['ko', 'en']) {
  if (devlogSeen[lang] === 0) errors.push(`${lang} Devlog 페이지를 dist에서 찾지 못함`);
}

if (errors.length) {
  console.error(`RSS 자동 검색 검사 실패 (${errors.length}건):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(
  `RSS 자동 검색 검사 통과: HTML ${files.length}개, 링크 ${checked}개, Devlog 페이지 ko ${devlogSeen.ko} · en ${devlogSeen.en}`,
);
