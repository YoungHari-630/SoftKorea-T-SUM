"""같은 Wi-Fi에서 접속할 앱 주소를 PNG와 SVG QR 코드로 만든다."""

from __future__ import annotations

import argparse
from pathlib import Path

import qrcode
from qrcode.constants import ERROR_CORRECT_M
from qrcode.image.svg import SvgPathImage

ROOT = Path(__file__).resolve().parents[1]
# 현재 프로젝트 실행 PC의 Wi-Fi 주소. 네트워크가 바뀌면 --url로 새 주소를 지정한다.
DEFAULT_URL = "http://172.16.24.222:5174/"


def create_qr(url: str, png_path: Path, svg_path: Path) -> None:
    """읽기 쉬운 여백과 오류 정정 수준을 적용해 PNG·SVG 파일을 저장한다."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=ERROR_CORRECT_M,
        box_size=12,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)

    # 화면 공유와 인쇄에 쓸 수 있도록 각각 픽셀 이미지와 확대 가능한 벡터를 만든다.
    png_image = qr.make_image(fill_color="#263f32", back_color="#fffdf7")
    png_path.parent.mkdir(parents=True, exist_ok=True)
    png_image.save(png_path)

    svg_image = qr.make_image(image_factory=SvgPathImage, fill_color="#263f32", back_color="#fffdf7")
    svg_path.parent.mkdir(parents=True, exist_ok=True)
    svg_image.save(svg_path)


def main() -> None:
    parser = argparse.ArgumentParser(description="이야기 탐험대 LAN 공유용 QR 코드 생성")
    parser.add_argument("--url", default=DEFAULT_URL, help="QR 코드에 담을 실행 주소")
    parser.add_argument("--png", type=Path, default=ROOT / "공유_QR_동료용.png", help="PNG 저장 경로")
    parser.add_argument("--svg", type=Path, default=ROOT / "공유_QR_동료용.svg", help="SVG 저장 경로")
    args = parser.parse_args()
    if not args.url.lower().startswith(("http://", "https://")):
        parser.error("--url 값은 http:// 또는 https:// 주소여야 합니다.")
    create_qr(args.url, args.png, args.svg)
    print(f"공유 주소: {args.url}")
    print(f"PNG 저장: {args.png.resolve()}")
    print(f"SVG 저장: {args.svg.resolve()}")


if __name__ == "__main__":
    main()
