"""판정 집계 도구가 빈 양식과 완결 판정을 구분하는지 확인한다."""

from __future__ import annotations

import unittest

from analyze_review_labels import analyze_rows, report_markdown


class LabelAnalysisTests(unittest.TestCase):
    def test_empty_template_has_no_agreement_claim(self) -> None:
        result = analyze_rows([])
        self.assertEqual(result["filled_rows"], 0)
        self.assertIsNone(result["agreement_rate"])
        self.assertIn("아직 입력된 판정이 없습니다", report_markdown(result))

    def test_complete_four_reviewer_item_counts_exact_agreement(self) -> None:
        # 독립 계산 로직의 단위 테스트용 가상 행이며, 멘티 판정 데이터가 아니다.
        rows = [
            {
                "reviewer_id": reviewer,
                "story_id": "test-story",
                "question_id": "test-Q1",
                "primary_skill": "test-label",
                "needs_revision": "",
            }
            for reviewer in ("R1", "R2", "R3", "R4")
        ]
        result = analyze_rows(rows)
        self.assertEqual(result["complete_question_count"], 1)
        self.assertEqual(result["agreement_count"], 1)
        self.assertEqual(result["agreement_rate"], 1.0)


if __name__ == "__main__":
    unittest.main()
