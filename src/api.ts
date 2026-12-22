// 서버(/api/news)에서 뉴스를 받아오는 부분입니다. (화면 그리는 코드와 분리)

// 뉴스 한 건의 생김새. (서버가 돌려주는 항목과 같습니다.)
export interface NewsItem {
  title: string;
  link: string;
  source: string;
  pubDate: string;
  keyword: string;
}

// 서버 응답의 생김새.
export interface NewsResponse {
  ok: boolean;
  message?: string;
  count: number;
  items: NewsItem[];
}

// 서버에서 뉴스 목록을 받아옵니다.
// q(검색어), source(언론사)를 넣으면 주소 뒤에 붙여 서버가 걸러서 돌려줍니다.
export async function fetchNews(params: {
  q?: string;
  source?: string;
}): Promise<NewsResponse> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.source) query.set("source", params.source);

  const url = "/api/news" + (query.toString() ? "?" + query.toString() : "");

  // 서버가 꺼져 있으면 여기서 에러가 납니다. (App 에서 안내 문구로 처리)
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("서버 응답 오류");
  }
  return (await res.json()) as NewsResponse;
}
