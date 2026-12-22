// 뉴스 화면 전체입니다.
// - 뉴스 목록 (제목/출처/발행일, 제목 누르면 원문이 새 창으로 열림)
// - 제목 검색 (검색창에 단어 입력)
// - 출처 필터 (언론사 고르기)
// - 서버가 꺼져 있거나 뉴스가 없을 때 안내 문구

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchNews, requestCrawl, NewsItem } from "./api";

// 발행일을 사람이 읽기 좋은 형태로 바꿉니다. (못 읽으면 원래 글자 그대로)
function formatDate(pubDate: string): string {
  const time = Date.parse(pubDate);
  if (Number.isNaN(time)) return pubDate || "";
  const d = new Date(time);
  return d.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// 제목 끝의 " - 언론사" 부분을 떼어냅니다. (출처는 아래에 따로 보이므로)
// 예: "삼성전자 성과급 100% - 매일신문" -> "삼성전자 성과급 100%"
function cleanTitle(title: string): string {
  return title.replace(/\s+-\s+[^-]+$/, "").trim() || title;
}

export default function App() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [query, setQuery] = useState(""); // 검색창에 입력한 단어
  const [source, setSource] = useState(""); // 고른 언론사 (빈 값이면 전체)
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(""); // 서버 꺼짐 등 오류 안내
  const [infoMsg, setInfoMsg] = useState(""); // 데이터 없음 등 서버가 준 안내

  // 업데이트 버튼 관련 상태
  const [crawling, setCrawling] = useState(false); // 가져오는 중인지
  const [crawlMsg, setCrawlMsg] = useState(""); // 결과 안내 (새 기사 N개 등)
  const [crawlError, setCrawlError] = useState(false); // 위 안내가 오류인지

  // 서버에서 뉴스를 받아와 화면에 반영하는 함수.
  // 검색어(q)를 넣어 부를 수 있고, 버튼/검색 양쪽에서 재사용합니다.
  const loadNews = useCallback(async (q: string): Promise<boolean> => {
    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      const data = await fetchNews({ q: q.trim() });
      if (!data.ok) {
        // 서버는 살아있지만 뉴스 파일이 없는 경우 (서버가 준 안내 문구)
        setItems([]);
        setInfoMsg(data.message || "보여줄 뉴스가 없습니다.");
        return true; // 서버 자체는 응답함
      }
      setItems(data.items);
      return true;
    } catch {
      // fetch 자체가 실패 = 보통 서버가 꺼져 있음
      setItems([]);
      setErrorMsg(
        "서버에 연결하지 못했습니다. 백엔드 서버가 켜져 있는지 확인하세요.\n" +
          "server 폴더에서: npm run dev"
      );
      return false; // 서버 연결 실패
    } finally {
      setLoading(false);
    }
  }, []);

  // 검색어(query)가 바뀌면, 잠깐(400ms) 기다렸다가 다시 불러옵니다.
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadNews(query);
    }, 400);
    return () => clearTimeout(timer);
  }, [query, loadNews]);

  // "새 뉴스 가져오기" 버튼을 눌렀을 때.
  const handleCrawl = useCallback(async () => {
    const keyword = query.trim();
    if (!keyword || crawling) return;

    setCrawling(true);
    setCrawlMsg("");
    setCrawlError(false);
    try {
      const result = await requestCrawl(keyword);
      if (result.ok) {
        setCrawlError(false);
        setCrawlMsg(result.message || "완료되었습니다.");
        // 모은 뉴스를 목록에 바로 반영합니다.
        await loadNews(keyword);
      } else {
        // 제한에 걸렸거나 서버가 실패를 알려준 경우
        setCrawlError(true);
        setCrawlMsg(result.message || "가져오기에 실패했습니다.");
      }
    } catch {
      setCrawlError(true);
      setCrawlMsg(
        "서버에 연결하지 못했습니다. 백엔드 서버가 켜져 있는지 확인하세요."
      );
    } finally {
      setCrawling(false);
    }
  }, [query, crawling, loadNews]);

  // 받아온 뉴스에서 언론사 목록을 뽑습니다. (출처 필터 드롭다운 채우기)
  const sources = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.source) set.add(item.source);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ko"));
  }, [items]);

  // 고른 언론사로 화면에서 한 번 더 거릅니다. (빈 값이면 전체)
  const visibleItems = useMemo(() => {
    if (!source) return items;
    return items.filter((item) => item.source === source);
  }, [items, source]);

  return (
    <div className="page">
      <header className="header">
        <h1>뉴스 모아보기</h1>
        <p className="subtitle">구글 뉴스에서 모은 기사</p>
      </header>

      <div className="controls">
        <input
          className="search"
          type="text"
          placeholder="제목으로 검색 (예: 반도체)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="filter"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          <option value="">전체 언론사</option>
          {sources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* 새 뉴스 가져오기 버튼 */}
      <div className="update-row">
        <button
          className="update-btn"
          onClick={handleCrawl}
          disabled={!query.trim() || crawling}
          title={
            !query.trim()
              ? "먼저 검색창에 단어를 입력하세요"
              : "이 단어로 구글 뉴스를 새로 가져옵니다"
          }
        >
          {crawling ? "가져오는 중..." : "새 뉴스 가져오기"}
        </button>
        {crawlMsg && (
          <span className={"update-msg" + (crawlError ? " error" : "")}>
            {crawlMsg}
          </span>
        )}
      </div>

      {/* 상태별 안내 */}
      {loading && <p className="notice">불러오는 중...</p>}

      {!loading && errorMsg && (
        <div className="notice error">
          {errorMsg.split("\n").map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      {!loading && !errorMsg && infoMsg && (
        <div className="notice info">
          <div>{infoMsg}</div>
          <div className="hint">
            먼저 크롤러를 실행해 뉴스를 모으세요: py crawler/crawl.py "반도체"
          </div>
        </div>
      )}

      {!loading && !errorMsg && !infoMsg && visibleItems.length === 0 && (
        <p className="notice">조건에 맞는 뉴스가 없습니다.</p>
      )}

      {/* 뉴스 목록 */}
      {!loading && !errorMsg && visibleItems.length > 0 && (
        <>
          <p className="count">{visibleItems.length}건</p>
          <ul className="list">
            {visibleItems.map((item) => (
              <li key={item.link} className="card">
                <a
                  className="card-title"
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cleanTitle(item.title)}
                </a>
                <div className="card-meta">
                  <span className="source">{item.source || "출처 미상"}</span>
                  <span className="date">{formatDate(item.pubDate)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
