"""검토 전 동화 초안의 분기 트리·근거 문항을 검사하고 경로를 출력한다."""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DRAFT_ROOT = ROOT / "content" / "drafts" / "tsum-second-semester"
REPORT_PATH = ROOT / "docs" / "tsum_review" / "초안_경로_검증.md"


def edges(scene: dict[str, Any]) -> list[str]:
    """장면 데이터에 명시된 다음 장면 ID를 돌려준다."""
    if scene.get("type") == "branch":
        return [choice.get("targetSceneId") for choice in (scene.get("branch") or {}).get("choices", [])]
    if scene.get("type") == "ending":
        return []
    return [scene.get("nextSceneId")]


def enumerate_routes(story: dict[str, Any]) -> list[dict[str, Any]]:
    """모든 완결 경로의 장면·분기 선택을 깊이 우선으로 열거한다."""
    by_id = {scene.get("id"): scene for scene in story.get("scenes", []) if scene.get("id")}
    routes: list[dict[str, Any]] = []

    def visit(scene_id: str, path: list[str], choices: list[str], active: set[str]) -> None:
        if scene_id in active or scene_id not in by_id:
            return
        node = by_id[scene_id]
        next_path = [*path, scene_id]
        next_active = {*active, scene_id}
        if node.get("type") == "ending":
            routes.append({"sceneIds": next_path, "choiceIds": choices, "endingId": scene_id})
            return
        if node.get("type") == "branch":
            for choice in (node.get("branch") or {}).get("choices", []):
                target = choice.get("targetSceneId")
                if target:
                    visit(target, next_path, [*choices, choice.get("id", "")], next_active)
            return
        target = node.get("nextSceneId")
        if target:
            visit(target, next_path, choices, next_active)

    start = story.get("startSceneId")
    if start:
        visit(start, [], [], set())
    return routes


