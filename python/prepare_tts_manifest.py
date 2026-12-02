"""동화 음성 일괄 생성에 사용할 안전한 명세 파일만 준비한다."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
PREVIEW_TEXT = "안녕하세요. 이야기 탐험대와 함께 동화를 읽어 봐요."
SAFE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


def create_manifest(story: dict[str, Any], provider: str, voice_id: str, voice_name: str, audio_format: str) -> dict[str, Any]:
    """외부 음성 서비스 호출 없이 장면별 본문·버전·출력 경로를 생성한다."""
    if provider not in {"python-open-source", "azure-speech"}:
        raise ValueError("provider는 python-open-source 또는 azure-speech여야 합니다.")
    if audio_format not in {"mp3", "wav"}:
        raise ValueError("format은 mp3 또는 wav여야 합니다.")
    for name, value in (("story id", story.get("id")), ("voice id", voice_id)):
        if not isinstance(value, str) or not SAFE_ID.fullmatch(value):
            raise ValueError(f"안전하지 않은 {name}입니다: {value!r}")
    if not isinstance(voice_name, str) or not voice_name.strip():
        raise ValueError("voice name은 비워 둘 수 없습니다.")

    story_id = story["id"]
    story_version = str(story.get("version", ""))
    if not story_version.strip():
        raise ValueError("story version이 필요합니다.")
    scenes = story.get("scenes", [])
    if not isinstance(scenes, list):
        raise ValueError("scenes는 배열이어야 합니다.")
    tracks = []
    for scene in scenes:
        if not isinstance(scene, dict) or not scene.get("id"):
            raise ValueError("모든 장면에는 id가 필요합니다.")
        scene_id = scene["id"]
        if not SAFE_ID.fullmatch(scene_id):
            raise ValueError(f"안전하지 않은 scene id입니다: {scene_id!r}")
        paragraphs = scene.get("paragraphs", [])
        if not isinstance(paragraphs, list) or not all(isinstance(item, str) for item in paragraphs):
            raise ValueError(f"{scene_id}: paragraphs는 문자열 배열이어야 합니다.")
        canonical_text = f"{scene.get('title', '')}\n" + "\n".join(paragraphs)
        scene_key = scene_id.lower()
        voice_key = voice_id.lower()
        audio_path = f"/audio/stories/{story_id}/{scene_key}/{voice_key}.{audio_format}"
        preview_path = f"/audio/stories/{story_id}/previews/{voice_key}.{audio_format}"
        tracks.append({
            "sceneId": scene_id,
            "text": " ".join([scene.get("title", ""), *paragraphs]).strip(),
            "voiceId": voice_id,
            "voiceName": voice_name,
            "language": "ko-KR",
            "provider": provider,
            "format": audio_format,
            "audioPath": audio_path,
            "previewText": PREVIEW_TEXT,
            "previewAudioPath": preview_path,
            "storyVersion": story_version,
            "sceneTextSha256": hashlib.sha256(canonical_text.encode("utf-8")).hexdigest(),
            "status": "draft",
        })
    return {
        "schemaVersion": 1,
        "purpose": "파일 생성기 입력 명세. 이 도구는 TTS 모델이나 외부 API를 호출하지 않습니다.",
        "storyId": story_id,
        "storyVersion": story_version,
        "provider": provider,
        "voiceId": voice_id,
        "voiceName": voice_name,
        "format": audio_format,
        "previewText": PREVIEW_TEXT,
        "tracks": tracks,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="장면별 음성 생성 명세를 준비합니다. 음성 파일 생성이나 API 호출은 하지 않습니다.")
    parser.add_argument("--story", type=Path, required=True, help="story.json 경로")
    parser.add_argument("--provider", choices=("python-open-source", "azure-speech"), required=True)
    parser.add_argument("--voice-id", required=True, help="실제로 사용할 음성 모델의 ID")
    parser.add_argument("--voice-name", required=True, help="음성 선택지에 표시할 이름")
    parser.add_argument("--format", choices=("mp3", "wav"), default="mp3")
    parser.add_argument("--output", type=Path, help="출력 JSON 경로. 기본값은 동화 폴더 아래 tts-manifest.json")
    args = parser.parse_args()
    try:
        with args.story.open("r", encoding="utf-8") as file:
            story = json.load(file)
        manifest = create_manifest(story, args.provider, args.voice_id, args.voice_name, args.format)
        output = args.output or args.story.parent / "tts-manifest.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (OSError, json.JSONDecodeError, ValueError, TypeError) as error:
        print(f"명세를 만들지 못했습니다: {error}", file=sys.stderr)
        return 1
    print(f"장면 {len(manifest['tracks'])}개의 음성 생성 명세를 저장했습니다: {output}")
    print("음성 모델 실행, API 신청, 인증 정보 접근, 오디오 파일 생성은 하지 않았습니다.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
