"""1차 동화 JSON을 버전이 있는 장면 그래프와 질문 데이터로 변환한다."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
LEGACY_SCENES = ROOT / "src" / "data" / "scenes.json"
LEGACY_QUESTIONS = ROOT / "src" / "data" / "questions.json"
STORY_DIR = ROOT / "content" / "stories" / "rabbit-and-turtle"
ASSET_DIR = ROOT / "public" / "images" / "stories" / "rabbit-and-turtle"

CORE_NEXT = {"S01": "S02", "S02": "S03", "S03": "S04", "S04": "S05"}
ILLUSTRATION_LAYOUT = {
    "S01": (245, 440, ""),
    "S02": (280, 450, "start"),
    "S03": (205, 480, "dash"),
    "S04": (365, 440, "sleep"),
    "S05": (365, 440, "question"),
    "S06-A": (465, 370, "flag"),
    "S06-B": (360, 370, "heart"),
    "S07-A": (500, 310, "flag"),
    "S07-B": (380, 320, "heart"),
}


def read_json(path: Path) -> Any:
    """레거시 JSON을 UTF-8로 읽는다."""
    return json.loads(path.read_text(encoding="utf-8"))


def make_svg(scene_id: str, title: str, cue: str) -> str:
    """라이선스 문제 없는 임시 숲 장면 SVG를 만든다."""
    rabbit_x, turtle_x, _ = ILLUSTRATION_LAYOUT[scene_id]
    sleepy = '<text x="380" y="145" fill="#526f64" font-size="32" font-family="sans-serif">z z</text>' if cue == "sleep" else ""
    banner = '<path d="M586 170v160" stroke="#fffaf0" stroke-width="8"/><path d="M592 176h78l-18 19 18 19h-78z" fill="#e9826e"/>' if cue == "flag" else ""
    question = '<circle cx="360" cy="140" r="24" fill="#f2d57e"/><text x="360" y="149" text-anchor="middle" fill="#66593b" font-size="25" font-weight="bold">?</text>' if cue == "question" else ""
    heart = '<path d="M358 164c-38-28-60 17 0 53 60-36 38-81 0-53z" fill="#e98f7c"/>' if cue == "heart" else ""
    dash = '<path d="M160 284h-45m54 18h-35m-8-38h-25" stroke="#fff9eb" stroke-width="6" stroke-linecap="round"/>' if cue == "dash" else ""
    start = '<path d="M339 267v45" stroke="#fffaf0" stroke-width="5"/><path d="M341 270h34l-9 10 9 10h-34z" fill="#e4a65e"/>' if cue == "start" else ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 400" role="img" aria-label="{title}">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#cce9df"/><stop offset="1" stop-color="#f7e9c9"/></linearGradient></defs>
<rect width="720" height="400" rx="28" fill="url(#sky)"/><circle cx="580" cy="78" r="36" fill="#ffd77b"/>
<path d="M0 249Q155 180 315 250T720 235v165H0z" fill="#bdd39d"/><path d="M0 298Q160 235 360 282t360-15v133H0z" fill="#7fa87b"/>
<path d="M24 292q320-70 670-3" fill="none" stroke="#ead9ae" stroke-width="12" stroke-linecap="round" stroke-dasharray="4 18"/>
<g transform="translate(72 125)"><path d="M45 125v85" stroke="#986b4c" stroke-width="19"/><circle cx="45" cy="76" r="68" fill="#719c74"/><circle cx="12" cy="99" r="40" fill="#84ad7b"/><circle cx="80" cy="101" r="38" fill="#638e70"/></g>
<g transform="translate(565 154) scale(.75)"><path d="M45 125v90" stroke="#986b4c" stroke-width="19"/><circle cx="45" cy="76" r="68" fill="#719c74"/><circle cx="12" cy="99" r="40" fill="#84ad7b"/><circle cx="80" cy="101" r="38" fill="#638e70"/></g>
{banner}{question}{heart}{start}
<g transform="translate({rabbit_x} 206)"><ellipse cx="35" cy="90" rx="47" ry="15" fill="#557355" opacity=".2"/><ellipse cx="36" cy="62" rx="39" ry="37" fill="#fffaf0"/><circle cx="18" cy="26" r="29" fill="#fffaf0"/><ellipse cx="8" cy="-4" rx="9" ry="30" fill="#fffaf0" transform="rotate(-12 8 -4)"/><ellipse cx="31" cy="-5" rx="9" ry="29" fill="#fffaf0" transform="rotate(9 31 -5)"/><ellipse cx="8" cy="-4" rx="3.5" ry="19" fill="#f2b1a0"/><ellipse cx="31" cy="-5" rx="3.5" ry="18" fill="#f2b1a0"/><circle cx="10" cy="25" r="3.5" fill="#4b5144"/><circle cx="27" cy="25" r="3.5" fill="#4b5144"/><ellipse cx="18" cy="36" rx="5" ry="4" fill="#e88e80"/><ellipse cx="61" cy="78" rx="13" ry="10" fill="#fffaf0"/></g>
<g transform="translate({turtle_x} 262)"><ellipse cx="45" cy="52" rx="50" ry="13" fill="#557355" opacity=".2"/><ellipse cx="37" cy="26" rx="37" ry="26" fill="#d6a86a" stroke="#8f754b" stroke-width="3"/><path d="M4 24Q38-10 72 24v14H4z" fill="#7ca77b" stroke="#557d61" stroke-width="3"/><path d="M14 25q24-18 48 0M38 3v34M8 34h60" fill="none" stroke="#557d61" stroke-width="2"/><circle cx="80" cy="23" r="19" fill="#8bb58a"/><circle cx="86" cy="18" r="3" fill="#38483a"/><circle cx="5" cy="48" r="9" fill="#8bb58a"/><circle cx="62" cy="48" r="9" fill="#8bb58a"/></g>
{sleepy}{dash}<g fill="#fff4d2"><circle cx="185" cy="328" r="5"/><circle cx="520" cy="340" r="5"/><path d="M117 337q10-18 20 0 10-17 20 0-20 10-40 0z" fill="#f4d17a"/></g></svg>'''


def migrate() -> None:
    """기존 문장과 문항을 보존하고 그래프 메타데이터를 덧붙인다."""
    legacy_scenes = {scene["id"]: scene for scene in read_json(LEGACY_SCENES)}
    legacy_questions = read_json(LEGACY_QUESTIONS)
    STORY_DIR.mkdir(parents=True, exist_ok=True)
    ASSET_DIR.mkdir(parents=True, exist_ok=True)

    scenes: list[dict[str, Any]] = []
    assets: list[dict[str, str]] = []
    scene_ids = ["S01", "S02", "S03", "S04", "S05", "S06-A", "S06-B", "S07-A", "S07-B"]
    for scene_id in scene_ids:
        source_id = "S07" if scene_id.startswith("S07-") else scene_id
        source = legacy_scenes[source_id]
        paragraphs = source["paragraphs"]
        if scene_id == "S07-A":
            paragraphs = source["branchText"]["A"]
        elif scene_id == "S07-B":
            paragraphs = source["branchText"]["B"]

        scene: dict[str, Any] = {
            "id": scene_id,
            "type": "ending" if scene_id.startswith("S07-") else "branch" if scene_id == "S05" else "narration",
            "title": {"S07-A": "끝까지 노력한 거북이", "S07-B": "함께 도착한 두 친구"}.get(scene_id, source["title"]),
            "paragraphs": paragraphs,
            "assetId": scene_id,
        }
        if scene_id in CORE_NEXT:
            scene["nextSceneId"] = CORE_NEXT[scene_id]
        elif scene_id == "S05":
            scene["branch"] = {
                "prompt": "거북이는 어떻게 하면 좋을까요?",
                "choices": [
                    {"id": "keep-going", "label": "토끼를 깨우지 않고 계속 걸어요", "description": "거북이가 자기 힘으로 경주를 마쳐요.", "targetSceneId": "S06-A"},
                    {"id": "wake-friend", "label": "토끼를 깨워 함께 가요", "description": "두 친구가 서로 응원하며 결승선으로 가요.", "targetSceneId": "S06-B"},
                ],
            }
        elif scene_id == "S06-A":
            scene["nextSceneId"] = "S07-A"
        elif scene_id == "S06-B":
            scene["nextSceneId"] = "S07-B"
        elif scene_id == "S07-A":
            scene["endingKind"] = "original"
        elif scene_id == "S07-B":
            scene["endingKind"] = "creative"
        scenes.append(scene)

        cue = ILLUSTRATION_LAYOUT[scene_id][2]
        image_path = f"/images/stories/rabbit-and-turtle/{scene_id.lower().replace('-', '_')}.svg"
        (ASSET_DIR / f"{scene_id.lower().replace('-', '_')}.svg").write_text(make_svg(scene_id, scene["title"], cue), encoding="utf-8")
        assets.append({
            "assetId": scene_id,
            "sceneId": scene_id,
            "imagePath": image_path,
            "altText": f"{scene['title']} 장면을 그린 임시 삽화",
            "assetStatus": "temporary",
            "attribution": "이 프로젝트에서 생성한 임시 벡터 삽화",
            "audioTracks": [],
        })

    story = {
        "id": "rabbit-and-turtle",
        "version": "2.0.0",
        "title": "토끼와 거북이",
        "introduction": "숲속 달리기 시합을 따라 읽고, 거북이의 선택으로 이야기를 이어 가요.",
        "originalSource": "전승 우화 《토끼와 거북이》",
        "adaptationNotes": "현대 출판 번역문을 사용하지 않고 쉬운 문장으로 새로 구성했다. B 결말은 창작 결말이다.",
        "contentStatus": "published",
        "targetGrades": [1, 2, 3],
        "recommendedLevel": "새싹길",
        "estimatedMinutes": 8,
        "startSceneId": "S01",
        "scenes": scenes,
    }

    questions: list[dict[str, Any]] = []
    for source in legacy_questions:
        question = {
            "id": source["id"],
            "questionVersion": "1.0.0",
            "storyId": story["id"],
            "sceneId": source["sceneId"],
            "evidenceSceneIds": [source["sceneId"]],
            "skillType": source["type"],
            "skillSubtype": source["type"],
            "difficulty": "새싹길",
            "responseType": "multiple_choice",
            "prompt": source["prompt"],
            "choices": source["choices"],
            "correctAnswerIndex": source["answerIndex"],
            "explanation": source["explanation"],
            "evidenceText": source["evidence"],
        }
        if source.get("passage"):
            question["passage"] = source["passage"]
        questions.append(question)

    questions.extend([
        {
            "id": "Q010", "questionVersion": "1.0.0", "storyId": story["id"], "sceneId": "S04", "evidenceSceneIds": ["S04"],
            "skillType": "원인·결과 추론", "skillSubtype": "행동의 까닭", "difficulty": "꽃잎길", "responseType": "open_ended",
            "prompt": "토끼는 왜 나무 그늘에서 쉬기로 했을까요? 이야기 속 단서를 찾아 말하거나 써보세요.",
            "feedback": {"acknowledgement": "자신의 생각을 표현했어요.", "evidencePrompt": "토끼가 거북이를 볼 수 없었던 장면을 다시 읽어 보세요.", "followUpPrompt": "토끼는 거북이가 어디쯤 있다고 생각했나요?"},
            "writingHelp": {"keywords": ["거북이", "멀리", "보이지 않다"], "sentenceStarter": "토끼는 거북이가 ___라고 생각해서 쉬었어요.", "freeWritePrompt": "이야기에서 찾은 단서를 자유롭게 적어 보세요."},
        },
        {
            "id": "Q011", "questionVersion": "1.0.0", "storyId": story["id"], "sceneId": "S07-A", "evidenceSceneIds": ["S07-A"],
            "skillType": "생각과 근거 설명", "skillSubtype": "결말 돌아보기", "difficulty": "별빛길", "responseType": "open_ended",
            "prompt": "거북이가 끝까지 경주를 마친 모습에서 어떤 점을 발견했나요? 이야기 속 단서를 들어 설명해 보세요.",
            "feedback": {"acknowledgement": "결말을 읽고 자신의 생각을 정리했어요.", "evidencePrompt": "거북이가 경주를 마칠 때까지 한 행동을 떠올려 보세요.", "followUpPrompt": "그 장면이 왜 기억에 남았나요?"},
            "writingHelp": {"keywords": ["천천히", "포기하지 않다", "끝까지"], "sentenceStarter": "거북이는 ___해서 대단하다고 생각해요.", "freeWritePrompt": "거북이의 선택에 대한 생각과 근거를 적어 보세요."},
        },
        {
            "id": "Q012", "questionVersion": "1.0.0", "storyId": story["id"], "sceneId": "S07-B", "evidenceSceneIds": ["S07-B"],
            "skillType": "생각과 근거 설명", "skillSubtype": "인물 관계 추론", "difficulty": "별빛길", "responseType": "open_ended",
            "prompt": "토끼와 거북이가 함께 결승선에 도착할 수 있었던 까닭은 무엇일까요? 이야기 속 단서를 들어 설명해 보세요.",
            "feedback": {"acknowledgement": "두 친구의 행동을 살펴보고 생각을 표현했어요.", "evidencePrompt": "토끼가 잠에서 깬 뒤 두 친구가 무엇을 했는지 다시 읽어 보세요.", "followUpPrompt": "서로 응원한 일이 결승선에 가는 데 어떻게 도움이 되었나요?"},
            "writingHelp": {"keywords": ["깨우다", "고맙다", "서로 응원하다"], "sentenceStarter": "두 친구는 서로 ___해서 함께 도착했어요.", "freeWritePrompt": "두 친구가 함께한 까닭을 자유롭게 설명해 보세요."},
        },
        {
            "id": "Q013", "questionVersion": "1.0.0", "storyId": story["id"], "sceneId": "S07-A",
            "presentAtSceneIds": ["S07-A", "S07-B"], "requiresEndingIds": ["S07-A", "S07-B"],
            "evidenceSceneIds": ["S07-A", "S07-B"], "skillType": "결말 비교", "skillSubtype": "두 결말의 인물 변화 비교",
            "difficulty": "별빛길", "responseType": "open_ended",
            "prompt": "두 결말에서 토끼와 거북이는 어떻게 달라졌나요? 각 결말에서 단서를 하나씩 찾아 이야기해 보세요.",
            "feedback": {"acknowledgement": "두 결말을 비교하며 자신의 생각을 표현했어요.", "evidencePrompt": "각 결말에서 토끼와 거북이가 한 행동을 다시 살펴보세요.", "followUpPrompt": "두 결말 중 어떤 점이 더 마음에 남았나요? 이유도 말해 보세요."},
            "writingHelp": {"keywords": ["계속 걷다", "함께 응원하다", "달라지다"], "sentenceStarter": "첫 번째 결말에서는 ___, 다른 결말에서는 ___.", "freeWritePrompt": "두 결말의 같은 점과 다른 점을 자유롭게 적어 보세요."},
        },
    ])

    (STORY_DIR / "story.json").write_text(json.dumps(story, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (STORY_DIR / "questions.json").write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (STORY_DIR / "assets.json").write_text(json.dumps(assets, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (STORY_DIR / "source.md").write_text(
        "# 원전 출처 및 각색 기록\n\n"
        "- 원전: 전승 우화 《토끼와 거북이》. 특정 현대 번역본은 사용하지 않았다.\n"
        "- 각색: 이 프로젝트에서 어린이가 읽기 쉬운 문장으로 새로 작성했다. 기존 1차 프로토타입의 9개 객관식 문항 문장과 정답·해설·근거를 유지했다.\n"
        "- 결말: S07-A는 널리 전해지는 우화의 교훈을 따른다. S07-B는 서로 돕는 내용을 담은 창작 결말이다.\n"
        "- 삽화: assets.json 경로의 벡터 그림은 프로젝트용 임시 삽화이며 외부 작품을 복제하지 않았다.\n"
        "- 검토 상태: 데모용 콘텐츠. 실제 수업 게시 전 교육 담당자와 저작권 검토자가 다시 확인한다.\n",
        encoding="utf-8",
    )

    catalog = {"stories": [
        {"id": story["id"], "title": story["title"], "introduction": story["introduction"], "contentStatus": "published", "targetGrades": [1, 2, 3], "estimatedMinutes": 8, "storyPath": "rabbit-and-turtle", "originalSource": story["originalSource"]},
        {"id": "heungbu-and-nolbu", "title": "흥부와 놀부", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [1, 2, 3], "estimatedMinutes": 8},
        {"id": "red-bean-porridge-grandmother", "title": "팥죽 할멈과 호랑이", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [1, 2, 3], "estimatedMinutes": 8},
        {"id": "the-lump-on-the-old-mans-face", "title": "혹부리 영감", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [1, 2, 3], "estimatedMinutes": 8},
        {"id": "puss-in-boots", "title": "장화 신은 고양이", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [1, 2, 3], "estimatedMinutes": 10},
        {"id": "alice-in-wonderland", "title": "이상한 나라의 앨리스", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [2, 3], "estimatedMinutes": 12},
        {"id": "beauty-and-the-beast", "title": "미녀와 야수", "introduction": "새 동화 원고와 질문을 준비하고 있어요.", "contentStatus": "draft", "targetGrades": [2, 3], "estimatedMinutes": 12},
    ]}
    (ROOT / "content" / "stories" / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"기존 문장과 객관식 9개를 {STORY_DIR}에 변환했습니다.")
    print(f"분기 그래프 노드 9개, 결말 2개, 질문 {len(questions)}개, 임시 삽화 {len(assets)}개")


if __name__ == "__main__":
    migrate()
