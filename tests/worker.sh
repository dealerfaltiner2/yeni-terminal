#!/usr/bin/env bash
# Sunucuyu (Worker) yerelde çalıştırıp temel yolları dener: onay akışı, hata defteri, karne verisi, sahip yolları.
# Gerçek Cloudflare'e DOKUNMAZ (wrangler dev --local, sahte ACCESS_KEY). Çıkış 0 = geçti.
cd "$(dirname "$0")"
T=$(mktemp -d); cp -r ../worker/src "$T/"; sed -E 's/"crons": \[[^]]*\]/"crons": []/; /"ai": \{ "binding": "AI" \},/d' ../worker/wrangler.jsonc > "$T/wrangler.jsonc"; echo 'ACCESS_KEY=k123' > "$T/.dev.vars"
cd "$T"; PORT=87$((RANDOM%90+10))
npx -y wrangler@3 d1 execute bist_bt --local --command "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)" >/dev/null 2>&1
(npx -y wrangler@3 dev --local --test-scheduled --port $PORT > dev.log 2>&1 &) ; for i in $(seq 1 40); do curl -s -m 2 "http://localhost:$PORT/k123/" >/dev/null && break; sleep 1; done
B=http://localhost:$PORT/k123; fail=0
chk(){ if echo "$2" | grep -qE "$3"; then echo "✓ $1"; else echo "✗ $1 — $(echo "$2" | head -c 160)"; fail=1; fi; }
chk "anahtarsız istek reddedilir" "$(curl -s -m 10 http://localhost:$PORT/yanlis/status)" "yetkisiz"
chk "hello (sahip yokken serbest)" "$(curl -s -m 10 "$B/hello?dev=eskicihaz0001")" '"blocked": ?false'
OWN=$(curl -s -m 10 -X POST "$B/owner-claim" | python3 -c "import json,sys;print(json.load(sys.stdin).get('tok',''))")
chk "ana cihaz kodu alındı" "$OWN" "[a-f0-9]{20}"
chk "yeni cihaz onay bekler" "$(curl -s -m 10 "$B/hello?dev=yenicihaz0001")" '"wait": ?true'
chk "onaysız cihaz veri alamaz" "$(curl -s -m 10 "$B/sigstats?dev=yenicihaz0001")" "onayını bekliyor"
chk "eski cihaz onaylı" "$(curl -s -m 10 "$B/sigstats?dev=eskicihaz0001")" '"ok": ?true'
chk "sahip yolu kodsuz reddedilir" "$(curl -s -m 10 "$B/devices")" "yalnız ana cihaz"
chk "cihaz onaylama" "$(curl -s -m 10 "$B/dev-ok?id=yenicihaz0001&own=$OWN")" '"ok": ?true'
chk "onaydan sonra veri gelir" "$(curl -s -m 10 "$B/sigstats?dev=yenicihaz0001")" '"ok": ?true'
chk "cihaz silme sahipsiz yapılamaz" "$(curl -s -m 10 "$B/dev-del?id=yenicihaz0001")" "yalnız ana cihaz"
chk "motor silinemez" "$(curl -s -m 10 "$B/dev-del?id=motor0000000001&own=$OWN")" "silinemez"
chk "kendi cihazın silinemez" "$(curl -s -m 10 "$B/dev-del?id=eskicihaz0001&dev=eskicihaz0001&own=$OWN")" "silinemez"
curl -s -m 10 "$B/hello?dev=silinecek00001" >/dev/null
chk "eski cihaz silinir" "$(curl -s -m 10 "$B/dev-del?id=silinecek00001&dev=eskicihaz0001&own=$OWN")" '"silindi": ?1'
chk "silinen cihaz listede yok" "$(curl -s -m 10 "$B/devices?own=$OWN" | grep -c silinecek00001)" "^0$"
chk "silinen cihaz dönerse onay bekler" "$(curl -s -m 10 "$B/hello?dev=silinecek00001")" '"wait": ?true'
chk "KAP listesi onaysız cihaza kapalı" "$(curl -s -m 10 "$B/kap?f=onemli&dev=yabanci000001")" "onayını bekliyor"
chk "kâğıt bot sonuçları (onaylı cihaz)" "$(curl -s -m 10 "$B/paper?dev=eskicihaz0001")" '"tot"'
chk "kâğıt bot ayarı sahipsiz değişmez" "$(curl -s -m 10 -X POST -d '{"amt":5000}' "$B/paper-set?dev=eskicihaz0001")" "ana cihaz"
chk "kâğıt bot ayarı kaydedilir (sahip)" "$(curl -s -m 10 -X POST -d '{"amt":5000,"max":3}' "$B/paper-set?dev=eskicihaz0001&own=$OWN")" '"amt": ?5000'
curl -s -m 10 "$B/sigtoday?src=feed&dev=eskicihaz0001" >/dev/null
DUN=$(TZ=Europe/Istanbul date -d 'yesterday' +%F); T0=$(( $(date -d "$DUN 10:00" +%s) * 1000 ))
python3 - "$DUN" "$T0" > ins.sql <<'PY'
import sys, json
d, t0 = sys.argv[1], int(sys.argv[2])
rows = []
for i in range(300):
    meta = json.dumps({"tg": 1 if i % 2 else 0, "star": i % 3, "anda": {"a": i, "b": [1, 2]}, "uzun": "x" * 200}) if i % 50 else '{"tg":1,"kesik'
    rows.append("('%s',%d,'algi','S%03d','AL',%s,'%s',1,1)" % (d, t0 + i * 60000, i, 10 + i / 100, meta.replace("'", "''")))
