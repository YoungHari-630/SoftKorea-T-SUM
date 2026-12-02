# SoftKorea T-SUM 개발 스냅샷

유치원생과 초등학교 1~3학년을 위한 한국어 문해력 학습 프로젝트입니다. 아이가 동화 극장의 감독이 되어 읽고, 질문에 답하고, 다음 장면을 선택합니다.

## 현재 개발 상태

Phase 04-1 개발 스냅샷입니다. 프롤로그, 예매소, 종이 인형극, 객관식·개방형 답변, 이야기 분기, 커튼콜과 공연 완료까지 포함합니다. 공개 데모 동화는 《토끼와 거북이》 한 편입니다. OCR, AI 평가, 독립 서버 및 기기 간 기록 동기화는 연결되어 있지 않습니다. 실제 태블릿·펜·마이크와 화면 읽기 도구의 검증은 남아 있습니다. [Phase 04-1 구현 기록](SOFTKOREA_PHASE04_1.md)

## 프로젝트 구조

| 경로 | 역할 |
| --- | --- |
| `1/`–`4/` | 기존 팀 활동 파일 |
| `src/` | React 화면, 이야기·문항 엔진, 브라우저 저장 |
| `content/stories/`, `content/templates/` | 공개용 동화·문항 JSON과 작성 템플릿 |
| `public/images/` | 로컬 삽화. 일부 임시 그림은 이 프로젝트에서 ImageGen으로 생성했다. |
| `python/` | 콘텐츠 검증·익명 결과 분석 등 오프라인 도구 |
| `tests/` | 문항 엔진과 Chrome 통합 검수 |
| `.agents/skills/softkorea-theater-design/` | 프로젝트 디자인 안내 |

## 내려받고 실행하기

Git과 Node.js 24 LTS 기준입니다. Windows PowerShell에서 실행합니다. Python 도구는 Python 3.13 환경에서 검증했습니다.

```powershell
git clone https://github.com/YoungHari-630/SoftKorea-T-SUM.git
cd SoftKorea-T-SUM
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

[극장 열기](http://127.0.0.1:5174/). Windows에서 `실행하기.bat`를 실행하는 방법도 있습니다. 같은 네트워크에서 태블릿으로 확인할 때는 `npm.cmd start`로 실행한 뒤 개발 PC의 네트워크 주소를 직접 사용합니다.

Vite가 프런트엔드를 실행합니다. 별도로 실행할 백엔드 서버나 필수 `.env`는 없습니다. 음성은 브라우저·기기 지원을, 학습 기록은 현재 브라우저 저장소를 사용합니다.

## 빌드와 검증

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r python/requirements.txt
.\.venv\Scripts\python.exe python/validate_dataset.py
.\.venv\Scripts\python.exe -m unittest discover -s python -p 'test_tools.py'
.\.venv\Scripts\python.exe -m unittest discover -s python -p 'test_analyze_review_labels.py'
```

통합 검수는 위 개발 서버를 실행한 상태에서 `node tests/design_lab.browser.mjs`로 실행합니다. Chrome/Chromium 경로가 기본 주소와 다르면 `CHROME_PATH`를, 개발 서버가 기본 주소와 다르면 `DESIGN_LAB_URL`을 설정합니다. 검수용 포스터와 응답은 실제 학습 자료가 아닙니다.

## 브랜치에서 작업하기

기존 팀 규칙의 브랜치와 Pull Request 절차를 따릅니다. 아래 이름은 예시입니다.

```powershell
git switch main
git pull --ff-only origin main
git switch -c yunseo
git status --short
git add -- docs/TEAM_DEVELOPMENT.md
git diff --cached
git commit -m "Update team development guide"
git push -u origin yunseo
```

GitHub에서 변경 브랜치의 Pull Request를 `main`으로 엽니다. GitHub Desktop에서도 이 clone을 **Add Local Repository**로 등록하고, **Fetch origin**, 브랜치 만들기, 변경 파일 검토, **Push origin**과 Pull Request 순으로 작업할 수 있습니다.

## 공개 범위

멘티·내부 검토 자료, 미공개 동화 원고, 실제 학습 기록, AI-Hub 원본과 파생 산출물, 로컬 캡처, QR, 비밀정보, 개발 캐시는 이 스냅샷에 포함하지 않습니다. 내부 자료가 필요한 담당자는 배포 권한을 확인한 뒤 별도 승인된 채널을 이용합니다. Phase 문서의 로컬 캡처 링크는 원본 작업 기록용입니다.

`python/data/sample_session.json`은 테스트를 위해 별도로 작성한 가상 입력입니다. `isDemo:false`는 분석기가 비시연 경로를 처리하는지 확인하는 데 쓰입니다. 사적 초안에 의존하는 `test_validate_review_drafts.py`는 해당 원고와 검수 양식을 별도로 받은 환경에서만 실행합니다. 브라우저 실행과 위 공개용 테스트에는 그 자료가 필요하지 않습니다.
