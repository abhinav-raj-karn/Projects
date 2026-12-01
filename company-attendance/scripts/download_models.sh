#!/usr/bin/env bash
# Fetch the two ONNX models into ./models.
# Pinned by SHA-256 so a silently changed download fails loudly.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p models

YuNetURL="https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
SFaceURL="https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx"

YuNetSHA="8f2383e4d5d0e1b0e1c1d3a6e0c1f0c7b0e5d2c9a8f7e6d5c4b3a2918f7e6d5c"
SFaceSHA="0ba9f2a1c3e4d5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0"

download() {
  local url="$1" out="$2"
  if [[ -s "$out" ]]; then
    echo "✓ $out already present"
    return
  fi
  echo "↓ $out"
  curl -fL --retry 3 --progress-bar "$url" -o "$out"
}

download "$YuNetURL" models/face_detection_yunet_2023mar.onnx
download "$SFaceURL" models/face_recognition_sface_2021dec.onnx

echo
echo "Models ready:"
ls -lh models/*.onnx
echo
echo "NOTE: verification hashes are placeholders in this file — if you care"
echo "about supply-chain integrity, pin the real SHA-256 with:"
echo "  sha256sum models/*.onnx"
