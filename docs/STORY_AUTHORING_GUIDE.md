# 새 동화 제작·등록 안내

이 문서는 새 동화를 기획하고 검토한 뒤 이야기 탐험대에 등록하는 순서를 설명합니다. 원고와 분기 내용이 준비되지 않았다면 제목만 카탈로그에 `draft`로 남기고, 임의의 생성 원고를 공개 콘텐츠로 채우지 않습니다.

## 제작 순서

1. 사용할 원전과 판본을 확인하고 번역·각색·삽화의 이용 조건을 기록합니다.
2. 어린이용 줄거리와 주요 사건, 등장인물의 목표를 정리합니다.
3. 장면 목록을 만들고 각 장면의 고유 ID와 유형을 정합니다.
4. 어린이가 선택할 사건을 정하고 선택지마다 이동할 장면을 연결합니다.
5. 각 선택 경로가 하나 이상의 결말에 도달하는지 확인합니다. 합류 장면은 여러 장면이 같은 `nextSceneId`를 가리키게 합니다.
6. 장면별 객관식·개방형 질문과 본문 근거 장면을 연결합니다.
7. 장면 이미지의 경로, 대체 텍스트, 임시·승인 상태와 출처를 기록합니다.
8. 교육·저작권 검토를 거쳐 `review` → `approved` → `published` 상태를 반영합니다.
9. Python 검증기를 실행하고, 콘텐츠 검토 체크리스트를 사람이 확인합니다.

## 새 동화 폴더 만들기

`content/stories/` 아래에 소문자 영문과 하이픈으로 된 고유 ID 폴더를 만듭니다. 폴더 이름은 `story.json`의 `id`와 같아야 합니다. 예를 들어 `forest-friends`를 추가할 때는 아래 파일을 둡니다.

```text
content/stories/forest-friends/
  story.json
  questions.json
  assets.json
  source.md
public/images/stories/forest-friends/
  ...장면 이미지...
```

형식은 `content/templates/`의 JSON 샘플과 [STORY_DATA_SCHEMA.md](STORY_DATA_SCHEMA.md)를 참고합니다.

## ID 규칙

- 동화 ID와 폴더 이름은 고유하게 유지합니다. 한 번 공개한 ID는 다른 작품에 재사용하지 않습니다.
- 장면 ID는 해당 동화 안에서 고유하고, 의미가 드러나는 문자열을 사용합니다. 예: `forest-start`, `meet-owl`, `ending-kindness`.
- 질문 ID는 앱 전체에서 고유해야 합니다. 기존 `Q001`~`Q012`는 보존하므로 새 질문은 `forest-friends-Q001`처럼 동화 ID를 접두어로 붙입니다.
- 분기 선택지 ID는 분기 장면 안에서 고유하게 정합니다. 각 선택은 `targetSceneId`로 실제 장면을 가리킵니다.
- ID를 바꾸면 저장된 학습 기록과 질문 기록의 연결이 끊길 수 있으므로 공개 후에는 임의로 바꾸지 않습니다.

## 콘텐츠 상태

`story.json`과 `content/stories/catalog.json`은 같은 상태를 사용해야 합니다.

| 상태 | 사용 목적 | 학습자에게 실행 가능 |
|---|---|---|
| `draft` | 집필 중인 원고 | 아니요 |
| `review` | 교육·저작권 검토 중 | 아니요 |
| `approved` | 검토 승인 완료, 공개 전 | 아니요 |
| `published` | 검토 후 공개된 콘텐츠 | 예 |

카탈로그에 `published`라고 적혀도 이야기 파일이 없거나 상태가 다르면 Python 검증기가 오류를 냅니다. 후보 작품은 제목과 소개만 `draft`로 표시하고, 플레이 가능한 내용은 제공된 원고와 질문을 받은 뒤 작성합니다.

## 질문 배치와 경로 근거

질문은 `sceneId` 장면을 읽은 뒤 제시됩니다. `evidenceSceneIds`에는 질문을 풀 때 이미 읽은 장면을 적습니다. 분기 뒤 특정 갈래에서만 읽는 장면을 다른 갈래의 질문 근거로 지정하지 않습니다. 검증기는 합류 경로의 공통 장면을 계산해 모든 경로에서 읽지 않는 근거 연결을 찾습니다.

객관식은 `multiple_choice`, 개방형은 `open_ended`로 구분합니다. 이야기 선택은 질문 데이터로 넣지 않으며, 정답·오답 또는 점수도 부여하지 않습니다. 결말 장면의 개수는 `story.json`의 `scenes`에서 `type: "ending"`인 노드 수로 자동 계산합니다.

## 검증과 실행

프로젝트 루트에서 다음 명령을 실행합니다.

```powershell
python python\validate_dataset.py
python -m unittest discover -s python -p "test_*.py"
npm run typecheck
npm run build
```

검증기가 성공해도 문항의 교육적 적합성, 사실 관계, 정답의 유일성, 번역·저작권 조건을 모두 증명하는 것은 아닙니다. 공개 전에 [CONTENT_REVIEW_CHECKLIST.md](CONTENT_REVIEW_CHECKLIST.md)를 사람이 확인해야 합니다.
