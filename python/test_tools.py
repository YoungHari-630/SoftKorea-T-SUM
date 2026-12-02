"""이야기 그래프 검증과 익명 응답 분석의 핵심 규칙을 확인한다."""

import json
import hashlib
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

PYTHON_DIR = Path(__file__).resolve().parent
ROOT = PYTHON_DIR.parent
sys.path.insert(0, str(PYTHON_DIR))

from analyze_results import analyze, load_question_metadata, read_input, records_from_json  # noqa: E402
from prepare_tts_manifest import PREVIEW_TEXT, create_manifest  # noqa: E402
from validate_dataset import load_records, validate, validate_project, validate_story  # noqa: E402


class DatasetValidationTests(unittest.TestCase):
    """마이그레이션 원본, 여러 갈림길, 도달성, 문항 근거와 자산을 검사한다."""

    def test_project_dataset_and_draft_catalog_are_valid(self):
        errors, questions = validate_project()
        self.assertEqual(errors, [])
        self.assertEqual(len(questions), 13)

    def test_migration_preserves_all_nine_legacy_objective_questions(self):
        old_questions = load_records(ROOT / "src" / "data" / "questions.json")
        new_questions = load_records(ROOT / "content" / "stories" / "rabbit-and-turtle" / "questions.json")
        migrated = {question["id"]: question for question in new_questions}
        self.assertEqual(len(old_questions), 9)
        for old in old_questions:
            new = migrated[old["id"]]
            self.assertEqual(new["choices"], old["choices"])
            self.assertEqual(new["correctAnswerIndex"], old["answerIndex"])
            self.assertEqual(new["explanation"], old["explanation"])
        comparison = migrated["Q013"]
        self.assertEqual(set(comparison["requiresEndingIds"]), {"S07-A", "S07-B"})
        self.assertEqual(set(comparison["presentAtSceneIds"]), {"S07-A", "S07-B"})

    def test_legacy_source_keeps_duplicate_id_check(self):
        scenes = load_records(ROOT / "src" / "data" / "scenes.json")
        questions = load_records(ROOT / "src" / "data" / "questions.json")
        questions.append(dict(questions[0]))
        errors = validate(scenes, questions)
        self.assertTrue(any("문항 ID 중복" in error for error in errors))

    def _multi_ending_story(self, public_dir: Path):
        """분기 두 개와 세 결말, 합류 구조를 가진 테스트 그래프를 만든다."""
        scenes = [
            {"id": "A", "type": "narration", "title": "첫 장면", "paragraphs": ["시작"], "assetId": "A", "nextSceneId": "B"},
            {"id": "B", "type": "branch", "title": "첫 선택", "paragraphs": ["선택"], "assetId": "B", "branch": {"prompt": "어느 길?", "choices": [{"id": "left", "targetSceneId": "C", "label": "왼쪽"}, {"id": "right", "targetSceneId": "D", "label": "오른쪽"}]}},
            {"id": "C", "type": "narration", "title": "왼쪽 길", "paragraphs": ["왼쪽"], "assetId": "C", "nextSceneId": "E1"},
            {"id": "D", "type": "branch", "title": "두 번째 선택", "paragraphs": ["갈림길"], "assetId": "D", "branch": {"prompt": "한 번 더?", "choices": [{"id": "d1", "targetSceneId": "E2", "label": "첫 길"}, {"id": "d2", "targetSceneId": "E3", "label": "둘째 길"}]}},
            {"id": "E1", "type": "ending", "title": "끝 하나", "paragraphs": ["마침"], "assetId": "E1", "endingKind": "original"},
            {"id": "E2", "type": "ending", "title": "끝 둘", "paragraphs": ["마침"], "assetId": "E2", "endingKind": "creative"},
            {"id": "E3", "type": "ending", "title": "끝 셋", "paragraphs": ["마침"], "assetId": "E3", "endingKind": "creative"},
        ]
        assets = []
        for scene in scenes:
            file_path = public_dir / f"{scene['id']}.svg"
            file_path.write_text("<svg/>", encoding="utf-8")
            assets.append({"assetId": scene["id"], "sceneId": scene["id"], "imagePath": f"/{scene['id']}.svg", "altText": f"{scene['title']} 그림", "assetStatus": "temporary", "attribution": "테스트"})
        story = {"id": "three-ending-story", "version": "1.0", "title": "세 결말 이야기", "introduction": "소개", "originalSource": "원전", "adaptationNotes": "각색", "contentStatus": "published", "targetGrades": [1], "recommendedLevel": "새싹길", "estimatedMinutes": 5, "startSceneId": "A", "scenes": scenes}
        return story, assets

    def test_accepts_multiple_branches_and_three_endings(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            self.assertEqual(validate_story(story, [], assets, Path(folder), "published"), [])

    def test_detects_unreachable_scene_and_cycle(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            story["scenes"][0]["nextSceneId"] = "A"
            story["scenes"].append({"id": "LOST", "type": "ending", "title": "숨은 끝", "paragraphs": ["끝"], "assetId": "LOST"})
            file_path = Path(folder) / "LOST.svg"
            file_path.write_text("<svg/>", encoding="utf-8")
            assets.append({"assetId": "LOST", "sceneId": "LOST", "imagePath": "/LOST.svg", "altText": "숨은 끝", "assetStatus": "temporary"})
            errors = validate_story(story, [], assets, Path(folder), "published")
            self.assertTrue(any("도달할 수 없는 장면" in error for error in errors))
            self.assertTrue(any("순환 경로" in error for error in errors))

    def test_rejects_question_evidence_from_a_different_branch(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            question = {"id": "Q1", "storyId": story["id"], "sceneId": "E1", "evidenceSceneIds": ["E2"], "skillType": "추론", "difficulty": "별빛길", "responseType": "open_ended", "prompt": "왜?", "feedback": {"acknowledgement": "표현했어요", "evidencePrompt": "본문을 보세요"}}
            errors = validate_story(story, [question], assets, Path(folder), "published")
            self.assertTrue(any("모든 경로" in error for error in errors))

    def test_question_bank_metadata_accepts_approved_record_and_checks_branch_route(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            question = {
                "id": "three-ending-story-Q001", "questionId": "three-ending-story-Q001", "questionVersion": "1.0.0",
                "storyId": story["id"], "storyVersion": story["version"], "conceptId": "concept-one", "variantGroupId": "concept-one-v1",
                "sceneId": "C", "evidenceSceneIds": ["A"], "branchConditions": [], "skillType": "내용 이해", "skillSubtype": "목표",
                "difficulty": "새싹길", "responseType": "multiple_choice", "prompt": "어떤 길로 갔나요?", "choices": ["왼쪽", "오른쪽"],
                "correctAnswerIndex": 0, "explanation": "장면에서 확인할 수 있어요.", "primaryAssessmentArea": "사실 확인",
                "supplementaryAssessmentAreas": [], "storyComponents": ["행동"], "evidenceType": "명시적",
                "acceptedAnswers": ["왼쪽"], "generationSource": "수동 작성", "reviewStatus": "approved", "metadataReviewStatus": "approved",
            }
            self.assertEqual(validate_story(story, [question], assets, Path(folder), "published"), [])
            question["branchConditions"] = [{"branchSceneId": "B", "choiceIds": ["right"]}]
            errors = validate_story(story, [question], assets, Path(folder), "published")
            self.assertTrue(any("분기 조건과 질문 제시 장면" in error for error in errors))

    def test_existing_published_question_can_keep_playing_before_taxonomy_review(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            question = {
                "id": "three-ending-story-Q003", "questionId": "three-ending-story-Q003", "questionVersion": "1.0.0",
                "storyId": story["id"], "storyVersion": story["version"], "conceptId": "legacy-concept", "variantGroupId": "legacy-variant",
                "sceneId": "A", "evidenceSceneIds": ["A"], "branchConditions": [], "skillType": "기존 분류", "skillSubtype": "기존 목표",
                "difficulty": "새싹길", "responseType": "multiple_choice", "prompt": "기존 공개 질문?", "choices": ["가", "나"],
                "correctAnswerIndex": 0, "explanation": "기존 설명", "primaryAssessmentArea": None,
                "supplementaryAssessmentAreas": [], "storyComponents": [], "evidenceType": None, "acceptedAnswers": ["가"],
                "generationSource": "기존 공개 문항", "reviewStatus": "published", "metadataReviewStatus": "review",
            }
            self.assertEqual(validate_story(story, [question], assets, Path(folder), "published"), [])

    def test_new_approved_question_requires_reviewed_taxonomy(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            question = {
                "id": "three-ending-story-Q004", "questionId": "three-ending-story-Q004", "questionVersion": "1.0.0",
                "storyId": story["id"], "storyVersion": story["version"], "conceptId": "new-concept", "variantGroupId": "new-variant",
                "sceneId": "A", "evidenceSceneIds": ["A"], "branchConditions": [], "skillType": "기존 분류", "skillSubtype": "신규 목표",
                "difficulty": "새싹길", "responseType": "multiple_choice", "prompt": "새 질문?", "choices": ["가", "나"],
                "correctAnswerIndex": 0, "explanation": "설명", "primaryAssessmentArea": None,
                "supplementaryAssessmentAreas": [], "storyComponents": [], "evidenceType": None, "acceptedAnswers": ["가"],
                "generationSource": "수동 작성", "reviewStatus": "approved", "metadataReviewStatus": "review",
            }
            errors = validate_story(story, [question], assets, Path(folder), "published")
            self.assertTrue(any("승인·공개 문항은 주 평가 영역" in error for error in errors))

    def test_question_authoring_guide_lists_existing_questions_through_q013(self):
        guide = (ROOT / "docs" / "QUESTION_AUTHORING_GUIDE.md").read_text(encoding="utf-8")
        self.assertIn("`Q001`~`Q013`", guide)
        self.assertNotIn("`Q001`~`Q012`", guide)

    def test_question_bank_unknown_labels_are_reported_without_rewriting_legacy_fields(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            story, assets = self._multi_ending_story(Path(folder))
            question = {
                "id": "three-ending-story-Q002", "questionId": "three-ending-story-Q002", "questionVersion": "1.0.0",
                "storyId": story["id"], "storyVersion": story["version"], "conceptId": "concept-two", "variantGroupId": "concept-two-v1",
                "sceneId": "A", "evidenceSceneIds": ["A"], "branchConditions": [], "skillType": "기존 유형", "skillSubtype": "기존 하위 유형",
                "difficulty": "새싹길", "responseType": "multiple_choice", "prompt": "질문?", "choices": ["가", "나"],
                "correctAnswerIndex": 0, "explanation": "설명", "primaryAssessmentArea": "미확정 영역", "supplementaryAssessmentAreas": [],
                "storyComponents": [], "evidenceType": None, "acceptedAnswers": ["가"], "generationSource": "기존 이관",
                "reviewStatus": "review", "metadataReviewStatus": "review",
            }
            errors = validate_story(story, [question], assets, Path(folder), "published")
            self.assertTrue(any("알 수 없는 주 평가 영역" in error for error in errors))
            self.assertEqual(question["skillType"], "기존 유형")

    def test_tts_manifest_has_text_version_hash_and_local_output_paths(self):
        story = {"id": "forest-story", "version": "2.1", "scenes": [{"id": "opening", "title": "숲의 아침", "paragraphs": ["새들이 노래했어요."]}]}
        manifest = create_manifest(story, "python-open-source", "ko_voice", "한국어 음성", "wav")
        self.assertEqual(manifest["previewText"], PREVIEW_TEXT)
        self.assertEqual(manifest["tracks"][0]["sceneTextSha256"], hashlib.sha256("숲의 아침\n새들이 노래했어요.".encode("utf-8")).hexdigest())
        self.assertEqual(manifest["tracks"][0]["audioPath"], "/audio/stories/forest-story/opening/ko_voice.wav")
        self.assertEqual(manifest["tracks"][0]["status"], "draft")

    def test_validator_accepts_registered_audio_and_rejects_stale_story_text(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            public_dir = Path(folder)
            story, assets = self._multi_ending_story(public_dir)
            manifest = create_manifest(story, "azure-speech", "ko_voice", "한국어 음성", "mp3")
            track = dict(manifest["tracks"][0])
            track.pop("sceneId")
            track.pop("text")
            track["status"] = "approved"
            for path in (track["audioPath"], track["previewAudioPath"]):
                target = public_dir / path.lstrip("/")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(b"fake audio")
            assets[0]["audioTracks"] = [track]
            self.assertEqual(validate_story(story, [], assets, public_dir, "published"), [])
            track["sceneTextSha256"] = "0" * 64
            errors = validate_story(story, [], assets, public_dir, "published")
            self.assertTrue(any("장면 문장 해시" in error for error in errors))

    def test_manifest_refuses_unsafe_paths_and_provider_names(self):
        story = {"id": "../outside", "version": "1", "scenes": []}
        with self.assertRaises(ValueError):
            create_manifest(story, "azure-speech", "voice", "Voice", "mp3")
        story["id"] = "safe-story"
        with self.assertRaises(ValueError):
            create_manifest(story, "unknown-provider", "voice", "Voice", "mp3")


class LearningAnalysisTests(unittest.TestCase):
    """첫 응답, 미응답, 힌트, 재시도, 열린 답변, 경로와 시연 분리를 확인한다."""

    def test_first_answer_and_unanswered_are_counted_consistently(self):
        frame = pd.DataFrame([
            {"session_id": "s1", "question_id": "Q1", "question_type": "내용 이해", "is_correct": True, "attempt_count": 1, "hint_used": False, "is_demo": False},
            {"session_id": "s1", "question_id": "Q2", "question_type": "어휘 이해", "is_correct": False, "attempt_count": 2, "hint_used": True, "is_demo": False},
            {"session_id": "s1", "question_id": "Q3", "question_type": "문맥 이해", "is_correct": None, "attempt_count": 0, "hint_used": False, "is_demo": False},
            {"session_id": "demo", "question_id": "Q4", "question_type": "내용 이해", "is_correct": True, "attempt_count": 1, "hint_used": False, "is_demo": True},
        ])
        summary, _ = analyze(frame)
        self.assertEqual(summary["question_count"], 3)
        self.assertEqual(summary["correct_count"], 1)
        self.assertEqual(summary["accuracy_percent"], 33.3)
        self.assertEqual(summary["unanswered_count"], 1)
        self.assertEqual(summary["retried_question_count"], 1)
        self.assertEqual(summary["hint_used_count"], 1)
        self.assertEqual(summary["demo_rows_excluded"], 1)
        self.assertEqual(summary["wrong_questions"][0]["question_id"], "Q2")

    def test_v2_export_includes_open_response_and_retry_comparison(self):
        metadata = {
            "Q1": {"responseType": "multiple_choice", "correctAnswerIndex": 1, "skillType": "내용 이해", "difficulty": "새싹길"},
            "Q2": {"responseType": "open_ended", "skillType": "원인 추론", "difficulty": "꽃잎길"},
        }
        payload = {"session": {
            "sessionId": "anon", "storyId": "forest", "storyVersion": "2.1", "presentedQuestionIds": ["Q1", "Q2"],
            "answers": {"Q1": {"selectedAnswer": 0, "lastSelectedAnswer": 1, "isCorrect": False, "attemptCount": 2, "hintUsed": True}},
            "openResponses": {"Q2": {"completed": True, "responseType": "speech", "hintUsed": False, "speechConfirmed": True}},
            "branchHistory": [{"branchSceneId": "B1", "choiceId": "right"}], "visitedSceneIds": ["A", "B1", "E2"],
            "reachedEndingId": "E2", "isReexploration": True, "newEndingFound": True, "isDemo": False,
        }}
        rows = records_from_json(payload, metadata)
        summary, _ = analyze(pd.DataFrame(rows))
        self.assertEqual(summary["question_count"], 1)
        self.assertEqual(summary["retry_comparison"]["improved_from_wrong_to_correct"], 1)
        self.assertEqual(summary["open_response"]["participated_count"], 1)
        self.assertEqual(summary["open_response"]["response_method_distribution"], {"speech": 1})
        self.assertEqual(summary["exploration"]["ending_distribution"], {"E2": 1})
        self.assertEqual(summary["exploration"]["new_ending_found_count"], 1)

    def test_web_export_sample_is_readable_and_demo_is_filtered(self):
        metadata = load_question_metadata(ROOT / "content" / "stories")
        sample = ROOT / "python" / "data" / "sample_session.json"
        frame = read_input(sample, metadata)
        summary, _ = analyze(frame)
        self.assertEqual(summary["question_count"], 9)
        self.assertEqual(summary["story_count"], 1)
        self.assertEqual(summary["exploration"]["ending_distribution"], {"S07-B": 1})

    def test_csv_responses_are_loaded_and_normalized(self):
        with tempfile.TemporaryDirectory(dir=PYTHON_DIR) as folder:
            csv_path = Path(folder) / "responses.csv"
            csv_path.write_text(
                "session_id,question_id,is_correct,attempt_count,hint_used,is_demo\n"
                "s1,Q001,True,1,False,False\n"
                "s1,Q002,False,2,True,False\n",
                encoding="utf-8",
            )
            types = {"Q001": "내용 이해", "Q002": "어휘 이해"}
            summary, _ = analyze(read_input(csv_path, types))
            self.assertEqual(summary["question_count"], 2)
            self.assertEqual(summary["correct_count"], 1)
            self.assertEqual(summary["hint_used_count"], 1)
            self.assertEqual(summary["retried_question_count"], 1)


if __name__ == "__main__":
    unittest.main()
