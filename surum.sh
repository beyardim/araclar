#!/bin/sh
# Her yayından önce çalıştırın: index.html ve surum.json içindeki sürüm damgasını yeniler.
V=$(date -u +%Y%m%d%H%M%S)
sed -i "s#<meta name=\"bey-surum\" content=\"[^\"]*\">#<meta name=\"bey-surum\" content=\"$V\">#" index.html
printf '{"v":"%s"}\n' "$V" > surum.json
echo "$V"
