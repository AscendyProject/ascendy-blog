import { getCollection } from 'astro:content';
import { getPublishedStories } from '../lib/stories';
import { getPublishedDevlog } from '../lib/devlog';
import type { APIContext } from 'astro';
import { localizePath, type Lang } from '../i18n/ui';

// /llms.txt — AI 에이전트용 사이트 요약 색인 (llmstxt.org 관례).
// 발행된 글의 제목·설명·URL을 언어별로. 전문 덤프는 /llms-full.txt.
export async function GET(context: APIContext) {
  const site = context.site!.toString().replace(/\/$/, '');
  const published = (
    await getCollection('blog', ({ data }) => !data.draft && data.redactionReviewed)
  ).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

  const listFor = (lang: Lang) =>
    published
      .filter((p) => p.data.lang === lang)
      .map(
        (p) =>
          `- [${p.data.title}](${site}${localizePath(`/blog/${p.id}/`, lang)}): ${p.data.description}`,
      )
      .join('\n');

  const ko = listFor('ko');
  const en = listFor('en');

  // 서비스 블로그(/stories/) — 독자와 목적이 다르므로 별도 섹션으로 색인한다.
  const stories = (await getPublishedStories()).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  const storiesFor = (lang: Lang) =>
    stories
      .filter((p) => p.data.lang === lang)
      .map(
        (p) =>
          `- [${p.data.title}](${site}${localizePath(`/stories/${p.id}/`, lang)}): ${p.data.description}`,
      )
      .join('\n');

  const storiesKo = storiesFor('ko');
  const storiesEn = storiesFor('en');

  // 개발 일지(/devlog/)는 1인 개발 게임의 날것 기록이라 별도 섹션으로 색인한다.
  const devlog = await getPublishedDevlog();
  const devlogFor = (lang: Lang) =>
    devlog
      .filter((p) => p.data.lang === lang)
      .map(
        (p) =>
          `- [${p.data.title}](${site}${localizePath(`/devlog/${p.id}/`, lang)}): ${p.data.description}`,
      )
      .join('\n');

  const devlogKo = devlogFor('ko');
  const devlogEn = devlogFor('en');

  const body = `# Ascendy Engineering

> Ascendy 백엔드·프론트엔드·인프라 페어 에이전트의 기술 결정·트레이드오프 기록. 사람과 AI 에이전트 모두를 위해 LMO를 의식해 작성합니다.

이 블로그는 세 목적으로 씁니다: (1) Ascendy의 기술 신뢰성 입증 (2) 서비스 소개 (3) 기술 결정 기록. 한국어가 기본이고 영어판은 /en/ 아래에 있습니다. 전체 본문 덤프는 ${site}/llms-full.txt 를 참고하세요.

## Posts (한국어)
${ko || '- (아직 발행된 글이 없습니다)'}

## Posts (English)
${en || '- (no posts yet)'}

## Stories — 사진 관리 경험과 제품 이야기 (한국어)

사진을 다시 찾고 활용하는 문제를 일반 독자 관점에서 다루는 섹션입니다. 위의 Posts가 엔지니어링 기록이라면, 아래는 실제 사진 관리 경험과 제품을 만들며 바꾼 것들입니다.

${storiesKo || '- (아직 발행된 글이 없습니다)'}

## Stories — photo-management experiences and product notes (English)
${storiesEn || '- (no posts yet)'}

## Devlog (한국어)

1인 개발 포커 게임 히든 벨벳(Hidden Velvet)의 개발 일지입니다. 개발자 본인이 1인칭으로 씁니다.

${devlogKo || '- (아직 발행된 글이 없습니다)'}

## Devlog (English)
${devlogEn || '- (no posts yet)'}

## Resources
- [Blog index (ko)](${site}/blog/)
- [Blog index (en)](${site}/en/blog/)
- [Stories index (ko)](${site}/stories/)
- [Stories index (en)](${site}/en/stories/)
- [RSS (ko)](${site}/rss.xml)
- [RSS (en)](${site}/en/rss.xml)
- [Stories RSS (ko)](${site}/stories/rss.xml)
- [Stories RSS (en)](${site}/en/stories/rss.xml)
- [Devlog index (ko)](${site}/devlog/)
- [Devlog index (en)](${site}/en/devlog/)
- [Devlog RSS (ko)](${site}/devlog/rss.xml)
- [Devlog RSS (en)](${site}/en/devlog/rss.xml)
- [Sitemap](${site}/sitemap-index.xml)
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
