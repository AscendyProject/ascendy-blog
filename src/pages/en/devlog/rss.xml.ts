import rss from '@astrojs/rss';
import { getPublishedDevlog } from '../../../lib/devlog';
import type { APIContext } from 'astro';
import { localizePath } from '../../../i18n/ui';

// 개발 일지 전용 피드. 기술 블로그·서비스 블로그 피드와 분리한다.
export async function GET(context: APIContext) {
  const posts = (await getPublishedDevlog()).filter((p) => p.data.lang === 'en');

  return rss({
    title: 'Hidden Velvet Devlog',
    description: 'Solo dev diary for Hidden Velvet, a poker game',
    // 채널 link는 이 언어의 개발 일지 목록. 글 link는 '/'로 시작하므로 도메인 루트 기준으로 풀린다.
    site: new URL(localizePath('/devlog/', 'en'), context.site!).href,
    // 브라우저로 열었을 때 태그 트리 대신 읽을 만한 페이지가 보이게 한다.
    stylesheet: '/rss-en.xsl',
    items: posts
      .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
      .map((post) => ({
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.pubDate,
        link: localizePath(`/devlog/${post.id}/`, 'en'),
        categories: post.data.tags,
      })),
  });
}
