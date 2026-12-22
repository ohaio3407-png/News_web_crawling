// 뉴스 화면 전체입니다.
// - 뉴스 목록 (제목/출처/발행일, 제목 누르면 원문이 새 창으로 열림)
// - 제목 검색 (검색창에 단어 입력)
// - 출처 필터 (언론사 고르기)
// - 서버가 꺼져 있거나 뉴스가 없을 때 안내 문구

import { useEffect, useMemo, useState } from "react";
import { fetchNews, NewsItem } from "./api";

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

export default function App() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [query, setQuery] = useState(""); // 검색창에 입력한 단어
  const [source, setSource] = useState(""); // 고른 언론사 (빈 값이면 전체)
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(""); // 서버 꺼짐 등 오류 안내
  const [infoMsg, setInfoMsg] = useState(""); // 데이터 없음 등 서버가 준 안내

  // 뉴스를 받아오는 함수. 검색어(query)가 바뀌면 다시 부릅니다.
  // (출처 필터는 화면에서 바로 거르므로 서버에는 검색어만 보냅니다.)
  useEffect(() => {
    let cancelled = false;

    // 타이핑할 때마다 바로 부르지 않고 잠깐(400ms) 기다렸다 부릅니다.
    const timer = setTimeout(async () => {
      setLoading(true);
      setErrorMsg("");
      setInfoMsg("");
      try {
        const data = await fetchNews({ q: query.trim() });
        if (cancelled) return;

        if (!data.ok) {
          // 서버는 살아있지만 뉴스 파일이 없는 경우 (서버가 준 안내 문구)
          setItems([]);
          setInfoMsg(data.message || "보여줄 뉴스가 없습니다.");
        } else {
          setItems(data.items);
        }
      } catch {
        if (cancelled) return;
        // fetch 자체가 실패 = 보통 서버가 꺼져 있음
        setItems([]);
        setErrorMsg(
          "서버에 연결하지 못했습니다. 백엔드 서버가 켜져 있는지 확인하세요.\n" +
            "server 폴더에서: npm run dev"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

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
                  {item.title}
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
