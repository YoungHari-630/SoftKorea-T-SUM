"""익명 문항 라벨 CSV의 분포·일치도·수정 요청을 요약한다."""

from __future__ import annotations

import argparse
import csv
from collections import Counter, defaultdict
from pathlib import Path

REQUIRED_COLUMNS = {
    "reviewer_id", "story_id", "question_id", "primary_skill", "secondary_activity",
    "evidence_directness", "evidence_reason", "confidence", "needs_revision", "revision_reason",
}


def analyze_rows(rows: list[dict[str, str]], minimum_reviewers: int = 4) -> dict:
    """비어 있지 않은 독립 판정만 모아 요약값을 계산한다."""
    by_question: dict[tuple[str, str], list[dict[str, str]]] = defaultdict(list)
    duplicate_rows: list[str] = []
    seen: set[tuple[str, str, str]] = set()
    for row in rows:
        question_id = (row.get("question_id") or "").strip()
        story_id = (row.get("story_id") or "").strip()
        reviewer_id = (row.get("reviewer_id") or "").strip()
        if not question_id or not story_id or not reviewer_id:
            continue
        key = (story_id, question_id, reviewer_id)
        if key in seen:
            duplicate_rows.append(f"{story_id}/{question_id}")
            continue
        seen.add(key)
        if (row.get("primary_skill") or "").strip():
            by_question[(story_id, question_id)].append(row)

    decisions = [row for group in by_question.values() for row in group]
    label_counts = Counter((row.get("primary_skill") or "").strip() for row in decisions)
    complete: list[tuple[tuple[str, str], list[dict[str, str]]]] = []
    for key, group in by_question.items():
        unique_reviewer_count = len({(row.get("reviewer_id") or "").strip() for row in group})
        if unique_reviewer_count >= minimum_reviewers:
            complete.append((key, group))

    agreement_count = 0
    disagreement: dict[str, list[str]] = defaultdict(list)
    for key, group in complete:
        counts = Counter((row.get("primary_skill") or "").strip() for row in group)
        if len(counts) == 1:
            agreement_count += 1
        elif len(counts) == 2 and sorted(counts.values()) == [1, 3]:
            category = "한 명 불일치(3:1)"
            disagreement[category].append(f"{key[0]}/{key[1]}")
        elif len(counts) == 2 and sorted(counts.values()) == [2, 2]:
            category = "두 라벨 양분(2:2)"
            disagreement[category].append(f"{key[0]}/{key[1]}")
        else:
            disagreement["세 가지 이상 라벨 또는 기타 불일치"].append(f"{key[0]}/{key[1]}")

    revision_questions = sorted({
        f"{row.get('story_id', '').strip()}/{row.get('question_id', '').strip()}"
        for row in rows
        if (row.get("needs_revision") or "").strip().lower() in {"예", "yes", "y", "true", "1"}
    })
    total_rows = len(rows)
    filled_rows = len(decisions)
    blank_rows = sum(not (row.get("primary_skill") or "").strip() for row in rows)
    return {
        "total_rows": total_rows,
        "filled_rows": filled_rows,
        "blank_rows": blank_rows,
        "question_count": len(by_question),
        "label_counts": label_counts,
        "complete_question_count": len(complete),
        "agreement_count": agreement_count,
        "agreement_rate": agreement_count / len(complete) if complete else None,
        "disagreement": dict(disagreement),
        "revision_questions": revision_questions,
        "duplicate_rows": sorted(set(duplicate_rows)),
        "minimum_reviewers": minimum_reviewers,
    }


