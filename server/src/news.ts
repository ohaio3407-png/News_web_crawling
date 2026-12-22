// 뉴스 데이터(news.json)를 읽고, 정렬·필터링하는 부분입니다.

import fs from "fs";
import path from "path";

// 뉴스 한 건의 생김새. (크롤러가 저장하는 항목과 같습니다.)
export interface NewsItem {
  title: string;
  link: string;
  source: string;
  pubDate: string;
  keyword: string;
}

// 크롤러가 저장한 결과 파일 위치.
// 이 파일(server/src) 기준으로 위로 두 단계 올라가 crawler/output/news.json 을 가리킵니다.
export const NEWS_FILE = path.join(
  __dirname,
  "..",
  "..",
  "crawler",
  "output",
  "news.json"
);

// news.json 파일이 있는지 확인합니다.
export function newsFileExists(): boolean {
  return fs.existsSync(NEWS_FILE);
}

// news.json 을 읽어 뉴스 배열로 돌려줍니다.
export function readNews(): NewsItem[] {
  const raw = fs.readFileSync(NEWS_FILE, "utf-8");
  const data = JSON.parse(raw);
  // 혹시 내용이 배열이 아니면 빈 배열로 처리합니다.
  return Array.isArray(data) ? (data as NewsItem[]) : [];
}

// 발행일(pubDate) 기준으로 최신 기사가 먼저 오도록 정렬합니다.
// 날짜를 못 읽는 기사는 맨 뒤로 보냅니다.
export function sortByNewest(items: NewsItem[]): NewsItem[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.pubDate);
    const timeB = Date.parse(b.pubDate);
    const safeA = Number.isNaN(timeA) ? -Infinity : timeA;
    const safeB = Number.isNaN(timeB) ? -Infinity : timeB;
    return safeB - safeA; // 큰 값(최신)이 앞으로
  });
}

// 제목에 검색어(q)가 들어간 기사만 남깁니다. 대소문자는 구분하지 않습니다.
export function filterByQuery(items: NewsItem[], q: string): NewsItem[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) =>
    (item.title ?? "").toLowerCase().includes(needle)
  );
}

// 출처(언론사)가 정확히 일치하는 기사만 남깁니다. 대소문자는 구분하지 않습니다.
export function filterBySource(items: NewsItem[], source: string): NewsItem[] {
  const needle = source.trim().toLowerCase();
  if (!needle) return items;
  return items.filter(
    (item) => (item.source ?? "").toLowerCase() === needle
  );
}
