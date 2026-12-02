"""데이터로 만든 동화 그래프, 문항, 자산과 카탈로그를 검증한다."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
STORIES_DIR = ROOT / "content" / "stories"
CATALOG_PATH = STORIES_DIR / "catalog.json"
LEGACY_SCENES = ROOT / "src" / "data" / "scenes.json"
LEGACY_QUESTIONS = ROOT / "src" / "data" / "questions.json"
QUESTION_LEVELS = {"새싹길", "꽃잎길", "별빛길"}
CONTENT_STATUSES = {"draft", "review", "approved", "published"}
LITERACY_DOMAINS = {"사실 확인", "어휘·표현", "사건 연결", "추론·예측", "평가·적용"}
STORY_COMPONENTS = {"인물", "배경", "행동", "감정", "인과관계", "결과·해결", "예측"}
QUESTION_REVIEW_STATUSES = {"draft", "review", "approved", "published", "rejected"}
TTS_PREVIEW_TEXT = "안녕하세요. 이야기 탐험대와 함께 동화를 읽어 봐요."


def _decode_cell(value: str) -> Any:
    """CSV 안의 배열·객체·정수를 파이썬 값으로 바꾼다."""
    value = value.strip()
    if not value:
        return None
    if value.startswith(("[", "{")):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    if value.isdigit():
        return int(value)
    return value


def load_records(path: Path) -> list[dict[str, Any]]:
    """JSON 배열이나 CSV 표를 읽어 레코드 목록으로 반환한다."""
    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as file:
            return [{key: _decode_cell(value or "") for key, value in row.items()} for row in csv.DictReader(file)]
    with path.open("r", encoding="utf-8") as file:
        records = json.load(file)
    if not isinstance(records, list):
        raise ValueError(f"{path} 파일은 JSON 배열이어야 합니다.")
    return records


def read_json(path: Path) -> Any:
    """JSON 파일을 읽는다."""
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def _duplicate_errors(kind: str, records: list[dict[str, Any]], key: str = "id") -> list[str]:
    ids = [record.get(key) for record in records if record.get(key)]
    duplicates = sorted({item for item in ids if ids.count(item) > 1})
    return [f"{kind} ID 중복: {', '.join(duplicates)}"] if duplicates else []


def _story_edges(scene: dict[str, Any]) -> list[str]:
    """장면 유형에 따라 이동할 수 있는 다음 노드를 돌려준다."""
    if scene.get("type") == "branch":
        branch = scene.get("branch") or {}
        choices = branch.get("choices") or []
        return [choice.get("targetSceneId") for choice in choices if choice.get("targetSceneId")]
    next_id = scene.get("nextSceneId")
    return [next_id] if next_id else []


def _route_exists_under_conditions(
    start_id: str,
    target_id: str,
    scene_map: dict[str, dict[str, Any]],
    conditions: list[dict[str, Any]],
) -> bool:
    """문항의 분기 조건을 지키며 배치 장면에 도달하는 경로가 있는지 확인한다."""
    allowed = {item.get("branchSceneId"): set(item.get("choiceIds", [])) for item in conditions}
    pending = [(start_id, frozenset())]
    while pending:
        scene_id, visited = pending.pop()
        if scene_id == target_id:
            return set(allowed).issubset(visited)
        if scene_id in visited:
            continue
        scene = scene_map.get(scene_id)
        if not scene:
            continue
        next_visited = visited | {scene_id}
        if scene.get("type") == "branch":
            for choice in (scene.get("branch") or {}).get("choices", []):
                allowed_ids = allowed.get(scene_id)
                if allowed_ids is None or choice.get("id") in allowed_ids:
                    pending.append((choice.get("targetSceneId", ""), next_visited))
        elif scene.get("nextSceneId"):
            pending.append((scene["nextSceneId"], next_visited))
    return False


def _reachable(start_id: str, edges: dict[str, list[str]]) -> set[str]:
    reached: set[str] = set()
    queue = deque([start_id])
    while queue:
        scene_id = queue.popleft()
        if scene_id in reached:
            continue
        reached.add(scene_id)
        queue.extend(edges.get(scene_id, []))
    return reached


def _find_cycles(reachable: set[str], edges: dict[str, list[str]]) -> list[list[str]]:
    """재귀 탐색 색상표로 도달 가능한 순환 경로를 찾는다."""
    state: dict[str, int] = {}
    stack: list[str] = []
    cycles: list[list[str]] = []

    def visit(scene_id: str) -> None:
        state[scene_id] = 1
        stack.append(scene_id)
        for target in edges.get(scene_id, []):
            if target not in reachable:
                continue
            if state.get(target, 0) == 0:
                visit(target)
            elif state.get(target) == 1:
                start = stack.index(target)
                cycle = stack[start:] + [target]
                if cycle not in cycles:
                    cycles.append(cycle)
        stack.pop()
        state[scene_id] = 2

    for scene_id in reachable:
        if state.get(scene_id, 0) == 0:
            visit(scene_id)
    return cycles


def _dominators(start_id: str, reached: set[str], edges: dict[str, list[str]]) -> dict[str, set[str]]:
    """합류 장면에서 질문 근거가 모든 가능한 경로에 있는지 계산한다."""
    predecessors: dict[str, set[str]] = defaultdict(set)
    for source, targets in edges.items():
        for target in targets:
            if target in reached and source in reached:
                predecessors[target].add(source)
    dominators = {scene_id: set(reached) for scene_id in reached}
    dominators[start_id] = {start_id}
    changed = True
    while changed:
        changed = False
        for scene_id in reached:
            if scene_id == start_id:
                continue
            parents = predecessors.get(scene_id, set())
            common = set.intersection(*(dominators[parent] for parent in parents)) if parents else set()
            updated = common | {scene_id}
            if updated != dominators[scene_id]:
                dominators[scene_id] = updated
                changed = True
    return dominators


def _audio_public_file(path_value: Any, public_dir: Path, scene_id: str, field: str, errors: list[str]) -> bool:
    """등록 음원 경로가 public 내부의 실제 오디오 파일인지 검사한다."""
    if not isinstance(path_value, str) or not path_value.startswith("/audio/"):
        errors.append(f"{scene_id}: {field}는 public 기준 /audio/... 경로여야 합니다.")
        return False
    relative = Path(path_value.lstrip("/"))
    if ".." in relative.parts:
        errors.append(f"{scene_id}: {field}에서 public 폴더 밖을 참조할 수 없습니다.")
        return False
    target = public_dir / relative
    try:
        target.resolve().relative_to(public_dir.resolve())
    except ValueError:
        errors.append(f"{scene_id}: {field}가 public 폴더 밖을 가리킵니다.")
        return False
    if target.suffix.lower() not in {".mp3", ".wav"}:
        errors.append(f"{scene_id}: {field}는 MP3 또는 WAV 파일이어야 합니다.")
        return False
    if not target.is_file():
        errors.append(f"{scene_id}: 오디오 파일이 없습니다: {path_value}")
        return False
    return True


def validate_story(
    story: dict[str, Any],
    questions: list[dict[str, Any]],
    assets: list[dict[str, Any]],
    public_dir: Path | None = None,
    catalog_status: str | None = None,
) -> list[str]:
    """하나의 이야기와 연결된 전체 문항·자산을 검사한다."""
    errors: list[str] = []
    public_dir = public_dir or ROOT / "public"
    story_id = story.get("id", "(이야기 ID 없음)")
    scenes = story.get("scenes") if isinstance(story.get("scenes"), list) else []
    scene_ids = [scene.get("id") for scene in scenes]
    scene_map = {scene.get("id"): scene for scene in scenes if scene.get("id")}
    asset_map = {asset.get("assetId"): asset for asset in assets if asset.get("assetId")}
    audio_voice_profiles: dict[str, tuple[str, str, str | None]] = {}

    errors.extend(_duplicate_errors("장면", scenes))
    errors.extend(_duplicate_errors("문항", questions))
    errors.extend(_duplicate_errors("자산", assets, "assetId"))
    for field in ("id", "version", "title", "introduction", "originalSource", "adaptationNotes"):
        if not story.get(field):
            errors.append(f"{story_id}: 이야기 {field} 필드가 필요합니다.")
    if story.get("contentStatus") not in CONTENT_STATUSES:
        errors.append(f"{story_id}: 알 수 없는 콘텐츠 상태 {story.get('contentStatus')!r}입니다.")
    if catalog_status and story.get("contentStatus") != catalog_status:
        errors.append(f"{story_id}: 이야기 상태 {story.get('contentStatus')!r}와 카탈로그 상태 {catalog_status!r}가 다릅니다.")
    if catalog_status == "published" and story.get("contentStatus") != "published":
        errors.append(f"{story_id}: 공개 카탈로그에 미승인 이야기가 등록되어 있습니다.")
    if not scenes:
        return errors + [f"{story_id}: 장면이 없습니다."]

    start_id = story.get("startSceneId")
    if start_id not in scene_map:
        errors.append(f"{story_id}: 시작 장면 {start_id!r}이 없습니다.")
    edges: dict[str, list[str]] = {scene_id: _story_edges(scene) for scene_id, scene in scene_map.items()}
    for scene_id, targets in edges.items():
        for target in targets:
            if target not in scene_map:
                errors.append(f"{scene_id}: 존재하지 않는 다음 장면 {target!r}을 참조합니다.")

    for scene in scenes:
        scene_id = scene.get("id", "(ID 없음)")
        if scene.get("type") not in {"narration", "branch", "ending"}:
            errors.append(f"{scene_id}: 장면 유형은 narration, branch, ending 중 하나여야 합니다.")
        if not scene.get("title") or not isinstance(scene.get("paragraphs"), list) or not scene.get("paragraphs"):
            errors.append(f"{scene_id}: 제목과 본문 문단 목록이 필요합니다.")
        if scene.get("type") == "branch":
            branch = scene.get("branch") or {}
            choices = branch.get("choices") or []
            if not branch.get("prompt") or not choices:
                errors.append(f"{scene_id}: 분기 질문과 선택지가 필요합니다.")
            choice_ids = [choice.get("id") for choice in choices]
            if len(choice_ids) != len(set(choice_ids)):
                errors.append(f"{scene_id}: 분기 선택지 ID가 중복됩니다.")
            for choice in choices:
                if not choice.get("id") or not choice.get("label"):
                    errors.append(f"{scene_id}: 각 분기 선택지에는 고유 ID와 표시 문장이 필요합니다.")
                target_id = choice.get("targetSceneId")
                if not target_id or target_id not in scene_map:
                    errors.append(f"{scene_id}: 선택지 {choice.get('id')!r}의 이동 장면 {target_id!r}이 없습니다.")
        elif scene.get("branch"):
            errors.append(f"{scene_id}: 분기 장면이 아닌데 branch 데이터가 있습니다.")
        if scene.get("type") == "ending" and (scene.get("nextSceneId") or scene.get("branch")):
            errors.append(f"{scene_id}: 결말 장면은 다른 장면으로 이동할 수 없습니다.")
        if scene.get("type") == "ending" and scene.get("endingKind") not in {"original", "creative"}:
            errors.append(f"{scene_id}: 결말은 original 또는 creative로 구분해야 합니다.")

        asset_id = scene.get("assetId")
        asset = asset_map.get(asset_id)
        if not asset:
            errors.append(f"{scene_id}: 연결된 이미지 자산 {asset_id!r}이 assets.json에 없습니다.")
        else:
            if asset.get("sceneId") != scene_id:
                errors.append(f"{scene_id}: 자산 {asset_id!r}의 sceneId가 일치하지 않습니다.")
            if not asset.get("altText"):
                errors.append(f"{scene_id}: 이미지 대체 텍스트가 필요합니다.")
            if asset.get("assetStatus") not in {"temporary", "approved"}:
                errors.append(f"{scene_id}: 이미지 assetStatus는 temporary 또는 approved여야 합니다.")
            image_path = asset.get("imagePath", "")
            if not image_path.startswith("/"):
                errors.append(f"{scene_id}: imagePath는 public 기준의 / 경로여야 합니다.")
            elif not (public_dir / image_path.lstrip("/")).is_file():
                errors.append(f"{scene_id}: 이미지 파일이 없습니다: {image_path}")

            tracks = asset.get("audioTracks", [])
            if not isinstance(tracks, list):
                errors.append(f"{scene_id}: audioTracks는 배열이어야 합니다.")
                tracks = []
            track_ids = [track.get("voiceId") for track in tracks if isinstance(track, dict) and track.get("voiceId")]
            if len(track_ids) != len(set(track_ids)):
                errors.append(f"{scene_id}: 장면 안에서 같은 음성 voiceId가 중복됩니다.")
            expected_hash = hashlib.sha256(
                (f"{scene.get('title', '')}\n" + "\n".join(scene.get("paragraphs", []) if isinstance(scene.get("paragraphs"), list) else [])).encode("utf-8")
            ).hexdigest()
            for track in tracks:
                if not isinstance(track, dict):
                    errors.append(f"{scene_id}: audioTracks 항목은 객체여야 합니다.")
                    continue
                voice_id = track.get("voiceId")
                voice_name = track.get("voiceName")
                provider = track.get("provider")
                audio_format = track.get("format")
                if not all(isinstance(value, str) and value.strip() for value in (voice_id, voice_name, track.get("language"), track.get("audioPath"), track.get("storyVersion"), track.get("sceneTextSha256"))):
                    errors.append(f"{scene_id}: 음원 연결에는 voiceId, voiceName, language, audioPath, storyVersion, sceneTextSha256가 필요합니다.")
                    continue
                if provider not in {"python-open-source", "azure-speech"}:
                    errors.append(f"{scene_id}: 지원하지 않는 음원 provider {provider!r}입니다.")
                if not track.get("language", "").lower().startswith("ko"):
                    errors.append(f"{scene_id}: 동화 음원 language는 ko로 시작해야 합니다.")
                if audio_format not in {"mp3", "wav"}:
                    errors.append(f"{scene_id}: 음원 format은 mp3 또는 wav여야 합니다.")
                elif Path(track["audioPath"]).suffix.lower() != f".{audio_format}":
                    errors.append(f"{scene_id}: audioPath 확장자와 format이 다릅니다.")
                _audio_public_file(track.get("audioPath"), public_dir, scene_id, "audioPath", errors)
                if track.get("storyVersion") != story.get("version"):
                    errors.append(f"{scene_id}: 음원 storyVersion이 현재 이야기 버전과 다릅니다.")
                if not re.fullmatch(r"[a-fA-F0-9]{64}", track.get("sceneTextSha256", "")) or track.get("sceneTextSha256") != expected_hash:
                    errors.append(f"{scene_id}: 장면 문장 해시가 현재 제목·본문과 다릅니다. 음원을 다시 만들어야 합니다.")
                if track.get("status") not in {"draft", "approved"}:
                    errors.append(f"{scene_id}: 음원 status는 draft 또는 approved여야 합니다.")
                if track.get("status") == "approved":
                    if track.get("previewText") != TTS_PREVIEW_TEXT:
                        errors.append(f"{scene_id}: 승인 음원 미리보기 문장은 공통 예시 문장과 같아야 합니다.")
                    _audio_public_file(track.get("previewAudioPath"), public_dir, scene_id, "previewAudioPath", errors)
                elif track.get("previewAudioPath"):
                    _audio_public_file(track.get("previewAudioPath"), public_dir, scene_id, "previewAudioPath", errors)
                if voice_id and isinstance(voice_name, str) and isinstance(provider, str):
                    profile = (voice_name, provider, track.get("previewAudioPath"))
                    previous_profile = audio_voice_profiles.get(voice_id)
                    if previous_profile and previous_profile != profile:
                        errors.append(f"{scene_id}: 같은 voiceId {voice_id!r}의 이름·제공자·미리보기 연결이 다른 장면과 다릅니다.")
                    audio_voice_profiles[voice_id] = profile

    actual_endings = {scene.get("id") for scene in scenes if scene.get("type") == "ending"}
    if not actual_endings:
        errors.append(f"{story_id}: ending 유형의 결말 장면이 하나 이상 필요합니다.")

    reached: set[str] = set()
    dominators: dict[str, set[str]] = {}
    if start_id in scene_map:
        reached = _reachable(start_id, edges)
        unreachable = sorted(set(scene_ids) - reached)
        if unreachable:
            errors.append(f"{story_id}: 시작 장면에서 도달할 수 없는 장면이 있습니다: {', '.join(unreachable)}")
        for cycle in _find_cycles(reached, edges):
            errors.append(f"{story_id}: 의도하지 않은 순환 경로가 있습니다: {' → '.join(cycle)}")
        dominators = _dominators(start_id, reached, edges)

        # 각 선택 경로가 반드시 결말에 닿는지 확인하고, 끝나지 않는 경로를 알려준다.
        memo: dict[str, bool] = {}
        def reaches_ending(scene_id: str, visiting: set[str] | None = None) -> bool:
            if scene_id in memo:
                return memo[scene_id]
            visiting = visiting or set()
            if scene_id in visiting:
                return False
            scene = scene_map.get(scene_id)
            if not scene:
                return False
            if scene.get("type") == "ending":
                memo[scene_id] = True
                return True
            children = edges.get(scene_id, [])
            if not children:
                memo[scene_id] = False
                return False
            next_visiting = visiting | {scene_id}
            result = all(reaches_ending(child, next_visiting) for child in children)
            memo[scene_id] = result
            return result

        for scene_id in reached:
            if scene_map[scene_id].get("type") != "ending" and not reaches_ending(scene_id):
                errors.append(f"{scene_id}: 이 장면에서 끝까지 따라가도 결말에 도달하지 않는 경로가 있습니다.")
        unreachable_endings = sorted(ending_id for ending_id in actual_endings if ending_id not in reached)
        if unreachable_endings:
            errors.append(f"{story_id}: 도달할 수 없는 결말이 있습니다: {', '.join(unreachable_endings)}")

    question_map = {question.get("id"): question for question in questions if question.get("id")}
    for question in questions:
        question_id = question.get("id", "(문항 ID 없음)")
        for required in ("questionVersion", "skillType", "skillSubtype", "prompt"):
            if not question.get(required):
                errors.append(f"{question_id}: 질문 {required} 필드가 필요합니다.")
        if question.get("storyId") != story_id:
            errors.append(f"{question_id}: storyId가 {story_id!r}와 일치하지 않습니다.")
        # 새 문제은행 메타데이터가 있는 문항만 추가 검사해 기존 JSON 호환을 지킨다.
        if "questionId" in question:
            if question.get("questionId") != question_id:
                errors.append(f"{question_id}: questionId와 기존 id가 같아야 합니다.")
            for field in ("conceptId", "variantGroupId", "storyVersion", "generationSource"):
                if not isinstance(question.get(field), str) or not question[field].strip():
                    errors.append(f"{question_id}: 문제은행 {field} 값이 필요합니다.")
            if question.get("storyVersion") and question.get("storyVersion") != story.get("version"):
                errors.append(f"{question_id}: storyVersion이 현재 이야기 버전과 다릅니다.")
            review_status = question.get("reviewStatus")
            if review_status not in QUESTION_REVIEW_STATUSES:
                errors.append(f"{question_id}: reviewStatus 값이 올바르지 않습니다.")
            metadata_status = question.get("metadataReviewStatus")
            if metadata_status not in {"review", "approved"}:
                errors.append(f"{question_id}: metadataReviewStatus는 review 또는 approved여야 합니다.")
            primary = question.get("primaryAssessmentArea")
            if primary is not None and primary not in LITERACY_DOMAINS:
                errors.append(f"{question_id}: 알 수 없는 주 평가 영역 {primary!r}입니다.")
            supplementary = question.get("supplementaryAssessmentAreas", [])
            if not isinstance(supplementary, list) or any(item not in LITERACY_DOMAINS for item in supplementary):
                errors.append(f"{question_id}: 보조 평가 영역 값이 올바르지 않습니다.")
            components = question.get("storyComponents", [])
            if not isinstance(components, list) or any(item not in STORY_COMPONENTS for item in components):
                errors.append(f"{question_id}: 이야기 구성 요소 값이 올바르지 않습니다.")
            evidence_type = question.get("evidenceType")
            if evidence_type is not None and evidence_type not in {"명시적", "함축적"}:
                errors.append(f"{question_id}: evidenceType은 명시적 또는 함축적이어야 합니다.")
            accepted_answers = question.get("acceptedAnswers", [])
            if not isinstance(accepted_answers, list) or any(not isinstance(answer, str) for answer in accepted_answers):
                errors.append(f"{question_id}: acceptedAnswers는 문자열 배열이어야 합니다.")
            legacy_publication = review_status == "published" and question.get("generationSource") == "기존 공개 문항" and metadata_status == "review"
            if review_status in {"approved", "published"} and not legacy_publication and (not primary or not components or not evidence_type or metadata_status != "approved"):
                errors.append(f"{question_id}: 승인·공개 문항은 주 평가 영역, 이야기 구성 요소, 근거 유형과 승인된 분류 검수가 필요합니다.")
            conditions = question.get("branchConditions", [])
            if not isinstance(conditions, list):
                errors.append(f"{question_id}: branchConditions는 배열이어야 합니다.")
                conditions = []
            condition_map: dict[str, set[str]] = {}
            for condition in conditions:
                if not isinstance(condition, dict):
                    errors.append(f"{question_id}: 분기 조건은 객체여야 합니다.")
                    continue
                branch_id = condition.get("branchSceneId")
                branch_scene = scene_map.get(branch_id)
                valid_choices = {choice.get("id") for choice in (branch_scene or {}).get("branch", {}).get("choices", [])}
                choice_ids = condition.get("choiceIds")
                if not branch_scene or branch_scene.get("type") != "branch":
                    errors.append(f"{question_id}: 분기 조건 장면 {branch_id!r}이 분기 장면이 아닙니다.")
                if not isinstance(choice_ids, list) or not choice_ids or any(choice_id not in valid_choices for choice_id in choice_ids):
                    errors.append(f"{question_id}: 분기 조건에서 존재하지 않는 선택지를 참조합니다.")
                    continue
                selected = set(choice_ids)
                if branch_id in condition_map and not condition_map[branch_id].intersection(selected):
                    errors.append(f"{question_id}: 같은 분기 장면에 서로 모순되는 조건이 있습니다.")
                condition_map[branch_id] = condition_map.get(branch_id, selected).intersection(selected)
        scene_id = question.get("sceneId")
        if scene_id not in scene_map:
            errors.append(f"{question_id}: 존재하지 않는 장면 {scene_id!r}에 연결되어 있습니다.")
        placements = question.get("presentAtSceneIds") or [scene_id]
        if not isinstance(placements, list) or not placements:
            errors.append(f"{question_id}: presentAtSceneIds는 하나 이상의 질문 제시 장면을 지정해야 합니다.")
            placements = [scene_id]
        for placement_id in placements:
            if placement_id not in scene_map:
                errors.append(f"{question_id}: 존재하지 않는 질문 제시 장면 {placement_id!r}을 참조합니다.")
            elif question.get("questionId") and conditions and not _route_exists_under_conditions(start_id, placement_id, scene_map, conditions):
                errors.append(f"{question_id}: 분기 조건과 질문 제시 장면 {placement_id!r}에 함께 도달할 수 없습니다.")
        required_endings = question.get("requiresEndingIds") or []
        if required_endings:
            if len(required_endings) < 2 or len(required_endings) != len(set(required_endings)):
                errors.append(f"{question_id}: 결말 비교 질문은 서로 다른 결말 ID를 두 개 이상 요구해야 합니다.")
            if not set(required_endings).issubset(actual_endings):
                errors.append(f"{question_id}: requiresEndingIds에는 실제 결말 장면만 지정해야 합니다.")
            if not set(required_endings).issubset(set(question.get("evidenceSceneIds") or [])):
                errors.append(f"{question_id}: 비교에 필요한 결말을 evidenceSceneIds에도 포함해야 합니다.")
            if not set(placements).issubset(actual_endings):
                errors.append(f"{question_id}: 결말 비교 질문은 결말 장면에만 배치해야 합니다.")
        if question.get("difficulty") not in QUESTION_LEVELS:
            errors.append(f"{question_id}: 알 수 없는 질문 단계 {question.get('difficulty')!r}입니다.")
        evidence_ids = question.get("evidenceSceneIds")
        if not isinstance(evidence_ids, list) or not evidence_ids:
            errors.append(f"{question_id}: evidenceSceneIds에 본문 근거 장면을 지정해야 합니다.")
            evidence_ids = []
        for evidence_id in evidence_ids:
            if evidence_id not in scene_map:
                errors.append(f"{question_id}: 존재하지 않는 근거 장면 {evidence_id!r}을 참조합니다.")
            elif evidence_id not in required_endings:
                for placement_id in placements:
                    if placement_id in dominators and evidence_id not in dominators.get(placement_id, set()):
                        errors.append(f"{question_id}: 근거 장면 {evidence_id!r}은 {placement_id!r}에 도달하는 모든 경로에서 읽히지 않습니다.")
        if question.get("responseType") == "multiple_choice":
            choices = question.get("choices")
            answer_index = question.get("correctAnswerIndex")
            if not isinstance(choices, list) or len(choices) < 2 or any(not choice for choice in choices):
                errors.append(f"{question_id}: 객관식 선택지는 빈 항목 없이 2개 이상이어야 합니다.")
            if not isinstance(answer_index, int) or isinstance(answer_index, bool) or not isinstance(choices, list) or not 0 <= answer_index < len(choices):
                errors.append(f"{question_id}: correctAnswerIndex가 선택지 범위를 벗어났습니다.")
            if not question.get("explanation"):
                errors.append(f"{question_id}: 객관식 해설이 필요합니다.")
            # evidenceText는 편집자가 고른 인용 또는 바꾸어 쓴 단서일 수 있어
            # 문장 일치 여부를 기계적으로 판정하지 않는다. 장면 연결은 위에서 확인하고,
            # 실제 내용의 타당성은 CONTENT_REVIEW_CHECKLIST.md에서 사람이 검토한다.
        elif question.get("responseType") == "open_ended":
            if "correctAnswerIndex" in question or "choices" in question:
                errors.append(f"{question_id}: 개방형 질문에 객관식 정답이나 선택지를 두지 않습니다.")
            feedback = question.get("feedback") or {}
            if not feedback.get("acknowledgement") or not feedback.get("evidencePrompt"):
                errors.append(f"{question_id}: 개방형 질문에는 미리 준비한 인정·본문 단서 피드백이 필요합니다.")
        else:
            errors.append(f"{question_id}: responseType은 multiple_choice 또는 open_ended여야 합니다.")

    return errors


def validate_legacy(scenes: list[dict[str, Any]], questions: list[dict[str, Any]]) -> list[str]:
    """기존 1차 프로토타입의 원본 JSON도 보존 확인 차원에서 검사한다."""
    errors: list[str] = []
    errors.extend(_duplicate_errors("기존 장면", scenes))
    errors.extend(_duplicate_errors("기존 문항", questions))
    scene_map = {scene.get("id"): scene for scene in scenes if scene.get("id")}
    for scene in scenes:
        scene_id = scene.get("id", "(ID 없음)")
        if not scene.get("title") or not scene.get("paragraphs"):
            errors.append(f"{scene_id}: 제목과 본문 문단이 필요합니다.")
    for question in questions:
        question_id = question.get("id", "(문항 ID 없음)")
        if question.get("sceneId") not in scene_map:
            errors.append(f"{question_id}: 존재하지 않는 장면 {question.get('sceneId')!r}을 참조합니다.")
        choices = question.get("choices")
        answer_index = question.get("answerIndex")
        if not isinstance(choices, list) or len(choices) < 2:
            errors.append(f"{question_id}: 객관식 선택지는 2개 이상이어야 합니다.")
        if not isinstance(answer_index, int) or isinstance(answer_index, bool) or not isinstance(choices, list) or not 0 <= answer_index < len(choices):
            errors.append(f"{question_id}: answerIndex가 선택지 범위를 벗어났습니다.")
        for required in ("prompt", "explanation", "evidence"):
            if not question.get(required):
                errors.append(f"{question_id}: {required} 필드가 필요합니다.")
    return errors


def validate(scenes: list[dict[str, Any]], questions: list[dict[str, Any]]) -> list[str]:
    """기존 Python 테스트와 도구를 위한 호환 함수."""
    return validate_legacy(scenes, questions)


def validate_catalog(catalog: dict[str, Any], story_files: dict[str, dict[str, Any]]) -> list[str]:
    """카탈로그 게시 상태와 실제 이야기 파일의 공개 상태가 맞는지 검사한다."""
    errors: list[str] = []
    entries = catalog.get("stories") if isinstance(catalog.get("stories"), list) else []
    errors.extend(_duplicate_errors("카탈로그 이야기", entries))
    catalog_map = {entry.get("id"): entry for entry in entries if entry.get("id")}
    for entry in entries:
        story_id = entry.get("id", "(ID 없음)")
        if entry.get("contentStatus") not in CONTENT_STATUSES:
            errors.append(f"{story_id}: 카탈로그 콘텐츠 상태가 올바르지 않습니다.")
        if entry.get("contentStatus") == "published" and story_id not in story_files:
            errors.append(f"{story_id}: 공개된 카탈로그 항목에 story.json이 없습니다.")
        if story_id in story_files and entry.get("contentStatus") != story_files[story_id].get("contentStatus"):
            errors.append(f"{story_id}: 카탈로그와 story.json의 콘텐츠 상태가 일치하지 않습니다.")
    for story_id, story in story_files.items():
        if story.get("contentStatus") == "published" and catalog_map.get(story_id, {}).get("contentStatus") != "published":
            errors.append(f"{story_id}: 공개 상태 이야기인데 카탈로그에는 공개된 항목이 없습니다.")
    return errors


def validate_project(stories_dir: Path = STORIES_DIR) -> tuple[list[str], list[dict[str, Any]]]:
    """등록된 모든 이야기를 확인하고 공개 콘텐츠 통계를 반환한다."""
    errors: list[str] = []
    validated_questions: list[dict[str, Any]] = []
    story_files: dict[str, dict[str, Any]] = {}
    catalog_path = stories_dir / "catalog.json"
    catalog = read_json(catalog_path)
    for story_path in sorted(stories_dir.glob("*/story.json")):
        story = read_json(story_path)
        story_id = story.get("id", story_path.parent.name)
        if story_id != story_path.parent.name:
            errors.append(f"[{story_id}] 이야기 ID와 폴더 이름이 같아야 합니다: {story_path.parent.name}")
        story_files[story_id] = story
        questions_path = story_path.with_name("questions.json")
        question_bank_path = story_path.with_name("question-bank.json")
        assets_path = story_path.with_name("assets.json")
        questions = read_json(questions_path) if questions_path.is_file() else []
        bank_questions = read_json(question_bank_path) if question_bank_path.is_file() else []
        if not isinstance(bank_questions, list):
            errors.append(f"[{story_id}] question-bank.json은 문항 객체 배열이어야 합니다.")
            bank_questions = []
        questions = [*questions, *bank_questions]
        assets = read_json(assets_path) if assets_path.is_file() else []
        catalog_status = next((entry.get("contentStatus") for entry in catalog.get("stories", []) if entry.get("id") == story_id), None)
        story_errors = validate_story(story, questions, assets, ROOT / "public", catalog_status)
        errors.extend(f"[{story_id}] {error}" for error in story_errors)
        catalog_entry = next((entry for entry in catalog.get("stories", []) if entry.get("id") == story_id), None)
        if catalog_entry and catalog_entry.get("storyPath") and catalog_entry["storyPath"] != story_path.parent.name:
            errors.append(f"[{story_id}] 카탈로그 storyPath가 이야기 폴더와 다릅니다.")
        validated_questions.extend(questions)
    errors.extend(validate_catalog(catalog, story_files))
    all_question_ids = [question.get("id") for question in validated_questions if question.get("id")]
    duplicate_question_ids = sorted({question_id for question_id in all_question_ids if all_question_ids.count(question_id) > 1})
    if duplicate_question_ids:
        errors.append(f"전체 이야기 사이 문항 ID 중복: {', '.join(duplicate_question_ids)}")
    if LEGACY_SCENES.is_file() and LEGACY_QUESTIONS.is_file():
        errors.extend(f"[기존 원본] {error}" for error in validate_legacy(load_records(LEGACY_SCENES), load_records(LEGACY_QUESTIONS)))
    return errors, validated_questions


def main() -> int:
    parser = argparse.ArgumentParser(description="이야기 탐험대 콘텐츠 데이터 검증")
    parser.add_argument("--story-dir", type=Path, default=STORIES_DIR, help="이야기별 JSON이 들어 있는 폴더")
    parser.add_argument("--scenes", type=Path, help="기존 구조의 장면 JSON 또는 CSV를 따로 검사")
    parser.add_argument("--questions", type=Path, help="기존 구조의 문항 JSON 또는 CSV를 따로 검사")
    parser.add_argument("--output", type=Path, help="검증 통과 시 연결 문항 JSON 저장 경로")
    args = parser.parse_args()
    try:
        if args.scenes or args.questions:
            if not args.scenes or not args.questions:
                parser.error("--scenes와 --questions는 함께 지정해야 합니다.")
            legacy_scenes = load_records(args.scenes)
            legacy_questions = load_records(args.questions)
            errors = validate_legacy(legacy_scenes, legacy_questions)
            validated_questions = legacy_questions
            counts = f"기존 장면 {len(legacy_scenes)}개, 기존 문항 {len(legacy_questions)}개"
        else:
            errors, validated_questions = validate_project(args.story_dir)
            story_count = len(list(args.story_dir.glob("*/story.json")))
            counts = f"이야기 {story_count}개, 문항 {len(validated_questions)}개"
    except (OSError, json.JSONDecodeError, ValueError, TypeError) as error:
        print(f"데이터를 읽지 못했습니다: {error}", file=sys.stderr)
        return 2

    if errors:
        print("데이터 검증에 실패했습니다:")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"검증 통과: {counts}")
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(validated_questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"검증된 문항 JSON 저장: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
