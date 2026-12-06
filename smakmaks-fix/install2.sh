#!/bin/sh
# Одноразова заміна wp-pager.js (стабільні списки фільтра каталогу).
set -e
cd /home/smakmaks/smakmaks.ua/www/wp-content/themes/smakmaks/assets/js
if [ -e wp-pager.js.bak-20261206b ]; then echo "ALREADY_APPLIED"; exit 0; fi
echo "0e66a305b578ddcaae860a3186698bec345ec2b632c8752fbaf48c1193bce164  wp-pager.js" | sha256sum -c
curl -fsS -o wp-pager.js.new https://raw.githubusercontent.com/Smakmaks/shchaslyvi-lapky/8e67b74f3303a4ebb058cc3da4a81d8e1f21a612/smakmaks-fix/wp-pager.js
echo "dfcd238fef522b0a0b89c4875ba83b668ab9614db6bcf67ec7bc801801979d04  wp-pager.js.new" | sha256sum -c
cp -p wp-pager.js wp-pager.js.bak-20261206b
mv wp-pager.js.new wp-pager.js
echo "FIX2_APPLIED"
