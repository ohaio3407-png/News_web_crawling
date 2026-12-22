# 뉴스 모아보기

구글 뉴스 RSS에서 모은 기사를 보여주는 웹앱입니다.

세 부분으로 되어 있습니다.

| 폴더 | 역할 | 기술 |
|------|------|------|
| `crawler/` | 뉴스를 모아 JSON으로 저장 | Python |
| `server/`  | 저장된 뉴스를 화면에 전달 | Express + TypeScript |
| `src/`     | 화면(뉴스 목록/검색/필터) | React + TypeScript + Vite |

## 전체 실행 순서 (처음 한 번)

터미널 3개를 쓰면 편합니다. 모두 프로젝트 맨 위 폴더에서 시작합니다.

### 1) 뉴스 모으기 (크롤러)
```
py crawler/crawl.py "반도체"
```
원하는 검색어로 여러 번 실행할 수 있습니다. (`crawler/output/news.json` 에 쌓임)

### 2) 백엔드 서버 켜기
```
cd server
npm install        # 처음 한 번만
copy .env.example .env
npm run dev         # http://localhost:4000
```

### 3) 화면 켜기
```
npm install        # 맨 위 폴더에서, 처음 한 번만
npm run dev         # http://localhost:5173
```

브라우저에서 **http://localhost:5173** 을 엽니다.

- 서버(2번)가 꺼져 있으면 화면에 "서버에 연결하지 못했습니다" 안내가 보입니다.
- 끄는 법: 각 터미널에서 `Ctrl + C`.

## 화면에서 할 수 있는 것
- 뉴스 목록: 제목·출처·발행일. 제목을 누르면 원문이 새 창으로 열립니다.
- 제목 검색: 검색창에 단어를 넣으면 그 단어가 든 뉴스만 보입니다.
- 출처 필터: 언론사를 고르면 그 언론사 뉴스만 보입니다.