def validate_story(
    story: dict[str, Any],
    questions: list[dict[str, Any]],
    assets: list[dict[str, Any]] | None = None,
    all_question_ids: set[str] | None = None,
) -> tuple[list[str], list[dict[str, Any]]]:
    """단일 초안의 ID, 그래프, 라벨 미노출 문항과 경로별 구성을 검사한다."""
    errors: list[str] = []
    story_id = str(story.get("id", "(story id missing)"))
    scenes = story.get("scenes") if isinstance(story.get("scenes"), list) else []
    scene_ids = [scene.get("id") for scene in scenes]
    scene_map = {scene.get("id"): scene for scene in scenes if scene.get("id")}
    question_ids = [question.get("id") for question in questions]
    spec = story.get("draftReviewSpec") or {}

    def duplicates(values: list[Any]) -> list[Any]:
        return sorted({value for value, count in Counter(values).items() if value and count > 1})

    if duplicates(scene_ids):
        errors.append(f"{story_id}: 장면 ID 중복 {duplicates(scene_ids)}")
    if duplicates(question_ids):
        errors.append(f"{story_id}: 문항 ID 중복 {duplicates(question_ids)}")
    if all_question_ids is not None:
        for question_id in question_ids:
            if question_id in all_question_ids:
                errors.append(f"{story_id}: 프로젝트 검토 초안 전체에서 문항 ID 중복 {question_id}")
            all_question_ids.add(question_id)
    if not scenes:
        return errors + [f"{story_id}: 장면이 없습니다."], []

    start = story.get("startSceneId")
    if start not in scene_map:
        errors.append(f"{story_id}: 시작 장면 {start!r}이 없습니다.")

    incoming: Counter[str] = Counter()
    graph: dict[str, list[str]] = {}
    for item in scenes:
        scene_id = item.get("id", "(ID missing)")
        kind = item.get("type")
        if kind not in {"narration", "branch", "ending"}:
            errors.append(f"{story_id}/{scene_id}: 알 수 없는 장면 유형 {kind!r}")
        if not item.get("title") or not item.get("paragraphs") or not isinstance(item.get("paragraphs"), list):
            errors.append(f"{story_id}/{scene_id}: 제목 또는 본문 문단이 비어 있습니다.")
        targets = [target for target in edges(item) if target]
        graph[scene_id] = targets
        for target in targets:
            if target not in scene_map:
                errors.append(f"{story_id}/{scene_id}: 존재하지 않는 장면 참조 {target!r}")
            else:
                incoming[target] += 1
        if kind == "branch":
            branch = item.get("branch") or {}
            choices = branch.get("choices") or []
            if not branch.get("prompt") or len(choices) != 2:
                errors.append(f"{story_id}/{scene_id}: 분기 질문과 두 선택지가 필요합니다.")
            choice_ids = [choice.get("id") for choice in choices]
            if duplicates(choice_ids):
                errors.append(f"{story_id}/{scene_id}: 선택지 ID 중복 {duplicates(choice_ids)}")
            if not all(choice.get("label") and choice.get("targetSceneId") for choice in choices):
                errors.append(f"{story_id}/{scene_id}: 각 선택지는 문구와 다음 장면이 필요합니다.")
        elif item.get("branch"):
            errors.append(f"{story_id}/{scene_id}: 분기가 아닌 장면에 branch 데이터가 있습니다.")
        if kind == "ending":
            if item.get("nextSceneId") or item.get("branch"):
                errors.append(f"{story_id}/{scene_id}: 결말에서 다음 장면으로 이동할 수 없습니다.")
            if item.get("endingKind") not in {"original", "creative"}:
                errors.append(f"{story_id}/{scene_id}: endingKind는 original 또는 creative여야 합니다.")
        elif kind != "branch" and not item.get("nextSceneId"):
            errors.append(f"{story_id}/{scene_id}: 결말이 아닌 장면은 nextSceneId가 필요합니다.")

    # 깊이 우선 방문으로 사이클을 잡고, 전체 연결 그래프에서 재합류를 금지한다.
    color: dict[str, int] = {}

    def visit_cycle(node_id: str) -> None:
        if node_id not in scene_map:
            return
        if color.get(node_id) == 1:
            errors.append(f"{story_id}: 순환 경로가 있습니다: {node_id}")
            return
        if color.get(node_id) == 2:
            return
        color[node_id] = 1
        for child in graph.get(node_id, []):
            visit_cycle(child)
        color[node_id] = 2

    if start in scene_map:
        visit_cycle(start)
    reachable = set(color)
    missing_reach = sorted(set(scene_map) - reachable)
    if missing_reach:
        errors.append(f"{story_id}: 도달 불가능한 장면 {missing_reach}")
    merges = sorted(scene_id for scene_id, count in incoming.items() if count > 1)
    if merges:
        errors.append(f"{story_id}: 분기 이후 장면 재합류 또는 복수 선행 장면 {merges}")

    route_records = enumerate_routes(story)
    if not route_records:
        errors.append(f"{story_id}: 결말까지 도달하는 경로가 없습니다.")
    endings = [item for item in scenes if item.get("type") == "ending"]
    expected_endings = spec.get("expectedEndingCount")
    if expected_endings is not None and len(endings) != expected_endings:
        errors.append(f"{story_id}: 결말 장면 {len(endings)}개, 예상 {expected_endings}개")
    if len({route["endingId"] for route in route_records}) != len(route_records):
        errors.append(f"{story_id}: 서로 다른 경로가 같은 결말로 합쳐집니다.")
    original_id = spec.get("originalEndingSceneId")
    original_nodes = [item.get("id") for item in endings if item.get("endingKind") == "original"]
    if original_nodes != [original_id]:
        errors.append(f"{story_id}: 원전 대표 결말 표시 {original_nodes}, 지정 결말 {original_id!r}")

    question_map: dict[str, list[dict[str, Any]]] = {}
    for question in questions:
        question_id = question.get("id", "(question id missing)")
        if question.get("storyId") != story_id:
            errors.append(f"{story_id}/{question_id}: storyId 연결이 일치하지 않습니다.")
        if question.get("sceneId") not in scene_map:
            errors.append(f"{story_id}/{question_id}: 존재하지 않는 sceneId {question.get('sceneId')!r}")
            continue
        question_map.setdefault(question["sceneId"], []).append(question)
        evidence_ids = question.get("evidenceSceneIds")
        if not isinstance(evidence_ids, list) or not evidence_ids:
            errors.append(f"{story_id}/{question_id}: evidenceSceneIds가 비어 있습니다.")
        for evidence_id in evidence_ids or []:
            if evidence_id not in scene_map:
                errors.append(f"{story_id}/{question_id}: 존재하지 않는 근거 장면 {evidence_id!r}")
        evidence_text = question.get("evidenceText")
        if not isinstance(evidence_text, str) or not evidence_text.strip():
            errors.append(f"{story_id}/{question_id}: 근거 문장이 없습니다.")
        elif all(evidence_id in scene_map for evidence_id in (evidence_ids or [])):
            source = "\n".join(
                paragraph
                for evidence_id in (evidence_ids or [])
                for paragraph in scene_map[evidence_id].get("paragraphs", [])
            )
            if evidence_text not in source:
                errors.append(f"{story_id}/{question_id}: 근거 문장이 지정 장면 본문과 일치하지 않습니다.")
        if question.get("responseType") == "multiple_choice":
            choices = question.get("choices")
            answer = question.get("correctAnswerIndex")
            if not isinstance(choices, list) or len(choices) != 3:
                errors.append(f"{story_id}/{question_id}: 객관식 선택지는 3개여야 합니다.")
            if not isinstance(answer, int) or isinstance(answer, bool) or not isinstance(choices, list) or not 0 <= answer < len(choices):
                errors.append(f"{story_id}/{question_id}: 정답 인덱스가 선택지 범위 밖입니다.")
            if not question.get("explanation"):
                errors.append(f"{story_id}/{question_id}: 객관식 해설이 없습니다.")
        elif question.get("responseType") == "open_ended":
            if question.get("correctAnswerIndex") is not None or question.get("autoScoring") is not False:
                errors.append(f"{story_id}/{question_id}: 개방형 문항은 정답 인덱스 없이 자동 채점을 꺼야 합니다.")
            if not question.get("sentenceStarter") or not question.get("expectedResponseRange"):
                errors.append(f"{story_id}/{question_id}: 개방형 문항의 중립 도움말 또는 응답 범위가 없습니다.")
        else:
            errors.append(f"{story_id}/{question_id}: 응답 형식이 객관식/개방형이 아닙니다.")
        if question.get("primarySkill") or question.get("skillType") or question.get("skillSubtype"):
            errors.append(f"{story_id}/{question_id}: 독립 라벨링 전 문항에 라벨 필드를 넣지 않습니다.")

    expected_decisions = spec.get("expectedDecisionCount")
    expected_total = spec.get("questionsPerRoute", 8)
    expected_mc = spec.get("multipleChoicePerRoute", 7)
    expected_open = spec.get("openEndedPerRoute", 1)
    for route_index, route in enumerate(route_records, start=1):
        path = route["sceneIds"]
        branch_count = sum(scene_map[item]["type"] == "branch" for item in path)
        if expected_decisions is not None and branch_count != expected_decisions:
            errors.append(f"{story_id}/경로 {route_index}: 선택 횟수 {branch_count}, 예상 {expected_decisions}")
        visited: set[str] = set()
        path_questions: list[dict[str, Any]] = []
        for scene_id in path:
            visited.add(scene_id)
            for question in question_map.get(scene_id, []):
                path_questions.append(question)
                outside = sorted(set(question.get("evidenceSceneIds", [])) - visited)
                if outside:
                    errors.append(f"{story_id}/{question['id']}: 현재 경로에서 아직 읽지 않은 장면을 근거로 참조합니다 {outside}")
        objective = sum(q.get("responseType") == "multiple_choice" for q in path_questions)
        open_count = sum(q.get("responseType") == "open_ended" for q in path_questions)
        if len(path_questions) != expected_total or objective != expected_mc or open_count != expected_open:
            errors.append(
                f"{story_id}/경로 {route_index}({route['endingId']}): 문항 {len(path_questions)}, "
                f"객관식 {objective}, 개방형 {open_count}; 예상 {expected_total}/{expected_mc}/{expected_open}"
            )
        route["questionIds"] = [question.get("id", "") for question in path_questions]

    if assets is not None:
        asset_ids = [asset.get("assetId") for asset in assets]
        if duplicates(asset_ids):
            errors.append(f"{story_id}: assets.json의 assetId 중복 {duplicates(asset_ids)}")
        asset_scenes = [asset.get("sceneId") for asset in assets]
        if set(asset_scenes) != set(scene_ids):
            errors.append(f"{story_id}: assets.json sceneId 집합이 장면과 일치하지 않습니다.")
        for asset in assets:
            if asset.get("assetId") != asset.get("sceneId"):
                errors.append(f"{story_id}: 이미지 자산의 assetId/sceneId가 다릅니다.")
            if asset.get("assetStatus") != "temporary":
                errors.append(f"{story_id}: 그림이 미제작된 초안 자산은 temporary로 표시해야 합니다.")
    return errors, route_records


