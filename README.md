# reverse-planning-prototype

역기획 프로젝트의 프로토타입 코드를 담는 저장소입니다. 웹 화면은 JavaScript, 데이터·자동화는 Python으로 작성합니다.

## 시작하기

### JavaScript

Node.js 20.19 이상이 필요합니다.

```bash
npm install
```

### Python

Python 3.10 이상, pip 25.1 이상이 필요합니다. 가상환경을 만들어 활성화한 뒤 실행하세요.

```bash
cd python
python -m pip install --upgrade pip
python -m pip install --group dev
```

## 명령

| 용도 | JavaScript (최상위 폴더) | Python (`python/` 폴더) |
| --- | --- | --- |
| 테스트 | `npm test` | `pytest` |
| 린트 | `npm run lint` | `ruff check .` |

## 구조

- `src/`, `test/`: JavaScript 소스와 테스트
- `python/`: Python 소스와 테스트
- `.github/workflows/ci.yml`: main 푸시와 PR 때 린트·테스트 자동 실행

## 주의

공개 저장소입니다. 개인정보, 회사 재무자료, API 키는 올리지 마세요.
