"""
구글 뉴스 RSS 크롤러.

사용법:
    py crawler/crawl.py "검색어"
    py crawler/crawl.py "검색어" --json   (결과 요약을 JSON 한 줄로도 출력)

실행하면 구글 뉴스 RSS에서 검색어로 뉴스를 가져와
crawler/output/news.json 에 저장합니다.
같은 기사(링크 기준)는 중복 저장하지 않습니다.

저장 위치는 환경변수 NEWS_OUTPUT_FILE 로 바꿀 수 있습니다. (없으면 기본값 사용)
"""

import json
import os
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

# 결과를 저장할 파일 위치.
# 환경변수 NEWS_OUTPUT_FILE 가 있으면 그 경로를, 없으면 이 스크립트 기준 output/news.json 을 쓴다.
OUTPUT_FILE = Path(
    os.environ.get(
        "NEWS_OUTPUT_FILE",
        str(Path(__file__).parent / "output" / "news.json"),
    )
)

# 구글 뉴스 RSS 주소 틀 (한국어/한국 지역 기준)
RSS_URL = (
    "https://news.google.com/rss/search"
    "?q={query}&hl=ko&gl=KR&ceid=KR:ko"
)


def fetch_rss(keyword):
    """검색어로 구글 뉴스 RSS를 요청해서 XML 텍스트를 돌려준다."""
    query = urllib.parse.quote(keyword)
    url = RSS_URL.format(query=query)
    # User-Agent를 넣어야 일부 서버가 정상 응답한다.
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.read()


def parse_items(xml_bytes, keyword):
    """RSS XML에서 기사 목록을 뽑아 딕셔너리 리스트로 돌려준다."""
    root = ET.fromstring(xml_bytes)
    articles = []
    # RSS 구조: rss > channel > item 여러 개
    for item in root.findall("./channel/item"):
        title = item.findtext("title", default="").strip()
        link = item.findtext("link", default="").strip()
        pub_date = item.findtext("pubDate", default="").strip()

        # 출처(언론사)는 <source> 태그에 들어 있다.
        source_el = item.find("source")
        source = source_el.text.strip() if source_el is not None and source_el.text else ""

        # 링크가 없는 항목은 건너뛴다 (중복 판단의 기준이라 필수).
        if not link:
            continue

        articles.append({
            "title": title,
            "link": link,
            "source": source,
            "pubDate": pub_date,
            "keyword": keyword,
        })
    return articles


def load_existing():
    """이미 저장된 news.json을 읽어 온다. 없으면 빈 리스트."""
    if OUTPUT_FILE.exists():
        with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
            try:
                return json.load(f)
            except json.JSONDecodeError:
                # 파일이 비어 있거나 깨졌으면 새로 시작한다.
                return []
    return []


def save(articles):
    """기사 리스트를 news.json에 보기 좋게 저장한다."""
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(articles, f, ensure_ascii=False, indent=2)


def main():
    # "--json" 옵션이 있으면 맨 끝에 결과 요약을 JSON 한 줄로도 출력한다. (서버가 읽기 쉽게)
    args = [a for a in sys.argv[1:] if a != "--json"]
    want_json = "--json" in sys.argv

    # 실행할 때 검색어를 안 넣으면 사용법을 알려주고 종료한다.
    if not args or not args[0].strip():
        print('사용법: py crawler/crawl.py "검색어"')
        print('예시:   py crawler/crawl.py "반도체"')
        if want_json:
            print(json.dumps({"ok": False, "error": "no_keyword"}, ensure_ascii=False))
        sys.exit(1)

    keyword = args[0].strip()
    print(f'"{keyword}" 뉴스를 가져오는 중...')

    xml_bytes = fetch_rss(keyword)
    new_articles = parse_items(xml_bytes, keyword)

    existing = load_existing()
    # 이미 저장된 링크들을 모아 두고 중복을 거른다.
    seen_links = {a.get("link") for a in existing}

    added = 0
    for article in new_articles:
        if article["link"] not in seen_links:
            existing.append(article)
            seen_links.add(article["link"])
            added += 1

    save(existing)

    now = datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S")
    print(f"가져온 기사: {len(new_articles)}개")
    print(f"새로 추가: {added}개 (중복 제외)")
    print(f"전체 저장된 기사: {len(existing)}개")
    print(f"저장 위치: {OUTPUT_FILE}")
    print(f"실행 시각: {now}")

    if want_json:
        # 서버가 파싱할 수 있도록 마지막 줄에 JSON 요약을 출력한다.
        print(json.dumps({
            "ok": True,
            "keyword": keyword,
            "fetched": len(new_articles),
            "added": added,
            "total": len(existing),
        }, ensure_ascii=False))


if __name__ == "__main__":
    main()
