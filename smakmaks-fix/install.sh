#!/bin/sh
# Одноразова заміна wp-pager.js і main.js теми smakmaks на www.smakmaks.ua.
# Нічого не робить, якщо резервні копії вже є або поточні файли не ті, що очікувались.
set -e
cd /home/smakmaks/smakmaks.ua/www/wp-content/themes/smakmaks/assets/js
if [ -e wp-pager.js.bak-20261206 ]; then echo "ALREADY_APPLIED"; exit 0; fi
echo "e5a9068e08e1eff55a54818532bff5af447d70027f622c5f046e342ddbec8c57  wp-pager.js" | sha256sum -c
echo "ab7fe3f33a0b0b0916ed2b32f1cf91fabe78ac3215889a1f3245fcda5ed5d1b9  main.js" | sha256sum -c
curl -fsS -o wp-pager.js.new https://raw.githubusercontent.com/Smakmaks/shchaslyvi-lapky/8e87d2c01fb0b3f3be6f60f5fb53c6f46cfeb37d/smakmaks-fix/wp-pager.js
curl -fsS -o main.js.new https://raw.githubusercontent.com/Smakmaks/shchaslyvi-lapky/8e87d2c01fb0b3f3be6f60f5fb53c6f46cfeb37d/smakmaks-fix/main.js
echo "0e66a305b578ddcaae860a3186698bec345ec2b632c8752fbaf48c1193bce164  wp-pager.js.new" | sha256sum -c
echo "be73cd45ee2b9885139d99d90ca303155d586bdaa35163e1d4c6562ebec101ce  main.js.new" | sha256sum -c
cp -p wp-pager.js wp-pager.js.bak-20261206
cp -p main.js main.js.bak-20261206
mv wp-pager.js.new wp-pager.js
mv main.js.new main.js
echo "FIX_APPLIED"
