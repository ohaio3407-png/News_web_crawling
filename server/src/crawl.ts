// 서버가 Python 크롤러를 대신 실행하는 부분입니다.
// 화면의 "새 뉴스 가져오기" 버튼을 누르면 여기로 옵니다.

import { spawn } from "child_process";
import path from "path";
import { NEWS_FILE } from "./news";

// 크롤러(crawl.py)의 위치. server 폴더 기준 위로 올라가 crawler/crawl.py 를 가리킵니다.
const CRAWLER_SCRIPT = path.join(__dirname, "..", "..", "crawler", "crawl.py");

// Python 실행 명령. 환경에 따라 다릅니다.
//   - 로컬(Windows): 보통 "py"
//   - 배포(리눅스): 보통 "python3"
// 환경변수 PYTHON_BIN 으로 지정할 수 있고, 없으면 OS에 맞춰 기본값을 씁니다.
const PYTHON_BIN =
  process.env.PYTHON_BIN || (process.platform === "win32" ? "py" : "python3");

export interface CrawlResult {
  ok: boolean;
  added: number;
  fetched: number;
  total: number;
  error?: string;
}

// 크롤러를 실행하고, 결과 요약(추가된 기사 수 등)을 돌려줍니다.
export function runCrawler(keyword: string): Promise<CrawlResult> {
  return new Promise((resolve) => {
    // 크롤러에게 저장 위치(NEWS_FILE)를 환경변수로 알려줍니다.
    // 서버와 크롤러가 같은 파일을 보도록 맞추는 것입니다.
    const child = spawn(PYTHON_BIN, [CRAWLER_SCRIPT, keyword, "--json"], {
      env: { ...process.env, NEWS_OUTPUT_FILE: NEWS_FILE },
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("error", (err) => {
      // Python 자체를 못 찾는 경우 등
      resolve({
        ok: false,
        added: 0,
        fetched: 0,
        total: 0,
        error:
          "크롤러를 실행하지 못했습니다. Python이 설치되어 있는지 확인하세요. (" +
          err.message +
          ")",
      });
    });

    child.on("close", (code) => {
      // 크롤러는 마지막 줄에 JSON 요약을 출력합니다. 그 줄만 찾아 읽습니다.
      const lines = stdout.trim().split(/\r?\n/);
      const lastLine = lines[lines.length - 1] || "";
      try {
        const summary = JSON.parse(lastLine);
        if (summary && summary.ok) {
          resolve({
            ok: true,
            added: summary.added ?? 0,
            fetched: summary.fetched ?? 0,
            total: summary.total ?? 0,
          });
          return;
        }
      } catch {
        // 아래 공통 실패 처리로 넘어갑니다.
      }

      resolve({
        ok: false,
        added: 0,
        fetched: 0,
        total: 0,
        error:
          "크롤러 실행이 정상적으로 끝나지 않았습니다. (종료 코드 " +
          code +
          ") " +
          (stderr.trim() || ""),
      });
    });
  });
}
