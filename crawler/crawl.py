"""
구글 뉴스 RSS 크롤러.

사용법:
    py crawler/crawl.py "검색어"

실행하면 구글 뉴스 RSS에서 검색어로 뉴스를 가져와
crawler/output/news.json 에 저장합니다.
같은 기사(링크 기준)는 중복 저장하지 않습니다.
"""

import json
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

# 결과를 저장할 파일 위치 (이 스크립트 기준으로 output/news.json)
OUTPUT_FILE = Path(__file__).parent / "output" / "news.json"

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
    # 실행할 때 검색어를 안 넣으면 사용법을 알려주고 종료한다.
    if len(sys.argv) < 2 or not sys.argv[1].strip():
        print('사용법: py crawler/crawl.py "검색어"')
        print('예시:   py crawler/crawl.py "반도체"')
        sys.exit(1)

    keyword = sys.argv[1].strip()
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


if __name__ == "__main__":
    main()
