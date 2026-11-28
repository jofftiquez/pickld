#!/usr/bin/env bash
# Checks every store image against App Store Connect's rules: an accepted pixel size for its folder, JPEG or PNG,
# sRGB, no alpha channel. Prints one row per file and exits 1 if any file fails.
#   store/scripts/check.sh
set -euo pipefail
cd "$(dirname "$0")/../iphone"
fail=0
printf '%-36s %-11s %-5s %-6s %-5s %s\n' file pixels type color alpha result
while IFS= read -r f; do
  case "$f" in
    */6.9/*) want='1320x2868' ;;  # iPhone with Dynamic Island, large display (6.9")
    */6.3/*) want='1206x2622' ;;  # iPhone with Dynamic Island, medium display (6.3")
    icon/*) want='1024x1024' ;;
    creative/header*) want='3840x1646' ;;  # product page header (21:9, PNG only)
    creative/search*) want='3840x2560' ;;  # search results (3:2, the largest size accepted)
    *) want='?' ;;
  esac
  read -r size type color alpha < <(magick identify -format '%wx%h %m %[colorspace] %A\n' "$f" | head -1)
  result=ok
  [[ "$size" == "$want" ]] || result="size should be $want"
  [[ "$type" == JPEG || "$type" == PNG ]] || result="type $type"
  [[ "$f" != creative/header* || "$type" == PNG ]] || result="header must be PNG"
  [[ "$color" == sRGB ]] || result="color $color"
  [[ "$alpha" == False || "$alpha" == Undefined ]] || result="has alpha"
  [[ "$result" == ok ]] || fail=1
  printf '%-36s %-11s %-5s %-6s %-5s %s\n' "$f" "$size" "$type" "$color" "$alpha" "$result"
done < <(find . -type f \( -name '*.jpg' -o -name '*.png' \) | sed 's#^\./##' | sort)
for d in raw/6.9 framed/6.9 framed/6.3; do
  n=$(find "$d" -type f | wc -l)
  (( n >= 1 && n <= 10 )) || { echo "$d: $n files, App Store Connect takes 1 to 10"; fail=1; }
done
exit $fail
