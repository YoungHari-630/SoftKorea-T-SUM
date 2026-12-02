"""검토용 초안 그래프 검사기의 정상·오류 사례를 확인한다."""

from __future__ import annotations

import copy
import unittest

from validate_review_drafts import DRAFT_ROOT, enumerate_routes, load_package, validate_story


class DraftValidationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.packages = []
        for folder in sorted(path for path in DRAFT_ROOT.iterdir() if path.is_dir()):
            cls.packages.append(load_package(folder))

    def test_all_authored_drafts_pass(self) -> None:
        ids: set[str] = set()
        for story, questions, assets in self.packages:
            with self.subTest(story=story["id"]):
                errors, _ = validate_story(story, questions, assets, ids)
                self.assertEqual(errors, [])

    def test_route_and_ending_counts_are_complete(self) -> None:
        expected = {
            "heungbu-nolbu-draft": (4, 2, 18),
            "humpback-old-man-draft": (4, 2, 18),
            "patjuk-granny-tiger-draft": (8, 3, 33),
        }
        for story, questions, _assets in self.packages:
            routes = enumerate_routes(story)
            route_count, decisions, question_count = expected[story["id"]]
            self.assertEqual(len(routes), route_count)
            self.assertEqual(story["draftReviewSpec"]["expectedDecisionCount"], decisions)
            self.assertEqual(len(questions), question_count)
            self.assertEqual(len({route["endingId"] for route in routes}), route_count)

    def test_merge_is_rejected(self) -> None:
        story, questions, assets = next(item for item in self.packages if item[0]["id"] == "heungbu-nolbu-draft")
        broken = copy.deepcopy(story)
        branch_node = next(item for item in broken["scenes"] if item["id"] == "HN-B2A")
        branch_node["branch"]["choices"][1]["targetSceneId"] = branch_node["branch"]["choices"][0]["targetSceneId"]
        errors, _ = validate_story(broken, questions, assets)
        self.assertTrue(any("재합류" in error or "결말 장면" in error for error in errors))

    def test_question_with_other_branch_evidence_is_rejected(self) -> None:
        story, questions, assets = next(item for item in self.packages if item[0]["id"] == "heungbu-nolbu-draft")
        broken_questions = copy.deepcopy(questions)
        target = next(item for item in broken_questions if item["id"] == "HNB-Q11")
        target["evidenceSceneIds"] = ["HN-P2AB"]
        errors, _ = validate_story(story, broken_questions, assets)
        self.assertTrue(any("근거 문장" in error or "방문하지 않은 장면" in error for error in errors))

    def test_invalid_answer_index_is_rejected(self) -> None:
        story, questions, assets = self.packages[0]
        broken_questions = copy.deepcopy(questions)
        next(item for item in broken_questions if item["responseType"] == "multiple_choice")["correctAnswerIndex"] = 3
        errors, _ = validate_story(story, broken_questions, assets)
        self.assertTrue(any("정답 인덱스" in error for error in errors))

    def test_missing_question_is_rejected(self) -> None:
        story, questions, assets = self.packages[0]
        errors, _ = validate_story(story, questions[:-1], assets)
        self.assertTrue(any("문항" in error and "예상" in error for error in errors))

    def test_mentee_files_do_not_contain_answer_keys_or_source_labels(self) -> None:
        review_root = DRAFT_ROOT.parents[2] / "docs" / "tsum_review"
        files = [
            review_root / "rabbit_and_turtle_mentee_questions.md",
            *(folder / "mentee_questions.md" for folder in sorted(DRAFT_ROOT.iterdir()) if folder.is_dir()),
        ]
        for path in files:
            with self.subTest(path=path.name):
                content = path.read_text(encoding="utf-8")
                self.assertNotIn("- 정답:", content)
                self.assertNotIn("skillType", content)
                self.assertNotIn("skillSubtype", content)


if __name__ == "__main__":
    unittest.main()
