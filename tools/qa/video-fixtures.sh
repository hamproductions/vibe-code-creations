#!/usr/bin/env bash
set -euo pipefail
out="$1"
mkdir -p "$out"
curl --fail --location https://raw.githubusercontent.com/scikit-image/scikit-image/v0.21.0/skimage/data/astronaut.png --output "$out/astronaut.png"
ffmpeg -v error -f lavfi -i 'color=c=0x8caabe:s=320x240:r=10:d=60' -an -c:v libvpx -threads 1 -y "$out/no-person.webm"
ffmpeg -v error -f lavfi -i 'color=c=0x8caabe:s=320x240:r=10:d=300' -loop 1 -framerate 10 -i "$out/astronaut.png" -filter_complex "[1:v]scale=240:240[person];[0:v][person]overlay=40:0:enable='between(t,41,71)'" -t 300 -an -c:v libvpx -threads 1 -y "$out/brief-person.webm"
ffmpeg -v error -f lavfi -i 'color=c=0x8caabe:s=480x240:r=30:d=6' -loop 1 -framerate 30 -i "$out/astronaut.png" -filter_complex '[1:v]scale=240:240[person];[0:v][person]overlay=x=120+100*sin(5*t):y=0' -t 6 -an -c:v libvpx -threads 1 -y "$out/moving-person.webm"
ffmpeg -v error -f lavfi -i 'testsrc2=size=240x160:rate=15:duration=2' -an -c:v libvpx -threads 1 -y "$out/pattern.webm"
