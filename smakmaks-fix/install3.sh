#!/bin/sh
# Одноразове встановлення mu-plugin розмітки товарів. Відкат: видалити файл.
set -e
mkdir -p /home/smakmaks/smakmaks.ua/www/wp-content/mu-plugins
cd /home/smakmaks/smakmaks.ua/www/wp-content/mu-plugins
if [ -e smakmaks-product-schema-fix.php ]; then echo "ALREADY_APPLIED"; exit 0; fi
curl -fsS -o smakmaks-product-schema-fix.php.new https://raw.githubusercontent.com/Smakmaks/shchaslyvi-lapky/5cd9cdd5ed2f3186ed38c66ee8986fe968d5ac22/smakmaks-fix/smakmaks-product-schema-fix.php
echo "2573e3a8a22756b2dffcaf12324a3abf8621cf2814ab94aa0ddd670ee1dfb736  smakmaks-product-schema-fix.php.new" | sha256sum -c
/usr/local/php83/bin/php -l smakmaks-product-schema-fix.php.new
mv smakmaks-product-schema-fix.php.new smakmaks-product-schema-fix.php
echo "FIX3_APPLIED"
