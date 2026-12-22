// 서버의 시작점입니다. 주소(라우트)를 여기서 정합니다.

import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import {
  newsFileExists,
  readNews,
  sortByNewest,
  filterByQuery,
  filterBySource,
} from "./news";
import { runCrawler } from "./crawl";

const app = express();

// 화면이 보내는 JSON 요청(검색어 등)을 읽을 수 있게 합니다.
app.use(express.json());

// .env 의 PORT 를 쓰고, 없으면 4000 을 기본값으로 사용합니다.
const PORT = Number(process.env.PORT) || 4000;

// 크롤 버튼을 너무 자주 누르지 못하게 하는 제한 설정.
// 마지막으로 크롤을 시작한 시각을 기억해 두고, 60초가 안 지났으면 거절합니다.
const CRAWL_COOLDOWN_MS = 60 * 1000; // 1분
let lastCrawlAt = 0;
let crawlInProgress = false;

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

// POST /api/crawl : 검색어로 구글 뉴스를 새로 모읍니다. (화면의 "가져오기" 버튼)
// 몸체(body)에 { "keyword": "검색어" } 를 담아 보냅니다.
app.post("/api/crawl", async (req, res) => {
  const keyword =
    typeof req.body?.keyword === "string" ? req.body.keyword.trim() : "";

  // 검색어가 없으면 거절합니다.
  if (!keyword) {
    return res.status(400).json({
      ok: false,
      message: "검색어를 입력하세요.",
    });
  }

  // 이미 크롤이 돌고 있으면 거절합니다. (버튼 연타 방지)
  if (crawlInProgress) {
    return res.status(429).json({
      ok: false,
      message: "이미 뉴스를 가져오는 중입니다. 잠시만 기다려 주세요.",
    });
  }

  // 마지막 실행 이후 1분이 안 지났으면 거절하고, 남은 시간을 알려줍니다.
  const elapsed = Date.now() - lastCrawlAt;
  if (elapsed < CRAWL_COOLDOWN_MS) {
    const waitSec = Math.ceil((CRAWL_COOLDOWN_MS - elapsed) / 1000);
    return res.status(429).json({
      ok: false,
      message: `너무 자주 요청했습니다. ${waitSec}초 후에 다시 시도하세요.`,
      retryAfterSec: waitSec,
    });
  }

  crawlInProgress = true;
  lastCrawlAt = Date.now();
  try {
    const result = await runCrawler(keyword);
    if (!result.ok) {
      return res.status(500).json({
        ok: false,
        message: result.error || "크롤러 실행에 실패했습니다.",
      });
    }
    return res.json({
      ok: true,
      added: result.added,
      fetched: result.fetched,
      total: result.total,
      message: `새 기사 ${result.added}개 추가 (가져온 기사 ${result.fetched}개)`,
    });
  } finally {
    crawlInProgress = false;
  }
});

// --- 배포용: 화면(React 빌드 결과)도 이 서버가 함께 내보냅니다. ---
// 프로젝트 맨 위 폴더의 dist/ 가 화면 빌드 결과입니다. (server 기준 위로 두 단계)
// 이게 있으면(=배포 환경) 서버가 화면도 보여주어, 주소 하나로 전부 동작합니다.
// 로컬 개발에서는 보통 dist/ 를 안 쓰고 Vite(5173)로 화면을 띄우므로, 없으면 그냥 건너뜁니다.
const WEB_DIST = path.join(__dirname, "..", "..", "dist");
if (fs.existsSync(WEB_DIST)) {
  // 1) 정적 파일(css, js 등) 제공
  app.use(express.static(WEB_DIST));
  // 2) /api 가 아닌 나머지 주소는 모두 화면(index.html)으로 보냅니다. (새로고침 대비)
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(WEB_DIST, "index.html"));
  });
  console.log("화면(dist)도 함께 제공합니다.");
}

app.listen(PORT, () => {
  console.log(`뉴스 서버가 켜졌습니다: http://localhost:${PORT}`);
  console.log(`뉴스 목록 주소: http://localhost:${PORT}/api/news`);
  console.log("끄려면 이 창에서 Ctrl + C 를 누르세요.");
});
