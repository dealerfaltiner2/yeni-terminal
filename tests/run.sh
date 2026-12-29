#!/usr/bin/env bash
# Tüm testler: bash tests/run.sh   (çıkış 0 = hepsi geçti)
cd "$(dirname "$0")"
fail=0
echo "== Sözdizimi"; for f in ../worker/src/*.js ../pc/bot.js ../pc/mikro/*.mjs ../pc/mikro/adapters/*.mjs; do node --check "$f" || fail=1; done
python3 - <<'PY' || fail=1
import re,subprocess,sys
s=open('../index.html',encoding='utf-8').read()
open('out_scripts.js','w').write('\n;\n'.join(re.findall(r'<script>(.*?)</script>',s,re.S)))
r=subprocess.run(['node','--check','out_scripts.js'],capture_output=True,text=True)
print('index.html betikleri:', 'tamam' if r.returncode==0 else r.stderr[:400]); sys.exit(r.returncode)
PY
rm -f out_scripts.js
[ -d node_modules/playwright ] || npm install --silent --no-audit --no-fund >/dev/null 2>&1
echo "== Karne mantığı"; node sig.mjs 2>/dev/null || fail=1
echo "== KAP haberleri"; node kap.mjs 2>/dev/null || fail=1
echo "== KAP geçmişi (araştırma)"; node kaph.mjs 2>/dev/null || fail=1
echo "== Borsa tedbirleri"; node tedbir.mjs 2>/dev/null || fail=1
echo "== Ertesi gün ölçümü"; node ertesi.mjs 2>/dev/null || fail=1
echo "== Pozisyon asistanı + bildirim"; node pos.mjs || fail=1
echo "== Kâğıt üzerinde bot"; node paper.mjs || fail=1
echo "== ⭐ Yıldız ayarları"; node yildiz.mjs || fail=1
echo "== ⭐ Merdiven GİRİŞİ"; node giris.mjs || fail=1
echo "== Telegram mini uygulaması"; node tgapp.mjs || fail=1
echo "== Bot karşılama"; node tgbot.mjs || fail=1
echo "== Kanal + davet"; node kanal.mjs || fail=1
echo "== Keşfet listeleri"; node kesif.mjs || fail=1
echo "== EMA hedef araştırması"; node emar.mjs || fail=1
echo "== İzleme otomatik"; node oto.mjs || fail=1
echo "== Algı radarı tek kaynak"; node algirows.mjs || fail=1
echo "== BIST 100 / tüm borsa + canlı liste"; node endeks.mjs || fail=1
echo "== Pusula yorumu (AI)"; node aiyorum.mjs || fail=1
echo "== Yapay zekâ seçtikleri"; node aisec.mjs || fail=1
echo "== Haber Merkezi"; node haber.mjs || fail=1
echo "== Gece Kuşu"; node gece.mjs || fail=1
echo "== Günlük arşiv"; node gunluk.mjs || fail=1
echo "== RSI2 Dönüş (deneme)"; node rsi2.mjs || fail=1
echo "== Araştırma laboratuvarı"; node lab.mjs || fail=1
echo "== Mikro motor (derinlik)"; node mikro.mjs || fail=1
echo "== Duyurular"; node duyuru.mjs || fail=1
echo "== Katmanlı EMA v7"; node kat7.mjs || fail=1
echo "== Derinlik → Algı notu"; node derin.mjs || fail=1
echo "== Pusula'ya Sor (Gemini)"; node sor.mjs || fail=1
echo "== Ana adres yönlendirmesi"; node yeniyon.mjs | tail -1 | grep -q "HEPSİ GEÇTİ" && echo "✓ ana adres → yeni Pusula, motor/Telegram eski arayüzde" || { echo "✗ ana adres yönlendirmesi"; fail=1; }
echo "== Yeni Pusula (/yeni/)"; ( cd ../yeni-src && { [ -d node_modules/jsdom ] || npm install --silent --no-audit --no-fund >/dev/null 2>&1; } && node test/smoke.cjs ../yeni 2>/dev/null | tail -1 | grep -q "HEPSİ GEÇTİ" && node test/guncel.cjs src/guncel.js | grep -q "HEPSİ GEÇTİ" && echo "✓ yeni arayüz duman testi" ) || { echo "✗ yeni arayüz duman testi"; fail=1; }
echo "== Arayüz"; timeout 300 node ui.js || fail=1
echo "== Sunucu (yerel)"; timeout 300 bash worker.sh > out_worker.txt 2>/dev/null; wr=$?; grep -v agent-proxy out_worker.txt; rm -f out_worker.txt; [ $wr = 0 ] || fail=1
echo; [ $fail = 0 ] && echo "SONUÇ: HEPSİ GEÇTİ" || echo "SONUÇ: HATA VAR"
exit $fail
