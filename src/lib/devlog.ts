import { getCollection, type CollectionEntry } from 'astro:content';

/**
 * 발행된 개발 일지(Devlog) 글 목록. 모든 devlog 라우트, 피드, LLM 덤프가 이 함수를 거친다.
 * 발행 게이트는 다른 컬렉션과 같다: draft가 아니고 redaction 검토를 통과한 글만.
 */
export async function getPublishedDevlog(): Promise<CollectionEntry<'devlog'>[]> {
  const published = await getCollection(
    'devlog',
    ({ data }) => !data.draft && data.redactionReviewed,
  );
  return published.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}