def load_package(folder: Path) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    """초안 폴더에서 JSON 세 파일을 읽는다."""
    with (folder / "story.json").open("r", encoding="utf-8") as handle:
        story = json.load(handle)
    with (folder / "questions.json").open("r", encoding="utf-8") as handle:
        questions = json.load(handle)
    with (folder / "assets.json").open("r", encoding="utf-8") as handle:
        assets = json.load(handle)
    return story, questions, assets


def render_report(results: list[tuple[dict[str, Any], list[dict[str, Any]], list[str]]]) -> str:
    """검증 상태와 모든 선택 조합을 문서로 출력한다."""
    rows = [
        "# 신규 동화 초안 경로 검증",
        "",
        "> 이 문서는 검토용 drafts 폴더를 대상으로 생성됩니다. 통과는 데이터 구조와 경로 수 검증을 뜻하며, 교육적 적절성 또는 원전 충실성의 전문가 승인을 뜻하지 않습니다.",
        "",
    ]
    all_good = all(not errors for _, _, errors in results)
    rows.extend([f"전체 자동 검사: {'통과' if all_good else '오류 있음'}", ""])
    for story, routes, errors in results:
        question_count = len({question_id for route in routes for question_id in route.get("questionIds", [])})
        rows.extend([f"## {story['title']} ({story['id']})", ""])
        rows.append(f"- 장면 {len(story['scenes'])}개 · 문항 {question_count}개")
        rows.append(f"- 예상 분기 {story['draftReviewSpec']['expectedDecisionCount']}회 · 결말 {story['draftReviewSpec']['expectedEndingCount']}개 · 완결 경로 {len(routes)}개")
        rows.append(f"- 원전 대표 결말 ID: {story['draftReviewSpec']['originalEndingSceneId']}")
        rows.extend(["", "| 경로 | 선택 ID | 방문 장면 순서 | 결말 | 문항 ID |", "|---|---|---|---|---|"])
        for index, route in enumerate(routes, start=1):
            rows.append(
                f"| {index} | {' → '.join(route['choiceIds'])} | {' → '.join(route['sceneIds'])} | "
                f"{route['endingId']} | {', '.join(route.get('questionIds', []))} |"
            )
        if errors:
            rows.extend(["", "### 오류", "", *[f"- {error}" for error in errors]])
        else:
            rows.extend(["", "자동 구조·경로·근거 검증: 통과"])
        rows.append("")
    rows.extend([
        "## 검사 범위와 한계",
        "",
        "- 장면/문항/자산 ID 중복, 끊어진 참조, 순환, 도달 불가, 복수 선행 장면(재합류), 분기 횟수, 서로 다른 결말 수, 경로별 질문 수와 응답 형식, 정답 인덱스, 근거 문장 일치, 근거 장면의 경로 포함을 확인했습니다.",
        "- 사실 정확성, 학년 적합성, 질문 난이도, 정답의 교육적 타당성, 원전 이본 적절성은 교사·멘토 검토가 필요합니다.",
        "- assets.json의 그림 경로는 임시 대체 경로입니다. 그림 파일과 앱용 공개 경로는 아직 준비하지 않았습니다.",
        "",
    ])
    return "\n".join(rows)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--draft-root", type=Path, default=DRAFT_ROOT)
    parser.add_argument("--report", type=Path, default=REPORT_PATH)
    args = parser.parse_args()
    folders = sorted(path for path in args.draft_root.iterdir() if path.is_dir())
    results: list[tuple[dict[str, Any], list[dict[str, Any]], list[str]]] = []
    global_question_ids: set[str] = set()
    for folder in folders:
        try:
            story, questions, assets = load_package(folder)
        except (OSError, json.JSONDecodeError) as error:
            print(f"{folder.name}: 파일 읽기 오류: {error}")
            return 1
        errors, routes = validate_story(story, questions, assets, global_question_ids)
        results.append((story, routes, errors))
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(render_report([
        (story, routes, errors) for story, routes, errors in results
    ]), encoding="utf-8")
    error_count = sum(len(errors) for _, _, errors in results)
    print(f"이야기 {len(results)}편, 경로 {sum(len(routes) for _, routes, _ in results)}개")
    print(f"자동 검사 {'통과' if error_count == 0 else f'실패: 오류 {error_count}건'}")
    for story, routes, errors in results:
        print(f"- {story['title']}: 장면 {len(story['scenes'])}, 문항 {len(json.loads((args.draft_root / story['id'] / 'questions.json').read_text(encoding='utf-8')))}, 경로 {len(routes)}")
        for route in routes:
            print(f"  {'/'.join(route['choiceIds'])} -> {route['endingId']} | {', '.join(route.get('questionIds', []))}")
        for error in errors:
            print(f"  오류: {error}")
    print(f"경로 보고서: {args.report}")
    return 1 if error_count else 0


if __name__ == "__main__":
    raise SystemExit(main())
