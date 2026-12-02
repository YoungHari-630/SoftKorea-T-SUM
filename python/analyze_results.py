"""익명 학습 기록을 pandas로 분석해 경로·응답·첫 시도 요약을 만든다."""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / "python" / "data" / "sample_session.json"
DEFAULT_QUESTIONS = ROOT / "content" / "stories"


def read_json(path: Path) -> Any:
    """웹 내보내기 JSON 또는 질문 JSON을 읽는다."""
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def load_question_metadata(path: Path) -> dict[str, dict[str, Any]]:
    """동화별 질문 목록을 모아 분석에 필요한 메타데이터를 만든다."""
    question_files = sorted(path.glob("*/questions.json")) if path.is_dir() else [path]
    metadata: dict[str, dict[str, Any]] = {}
    for question_file in question_files:
        for question in read_json(question_file):
            metadata[question["id"]] = question
    return metadata


def _normalize_question_metadata(questions: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """구형 ID-유형 딕셔너리와 신형 메타데이터를 하나의 형태로 맞춘다."""
    return {
        key: value if isinstance(value, dict) else {"skillType": str(value), "responseType": "multiple_choice"}
        for key, value in questions.items()
    }


def _branch_values(session: dict[str, Any]) -> tuple[list[str], list[str]]:
    choices = session.get("branchHistory")
    if isinstance(choices, list):
        branch_ids = [str(item.get("branchSceneId", "")) for item in choices]
        choice_ids = [str(item.get("choiceId", "")) for item in choices]
        return branch_ids, choice_ids
    legacy_choice = session.get("branchChoice")
    return (["S05"] if legacy_choice else [], [str(legacy_choice)] if legacy_choice else [])


def records_from_json(payload: Any, questions: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """각 v2 세션을 실제로 제시한 질문만큼 행으로 펼친다."""
    sessions = payload if isinstance(payload, list) else [payload]
    rows: list[dict[str, Any]] = []
    for item in sessions:
        session = item.get("session", item)
        answers = session.get("answers") or {}
        open_responses = session.get("openResponses") or {}
        presented = session.get("presentedQuestionIds")
        if not isinstance(presented, list):
            # 1차 프로토타입 파일에는 제시 문항 배열이 없으므로 실제 답변 기록을 사용한다.
            presented = list(dict.fromkeys([*answers.keys(), *open_responses.keys()]))
        branch_scene_ids, branch_choice_ids = _branch_values(session)
        base = {
            "session_id": session.get("sessionId", "익명 세션"),
            "story_id": session.get("storyId"),
            "story_version": session.get("storyVersion"),
            "visited_scene_ids": session.get("visitedSceneIds", []),
            "branch_scene_ids": branch_scene_ids,
            "branch_choice_ids": branch_choice_ids,
            "ending_id": session.get("reachedEndingId") or ("S07-B" if session.get("completed") and session.get("branchChoice") == "B" else "S07-A" if session.get("completed") and session.get("branchChoice") == "A" else None),
            "reading_mode": session.get("readingMode", "미상"),
            "question_level": session.get("questionLevel", "미상"),
            "is_reexploration": bool(session.get("isReexploration", False)),
            "new_ending_found": bool(session.get("newEndingFound", False)),
            "completed": bool(session.get("completed", False)),
            "is_demo": bool(session.get("isDemo", False)),
        }
        for question_id in presented:
            question = questions.get(question_id, {})
            answer = answers.get(question_id) or {}
            open_answer = open_responses.get(question_id) or {}
            response_type = question.get("responseType", "multiple_choice")
            if question_id in open_responses:
                response_type = "open_ended"
            correct_index = question.get("correctAnswerIndex")
            last_selected = answer.get("lastSelectedAnswer", answer.get("selectedAnswer"))
            last_is_correct = last_selected == correct_index if correct_index is not None and last_selected is not None else None
            rows.append({
                **base,
                "question_id": question_id,
                "question_version": question.get("version", question.get("questionVersion")),
                "scene_id": question.get("sceneId"),
                "skill_type": question.get("skillType", "유형 미상"),
                "inference_subtype": question.get("skillSubtype", ""),
                "difficulty": question.get("difficulty", "미상"),
                "response_type": response_type,
                "evidence_scene_ids": question.get("evidenceSceneIds", []),
                "rubric_id": question.get("rubricId"),
                "is_correct": answer.get("isCorrect") if response_type == "multiple_choice" else None,
                "first_is_correct": answer.get("isCorrect") if response_type == "multiple_choice" else None,
                "retry_is_correct": last_is_correct if int(answer.get("attemptCount", 0) or 0) > 1 else None,
                "selected_answer": answer.get("selectedAnswer"),
                "last_selected_answer": last_selected,
                "attempt_count": answer.get("attemptCount", 0),
                "hint_used": bool(answer.get("hintUsed", open_answer.get("hintUsed", False))),
                "open_participated": bool(open_answer.get("completed", False)),
                "response_method": open_answer.get("responseType"),
                "handwriting_ref": open_answer.get("handwritingRef"),
                "handwriting_saved": open_answer.get("handwritingSaved"),
                "ocr_status": open_answer.get("ocrStatus"),
                "ocr_confirmed": open_answer.get("ocrConfirmed"),
                "edit_count": open_answer.get("editCount", 0),
                "speech_confirmed": open_answer.get("speechConfirmed"),
            })
    return rows


CSV_ALIASES = {
    "sessionId": "session_id", "storyId": "story_id", "storyVersion": "story_version",
    "questionId": "question_id", "questionVersion": "question_version", "sceneId": "scene_id",
    "questionType": "skill_type", "skillType": "skill_type", "inferenceSubtype": "inference_subtype",
    "questionLevel": "question_level", "responseType": "response_type", "evidenceSceneIds": "evidence_scene_ids",
    "selectedAnswer": "selected_answer", "lastSelectedAnswer": "last_selected_answer",
    "isCorrect": "is_correct", "firstIsCorrect": "first_is_correct", "retryIsCorrect": "retry_is_correct",
    "attemptCount": "attempt_count", "hintUsed": "hint_used", "readingMode": "reading_mode",
    "isDemo": "is_demo", "visitedSceneIds": "visited_scene_ids", "branchChoice": "branch_choice_ids",
    "branchSceneIds": "branch_scene_ids", "branchChoiceIds": "branch_choice_ids", "endingId": "ending_id",
    "openParticipated": "open_participated", "responseMethod": "response_method",
    "handwritingRef": "handwriting_ref", "ocrStatus": "ocr_status", "ocrConfirmed": "ocr_confirmed",
    "handwritingSaved": "handwriting_saved",
    "newEndingFound": "new_ending_found", "isReexploration": "is_reexploration",
    "questionLevel": "question_level", "rubricId": "rubric_id", "editCount": "edit_count",
    "speechConfirmed": "speech_confirmed", "difficulty": "difficulty",
}


def read_input(path: Path, questions: dict[str, dict[str, Any]]) -> pd.DataFrame:
    """JSON 세션 내보내기나 CSV 응답을 DataFrame으로 읽는다."""
    questions = _normalize_question_metadata(questions)
    if path.suffix.lower() == ".csv":
        frame = pd.read_csv(path)
        frame = frame.rename(columns=CSV_ALIASES)
        if "skill_type" not in frame and "question_id" in frame:
            frame["skill_type"] = frame["question_id"].map({key: value.get("skillType") for key, value in questions.items()})
        if "difficulty" not in frame and "question_id" in frame:
            frame["difficulty"] = frame["question_id"].map({key: value.get("difficulty") for key, value in questions.items()})
        if "response_type" not in frame and "question_id" in frame:
            frame["response_type"] = frame["question_id"].map({key: value.get("responseType") for key, value in questions.items()})
        return frame
    return pd.DataFrame(records_from_json(read_json(path), questions))


def _to_bool(value: Any) -> bool | None:
    """문자열이나 숫자로 된 CSV 참·거짓을 정규화한다."""
    if pd.isna(value) or value == "":
        return None
    if isinstance(value, bool):
        return value
    normalized = str(value).strip().lower()
    if normalized in {"true", "1", "yes", "y", "정답", "참"}:
        return True
    if normalized in {"false", "0", "no", "n", "오답", "거짓"}:
        return False
    return None


def _group_accuracy(frame: pd.DataFrame, column: str) -> dict[str, dict[str, Any]]:
    """유형·단계·동화별로 객관식 첫 응답 정답률을 계산한다."""
    objective = frame.loc[frame["response_type"] == "multiple_choice"]
    grouped: dict[str, dict[str, Any]] = {}
    for key, group in objective.groupby(column, dropna=False):
        answered = group["attempt_count"] > 0
        correct_count = int((group["first_is_correct"] == True).sum())  # noqa: E712
        grouped[str(key)] = {
            "correct": correct_count,
            "total": int(len(group)),
            "answered": int(answered.sum()),
            "accuracy_percent": round(correct_count / len(group) * 100, 1) if len(group) else 0.0,
        }
    return grouped


def analyze(frame: pd.DataFrame, include_demo: bool = False) -> tuple[dict[str, Any], pd.DataFrame]:
    """첫 응답 채점과 재시도·힌트·경로·입력 방식 통계를 계산한다."""
    frame = frame.copy()
    if "skill_type" not in frame and "question_type" in frame:
        frame = frame.rename(columns={"question_type": "skill_type"})
    defaults: dict[str, Any] = {
        "is_demo": False, "attempt_count": 0, "hint_used": False,
        "skill_type": "유형 미상", "difficulty": "미상", "response_type": "multiple_choice",
        "question_id": "문항 미상", "session_id": "익명 세션", "story_id": "이야기 미상",
        "is_reexploration": False, "new_ending_found": False, "open_participated": False,
        "response_method": "방법 미상", "branch_choice_ids": None, "ending_id": None,
        "ocr_status": None, "ocr_confirmed": None, "speech_confirmed": None,
    }
    for column, value in defaults.items():
        if column not in frame:
            frame[column] = value
    if "first_is_correct" not in frame:
        frame["first_is_correct"] = frame["is_correct"] if "is_correct" in frame else None
    if "retry_is_correct" not in frame:
        frame["retry_is_correct"] = None
    for column in ("is_demo", "hint_used", "is_reexploration", "new_ending_found", "open_participated", "first_is_correct", "retry_is_correct"):
        frame[column] = frame[column].map(_to_bool)
    frame["attempt_count"] = pd.to_numeric(frame["attempt_count"], errors="coerce").fillna(0).astype(int)
    demo_rows = int((frame["is_demo"] == True).sum())  # noqa: E712
    if not include_demo:
        frame = frame.loc[frame["is_demo"] != True].copy()  # noqa: E712
    if frame.empty:
        raise ValueError("분석할 실제 학습 기록이 없습니다. 시연 데이터를 포함하려면 --include-demo를 사용하세요.")

    objective = frame.loc[frame["response_type"] == "multiple_choice"].copy()
    answered_mask = objective["attempt_count"] > 0
    correct_count = int((objective["first_is_correct"] == True).sum())  # noqa: E712
    question_count = len(objective)
    retry_rows = objective.loc[objective["attempt_count"] > 1]
    retry_final_known = retry_rows["retry_is_correct"].notna()
    first_retry_correct = int((retry_rows["first_is_correct"] == True).sum())  # noqa: E712
    final_retry_correct = int((retry_rows.loc[retry_final_known, "retry_is_correct"] == True).sum())  # noqa: E712
    improved = int(((retry_rows["first_is_correct"] == False) & (retry_rows["retry_is_correct"] == True)).sum())  # noqa: E712

    wrong = objective.loc[objective["first_is_correct"] == False]  # noqa: E712
    wrong_frequency = wrong.groupby("question_id").size().sort_values(ascending=False)
    hint_groups = {}
    for hint_used, group in objective.groupby("hint_used", dropna=False):
        count = len(group)
        correct = int((group["first_is_correct"] == True).sum())  # noqa: E712
        hint_groups["사용" if hint_used else "미사용"] = {
            "correct": correct, "total": count,
            "accuracy_percent": round(correct / count * 100, 1) if count else 0.0,
        }
    open_rows = frame.loc[frame["response_type"] == "open_ended"]
    methods = open_rows.loc[open_rows["open_participated"] == True, "response_method"].fillna("방법 미상")  # noqa: E712
    branch_distributions: Counter[tuple[str, ...]] = Counter()
    ending_counts: Counter[str] = Counter()
    path_rows = frame.drop_duplicates("session_id")
    for _, row in path_rows.iterrows():
        choices = row.get("branch_choice_ids", [])
        if isinstance(choices, str):
            try:
                choices = json.loads(choices)
            except json.JSONDecodeError:
                choices = [choices]
        branch_scenes = row.get("branch_scene_ids", [])
        if isinstance(branch_scenes, str):
            try:
                branch_scenes = json.loads(branch_scenes)
            except json.JSONDecodeError:
                branch_scenes = [branch_scenes]
        path = tuple(f"{scene_id}:{choice_id}" for scene_id, choice_id in zip(branch_scenes or [], choices or []))
        branch_distributions[path or tuple(choices or [])] += 1
        ending = row.get("ending_id")
        if pd.notna(ending) and ending:
            ending_counts[str(ending)] += 1

    result = {
        "session_count": int(frame["session_id"].nunique()),
        "story_count": int(frame["story_id"].nunique()),
        "question_count": question_count,
        "answered_count": int(answered_mask.sum()),
        "unanswered_count": int((~answered_mask).sum()),
        "correct_count": correct_count,
        "accuracy_percent": round(correct_count / question_count * 100, 1) if question_count else 0.0,
        "by_type": _group_accuracy(frame, "skill_type"),
        "by_difficulty": _group_accuracy(frame, "difficulty"),
        "by_story": _group_accuracy(frame, "story_id"),
        "wrong_questions": wrong[["question_id", "skill_type"]].rename(columns={"skill_type": "question_type"}).to_dict(orient="records"),
        "wrong_frequency_by_question": {str(key): int(value) for key, value in wrong_frequency.items()},
        "wrong_frequency_by_type": {str(key): int(value) for key, value in wrong.groupby("skill_type").size().items()},
        "hint_usage_comparison": hint_groups,
        "hint_used_count": int(objective["hint_used"].sum()),
        "retried_question_count": int(len(retry_rows)),
        "retry_comparison": {
            "retry_rows_with_final_result": int(retry_final_known.sum()),
            "first_correct_in_retried_questions": first_retry_correct,
            "final_correct_in_retried_questions": final_retry_correct,
            "improved_from_wrong_to_correct": improved,
        },
        "open_response": {
            "presented_count": int(len(open_rows)),
            "participated_count": int((open_rows["open_participated"] == True).sum()),  # noqa: E712
            "skipped_count": int((open_rows["open_participated"] != True).sum()),  # noqa: E712
            "response_method_distribution": {str(key): int(value) for key, value in methods.value_counts().items()},
            "speech_confirmed_count": int(open_rows.get("speech_confirmed", pd.Series(dtype=object)).map(_to_bool).fillna(False).sum()),
            "ocr_status_distribution": {str(key): int(value) for key, value in open_rows.get("ocr_status", pd.Series(dtype=object)).dropna().value_counts().items()},
            "ocr_confirmed_count": int(open_rows.get("ocr_confirmed", pd.Series(dtype=object)).map(_to_bool).fillna(False).sum()),
        },
        "exploration": {
            "branch_path_distribution": {" → ".join(path) if path else "분기 없음": count for path, count in branch_distributions.items()},
            "ending_distribution": dict(ending_counts),
            "reexploration_count": int(path_rows["is_reexploration"].fillna(False).sum()),
            "new_ending_found_count": int(path_rows["new_ending_found"].fillna(False).sum()),
        },
        "demo_rows_excluded": 0 if include_demo else demo_rows,
        "comparison_note": "질문 단계·유형별 정답률은 문항 난이도와 근거 차이를 고려해 별도 참고값으로 봅니다. 교육 효과나 실제 문해력을 진단하지 않습니다.",
        "score_rule": "객관식 첫 응답만 정답률에 반영합니다. 미응답은 제시된 객관식 전체의 분모에 포함하며, 개방형 질문과 이야기 분기는 채점하지 않습니다.",
    }
    return result, frame


def main() -> int:
    parser = argparse.ArgumentParser(description="이야기 탐험대 익명 학습 기록 분석 (pandas 사용)")
    parser.add_argument("input", nargs="?", type=Path, default=DEFAULT_INPUT, help="웹앱에서 내보낸 JSON 또는 응답 CSV")
    parser.add_argument("--questions", type=Path, default=DEFAULT_QUESTIONS, help="동화별 질문 JSON 폴더 또는 질문 JSON 파일")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "python" / "output", help="JSON 및 CSV 결과 저장 폴더")
    parser.add_argument("--include-demo", action="store_true", help="시연용 가상 세션도 분석에 포함")
    args = parser.parse_args()
    try:
        question_metadata = load_question_metadata(args.questions)
        # 1차 파일을 분석할 때는 기존 문제은행도 보조 메타데이터로 읽는다.
        legacy_path = ROOT / "src" / "data" / "questions.json"
        if legacy_path.is_file():
            for question in read_json(legacy_path):
                question_metadata.setdefault(question["id"], {
                    "skillType": question.get("type", "유형 미상"),
                    "difficulty": "새싹길",
                    "responseType": "multiple_choice",
                    "correctAnswerIndex": question.get("answerIndex"),
                    "sceneId": question.get("sceneId"),
                })
        frame = read_input(args.input, question_metadata)
        summary, normalized = analyze(frame, include_demo=args.include_demo)
    except (OSError, json.JSONDecodeError, KeyError, ValueError, TypeError, pd.errors.ParserError) as error:
        print(f"분석을 완료하지 못했습니다: {error}", file=sys.stderr)
        return 2

    args.output_dir.mkdir(parents=True, exist_ok=True)
    summary_path = args.output_dir / "analysis_summary.json"
    csv_path = args.output_dir / "normalized_responses.csv"
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    normalized.to_csv(csv_path, index=False, encoding="utf-8-sig")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"결과 저장: {summary_path}")
    print(f"정규화 CSV 저장: {csv_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
