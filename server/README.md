# server

`crawler/output/news.json` 을 읽어서 뉴스 목록을 돌려주는 백엔드입니다.
(Express + TypeScript)

## 준비 (처음 한 번만)

이 `server` 폴더에서 아래를 실행합니다.

```
cd server
npm install
copy .env.example .env
```

`.env` 파일에는 포트 번호만 들어 있습니다. (기본 4000, 바꾸고 싶으면 숫자만 고치면 됩니다.)

## 서버 켜기 / 끄기

```
cd server
npm run dev
```

- 켜지면 터미널에 `http://localhost:4000` 주소가 나옵니다.
- **끄는 법:** 그 터미널 창에서 `Ctrl + C`.

## 주소 (브라우저에 그대로 붙여넣기)

| 목적 | 주소 |
|------|------|
| 전체 뉴스 (최신순) | `http://localhost:4000/api/news` |
| 제목 검색 | `http://localhost:4000/api/news?q=반도체` |
| 출처(언론사) 필터 | `http://localhost:4000/api/news?source=한겨레` |

- 최신 기사가 먼저 나옵니다. (발행일 기준)
- `q` 는 제목에 그 단어가 들어간 기사만 걸러줍니다.
- `source` 는 그 언론사 기사만 걸러줍니다.
- 두 조건을 같이 쓸 수도 있습니다: `?q=반도체&source=한겨레`

## 뉴스 데이터가 없을 때

`news.json` 이 아직 없으면 서버는 멈추지 않고, "크롤러를 먼저 실행하라"는 안내를 돌려줍니다.
그럴 때는 프로젝트 맨 위 폴더에서 크롤러를 먼저 실행하세요.

```
py crawler/crawl.py "반도체"
```