print("INSERT INTO sig (d,t,src,sym,dir,px,meta,done,o31) VALUES " + ",".join(rows) + ";")
PY
npx -y wrangler@3 d1 execute bist_bt --local --file ins.sql >/dev/null 2>&1
FD=$(curl -s -m 15 "$B/sigtoday?src=feed&d=$DUN&dev=eskicihaz0001")
chk "geçmiş gün akışı 300 sinyalin hepsini verir" "$(echo "$FD" | python3 -c "import json,sys;print(len(json.load(sys.stdin)['list']))")" "^300$"
chk "akışta gereken alanlar SQL'den gelir (tg, iç içe nesne)" "$(echo "$FD" | python3 -c "import json,sys;l=json.load(sys.stdin)['list'];x=[r for r in l if r['sym']=='S001'][0]['m'];print(x.get('tg'), x.get('anda',{}).get('b'), 'uzun' in x)")" "^1 \[1, 2\] False$"
chk "bozuk meta akışı bozmaz" "$(echo "$FD" | python3 -c "import json,sys;l=json.load(sys.stdin)['list'];print([r for r in l if r['sym']=='S050'][0]['m'])")" "^\{\}$"
chk "hisse karnesi (röntgen)" "$(curl -s -m 10 "$B/sigsym?s=THYAO&dev=eskicihaz0001")" '"sym": ?"THYAO"'
chk "KAP listesi (indeksli sorgu, hisse filtresi) çalışır" "$(curl -s -m 10 "$B/kap?f=hepsi&s=ASELS,THYAO&dev=eskicihaz0001")" '"ok": ?true'
chk "motor kapalıyken hello: bot=false" "$(curl -s -m 10 "$B/hello?dev=eskicihaz0001")" '"bot": ?false'
PC=$(curl -s -m 10 -X POST -d '{"cfg":{"ls":{"tvproxy":"wss://x/k","ownTok":"t"}}}' "$B/pair-create?own=$OWN" | python3 -c "import json,sys;print(json.load(sys.stdin).get('code',''))")
chk "eşleştirme kodu üretildi (sahip)" "$PC" "^[A-Z0-9]{5}-[A-Z0-9]{5}$"
chk "eşleştirme kodu sahipsiz üretilemez" "$(curl -s -m 10 -X POST -d '{"cfg":{}}' "$B/pair-create")" "yalnız ana cihaz"
chk "kodla ayar alındı (anahtarsız)" "$(curl -s -m 10 -X POST -d "{\"c\":\"$PC\"}" "http://localhost:$PORT/pair")" '"tvproxy": ?"wss://x/k"'
chk "kod ikinci kez kullanılamaz" "$(curl -s -m 10 -X POST -d "{\"c\":\"$PC\"}" "http://localhost:$PORT/pair")" "kullanılmış"
chk "yanlış kod reddedilir" "$(curl -s -m 10 -X POST -d '{"c":"AAAAA-BBBBB"}' "http://localhost:$PORT/pair")" "geçersiz"
curl -s -m 10 "$B/hello?dev=motor0000000001&bot=1&own=$OWN" >/dev/null
chk "motor nabzı sonrası hello: bot=true" "$(curl -s -m 10 "$B/hello?dev=eskicihaz0001")" '"bot": ?true'
chk "emir akışı sahipsiz yazılamaz" "$(curl -s -m 10 -X POST -d '{"v":1}' "$B/flow?d=2026-10-12&m=600&n=1&dev=eskicihaz0001")" "ana cihaz"
chk "emir akışı kaydı (sahip)" "$(curl -s -m 10 -X POST -d '{"v":1,"s":{"ZZT":[[600,1,2,0,3,10,9.9,10]]}}' "$B/flow?d=2026-10-12&m=600&n=1&dev=eskicihaz0001&own=$OWN")" '"ok": ?true'
chk "emir akışı bozuk gün reddedilir" "$(curl -s -m 10 -X POST -d '{"v":1}' "$B/flow?d=x&m=600&dev=eskicihaz0001&own=$OWN")" 'eksik'
BK="BISTT:$(printf '%s' '{"tgTok":"98765:ZYXWVUTSRQPONMLKJIHGFEDCBA","tgChat":"-100999","wl":["ASELS"]}' | base64 -w0)"
chk "yedeksiz geri yükleme anlaşılır hata" "$(curl -s -m 10 "$B/cfg-restore?own=$OWN")" "yedek yok"
curl -s -m 10 -X POST -H "Content-Type: text/plain" --data-binary "$BK" "$B/prefs?own=$OWN" >/dev/null
chk "Telegram ayarı sahipsiz geri yüklenemez" "$(curl -s -m 10 "$B/cfg-restore")" "yalnız ana cihaz"
chk "Telegram ayarı yedekten geri yüklenir, anahtar yanıtta yok" "$(curl -s -m 10 "$B/cfg-restore?own=$OWN" | grep -v 98765)" '"geri": ?1'
chk "geri yüklemeden sonra Telegram bağlı" "$(curl -s -m 10 "$B/status?own=$OWN")" '"telegram": ?true'
chk "sunucu ayarı yazılır (Telegram dolu)" "$(curl -s -m 10 -X POST -d '{"tgTok":"12345:ABCDEFGHIJKLMNOPQRSTUVWXYZ","chat":"-100123","alarms":[{"id":"a1","s":"THYAO","l":300,"dir":"up"}],"watch":["ASELS"]}' "$B/sync?own=$OWN")" '"telegram": ?true'
chk "boş pencereden gelen ayar sunucuyu silmez" "$(curl -s -m 10 -X POST -d '{"tgTok":"","chat":"","alarms":[],"watch":[]}' "$B/sync?own=$OWN")" '"korundu": ?1'
chk "Telegram'sız ayar gelince Telegram korunur" "$(curl -s -m 10 -X POST -d '{"tgTok":"","chat":"","alarms":[],"watch":["THYAO"]}' "$B/sync?own=$OWN")" '"telegram": ?true'
chk "Pusula yorumu: AI yokken anlaşılır hata" "$(curl -s -m 10 -X POST -d '{"s":"THYAO","tf":"15m","f":{"px":300,"ch":1,"idx":0.5,"rsi":55,"sup":295,"res":310}}' "$B/aiyorum?dev=eskicihaz0001")" "AI bağlantısı yok"
chk "Pusula yorumu: onaysız cihaza kapalı" "$(curl -s -m 10 -X POST -d '{"s":"THYAO"}' "$B/aiyorum?dev=yabanci000002")" "onayını bekliyor"
chk "hata defterine yazma" "$(curl -s -m 10 -X POST -d '{"items":[{"k":"hata","m":"test hatası","w":"x.js:1","tab":"now","v":"7.2"}]}' "$B/errlog?dev=eskicihaz0001")" '"n": ?1'
curl -s -m 10 -X POST -d '{"items":[{"k":"hata","m":"test hatası","w":"x.js:1"}]}' "$B/errlog?dev=eskicihaz0001" >/dev/null
chk "aynı hata sayaçla tek satır" "$(npx -y wrangler@3 d1 execute bist_bt --local --command "SELECT n FROM err WHERE msg='test hatası'" 2>/dev/null)" '"n": ?2'
# 14.10: üç zamanlayıcı — her biri kendi işini yapar (KAP ve karne ayrı çalışmada)
q(){ npx -y wrangler@3 d1 execute bist_bt --local --command "$1" 2>/dev/null; }
curl -s -m 60 "http://localhost:$PORT/__scheduled?cron=*/2+*+*+*+*" >/dev/null
curl -s -m 60 "http://localhost:$PORT/__scheduled?cron=1-59/2+*+*+*+*" >/dev/null
for i in $(seq 1 30); do q "SELECT v FROM meta WHERE k IN ('cron_hb_kap','cron_hb_sig')" | grep -c "2-bitti" | grep -q 2 && break; sleep 2; done
chk "KAP zamanlayıcısı kendi işini bitirdi" "$(q "SELECT v FROM meta WHERE k='cron_hb_kap'")" '2-bitti'
chk "karne zamanlayıcısı kendi işini bitirdi" "$(q "SELECT v FROM meta WHERE k='cron_hb_sig'")" '2-bitti'
chk "yardımcılar ana işi başlatmadı" "$(q "SELECT count(*) c FROM meta WHERE k='cron_hb'")" '"c": ?0'
curl -s -m 60 "http://localhost:$PORT/__scheduled?cron=*+*+*+*+*" >/dev/null
for i in $(seq 1 40); do q "SELECT v FROM meta WHERE k='cron_hb'" | grep -q "5-tamam" && break; sleep 2; done
chk "ana iş sona ulaştı" "$(q "SELECT v FROM meta WHERE k='cron_hb'")" '5-tamam'
q "DELETE FROM meta WHERE k='cron_hb'" >/dev/null; curl -s -m 60 "http://localhost:$PORT/__scheduled?cron=5+*+*+*+*" >/dev/null; sleep 3
chk "bilinmeyen zamanlayıcı ana işi çalıştırmaz" "$(q "SELECT count(*) c FROM meta WHERE k='cron_hb'")" '"c": ?0'
chk "bilinmeyen zamanlayıcı iz bırakır" "$(q "SELECT v FROM meta WHERE k='cron_unknown'")" '"v": ?"[0-9]+ '
for p in $(pgrep -f "port $PORT"); do kill $p 2>/dev/null; done
cd /; rm -rf "$T"
[ $fail = 0 ] && echo "SUNUCU: geçti" || echo "SUNUCU: HATA VAR"; exit $fail
