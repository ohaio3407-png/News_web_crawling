// 서버의 시작점입니다. 주소(라우트)를 여기서 정합니다.

import "dotenv/config";
import express from "express";
import {
  newsFileExists,
  readNews,
  sortByNewest,
  filterByQuery,
  filterBySource,
} from "./news";

const app = express();

// .env 의 PORT 를 쓰고, 없으면 4000 을 기본값으로 사용합니다.
const PORT = Number(process.env.PORT) || 4000;

// GET /api/news : 뉴스 목록을 돌려줍니다.
//   ?q=단어      제목에 그 단어가 들어간 기사만
//   ?source=언론사  그 언론사 기사만
app.get("/api/news", (req, res) => {
  // 뉴스 파일이 없으면 멈추지 않고, 크롤러를 먼저 실행하라고 안내합니다.
  if (!newsFileExists()) {
    return res.status(200).json({
      ok: false,
      message:
        "아직 뉴스 데이터가 없습니다. 크롤러를 먼저 실행하세요: py crawler/crawl.py \"검색어\"",
      count: 0,
      items: [],
    });
  }

  let items;
  try {
    items = readNews();
  } catch {
    return res.status(200).json({
      ok: false,
      message:
        "뉴스 파일을 읽지 못했습니다. 크롤러를 다시 실행해 주세요: py crawler/crawl.py \"검색어\"",
      count: 0,
      items: [],
    });
  }

  // 1) 최신순 정렬
  items = sortByNewest(items);

  // 2) 조건이 붙어 있으면 걸러내기
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const source = typeof req.query.source === "string" ? req.query.source : "";
  if (q) items = filterByQuery(items, q);
  if (source) items = filterBySource(items, source);

  return res.json({
    ok: true,
    count: items.length,
    items,
  });
});

app.listen(PORT, () => {
  console.log(`뉴스 서버가 켜졌습니다: http://localhost:${PORT}`);
  console.log(`뉴스 목록 주소: http://localhost:${PORT}/api/news`);
  console.log("끄려면 이 창에서 Ctrl + C 를 누르세요.");
});