def report_markdown(result: dict) -> str:
    """통계 분모와 빈 입력 상태를 함께 보이는 한국어 보고서를 만든다."""
    lines = [
        "# 독립 문항 라벨 검토 집계",
        "",
        "> 이 보고서는 지정한 CSV의 실제 비어 있지 않은 판정만 집계합니다. 템플릿 값이나 예상값을 판정으로 간주하지 않습니다.",
        "",
        f"- CSV 행: {result['total_rows']}개",
        f"- 주 라벨이 입력된 판정: {result['filled_rows']}개",
        f"- 주 라벨이 비어 있는 행: {result['blank_rows']}개",
        f"- 판정이 한 건 이상 있는 문항: {result['question_count']}개",
        f"- 일치율 계산에 포함된 완결 문항: {result['complete_question_count']}개 "
        f"(문항당 서로 다른 판정자 {result['minimum_reviewers']}명 이상)",
        "",
    ]
    if not result["filled_rows"]:
        lines.extend([
            "아직 입력된 판정이 없습니다. 라벨 분포, 일치율, 불일치 결과를 계산하지 않았습니다.",
            "",
        ])
    else:
        lines.extend(["## 주 라벨 분포", "", "| 라벨 | 판정 수 | 비율 |", "|---|---:|---:|"])
        denominator = result["filled_rows"]
        for label, count in result["label_counts"].most_common():
            lines.append(f"| {label} | {count} | {count / denominator:.1%} |")
        lines.append("")
        if result["agreement_rate"] is None:
            lines.append("완결 문항이 없어 완전 일치율을 계산하지 않았습니다.")
        else:
            lines.append(
                f"완전 일치율: {result['agreement_count']}/{result['complete_question_count']} "
                f"완결 문항 = {result['agreement_rate']:.1%}. 네 명(또는 설정된 최소 인원)이 모두 같은 라벨을 고른 문항 비율입니다."
            )
        lines.extend(["", "## 불일치 유형", ""])
        if result["disagreement"]:
            for category, ids in sorted(result["disagreement"].items()):
                lines.append(f"- {category}: {len(ids)}개 — {', '.join(ids)}")
        else:
            lines.append("- 완결 문항에서 불일치가 기록되지 않았습니다.")
        lines.append("")
    lines.extend(["## 수정 필요 표시", ""])
    lines.append(
        f"- 수정 필요로 표시된 문항: {len(result['revision_questions'])}개"
        + (f" — {', '.join(result['revision_questions'])}" if result["revision_questions"] else "")
    )
    if result["duplicate_rows"]:
        lines.extend(["", "## 중복 입력 경고", "", *[f"- {item}: 동일 판정자의 행이 중복되어 뒤의 중복 행은 집계에서 제외했습니다." for item in result["duplicate_rows"]]])
    lines.extend([
        "",
        "## 계산 기준",
        "",
        "- 주 라벨 분포는 주 라벨을 입력한 판정 행만 분모로 사용합니다.",
        "- 완전 일치율은 문항당 최소 판정 인원이 채워진 문항 중 모든 주 라벨이 같은 비율입니다. 부분 일치 통계나 교육적 타당도 검증을 뜻하지 않습니다.",
        "- 불일치 유형은 문항별 라벨 분포 모양을 단순 요약합니다. 판정자의 숙련도나 문항 품질을 자동 평가하지 않습니다.",
        "",
    ])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="작성된 판정 CSV")
    parser.add_argument("--output", required=True, type=Path, help="집계 Markdown 경로")
    parser.add_argument("--minimum-reviewers", type=int, default=4)
    args = parser.parse_args()
    if args.minimum_reviewers < 1:
        parser.error("--minimum-reviewers는 1 이상이어야 합니다.")
    with args.input.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED_COLUMNS - set(reader.fieldnames or [])
        if missing:
            parser.error(f"CSV 필수 열이 없습니다: {', '.join(sorted(missing))}")
        rows = list(reader)
    result = analyze_rows(rows, args.minimum_reviewers)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(report_markdown(result), encoding="utf-8")
    print(
        f"판정 {result['filled_rows']}건, 입력 문항 {result['question_count']}개, "
        f"완결 문항 {result['complete_question_count']}개"
    )
    print(f"집계 보고서: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
