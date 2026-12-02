using System;
using System.Collections.Generic;
using System.Linq;
using Matriks.Data.Symbol;
using System.Windows.Media;
using Matriks.Engines;
using Matriks.Indicators;
using Matriks.Symbols;
using Matriks.AlgoTrader;
using Matriks.Trader.Core;
using Matriks.Trader.Core.Fields;
using Matriks.Trader.Core.TraderModels;
using Matriks.Lean.Algotrader.AlgoBase;
using Matriks.Lean.Algotrader.Models;
using Matriks.Lean.Algotrader.Trading;
using Matriks.Data.Tick;
using Matriks.Enumeration;
using Matriks.IntermediaryInstitutionAnalysis.Enums;
using Newtonsoft.Json;

// Pusula Derinlik v4.1 (02.12: lot = TotalSize; aktif alış/satış ve iptal sayaçları da kayda gider)
// Pusula Derinlik v4 (02.12) — v3'e ek: SANİYEDE BİR ilk 25 kademe + son fiyat + günlük lot aynı bilgisayardaki Pusula mikro motoruna (127.0.0.1:47130) gider.
//   Mikro motor kaydeder ve hesaplar; internete çıkmaz. Dakikalık sunucu gönderimi (v3) aynen sürer. Motor kapalıysa robot etkilenmez.
//   Son fiyat ve günlük lot Matriks'in GetMarketData yönteminden okunur (bulunamazsa Debug'a alan adları yazılır, derinlik yine gider).
// Pusula Derinlik v3 (01.12) — o an önemli hisselerin ilk 10 kademesini dakikada bir Pusula sunucusuna yollar. Emir GÖNDERMEZ.
// v3: MatriksIQ robot ÇALIŞIRKEN eklenen hisseye derinlik vermiyor (01.12 sabah görüldü) → başta geniş listeye abone olunur ve
//     abone olunan HER hisse (derinliği gelen) gönderilir; sunucu listesindekiler önce. Liste değişince eski hisseler düşmez.
// Hangi hisseler: sunucu /derin-list (Algı radarı + bugünün Algı sinyalleri + BIST 30). 5 dakikada bir yenilenir; yeni gelen hisseye derinlik aboneliği açılır.
// Sunucu listesi alınamazsa 'Semboller' parametresindeki ilk 'Adet' hisse kullanılır. Abonelik sayısı en çok 'EnCok'.
namespace Matriks.Lean.Algotrader
{
    public class PusulaDerinlik : MatriksAlgo
    {
        // MatriksIQ sonuç ekranı ana sembol ister (yoksa NullReferenceException)
        [SymbolParameter("GARAN")]
        public string Symbol;

        [Parameter("AKBNK,ASELS,BIMAS,GARAN,ISCTR,KCHOL,THYAO,TUPRS,YKBNK,SAHOL")]
        public string Semboller;

        [Parameter(10)]
        public int Adet;

        [Parameter(40)]
        public int EnCok;

        [Parameter(10)]
        public int Kademe;

        [Parameter(60)]
        public int Saniye;

        [Parameter(25)]
        public int YerelKademe;

        System.Collections.Generic.List<string> syms = new System.Collections.Generic.List<string>();     // gönderilecekler (sunucunun son listesi)
        System.Collections.Generic.HashSet<string> abone = new System.Collections.Generic.HashSet<string>(); // derinlik aboneliği açılmış olanlar
        string url = null, listUrl = null;
        volatile string bekleyen = null;   // arka planda gelen liste, bir sonraki OnTimer'da uygulanır
        System.DateTime sonListe = System.DateTime.MinValue;
        int hata = 0, gonderilen = 0, listeHata = 0;
        int sonDakika = -1, yerelHata = 0, yerelGiden = 0;
        volatile bool yerelMesgul = false;
        System.Reflection.MethodInfo gmd = null; object fSon = null, fLot = null; bool gmdDenendi = false;
        // v4.1 (02.12): Matriks'in hazır verdiği aktif alış/satış ve iptal sayaçları (araştırma kaydı için): [kısa ad, Matriks alanı]
        static readonly string[][] EKLER = {
            new[] { "aal", "VA_60_AKT_AL_LOT" }, new[] { "asl", "VA_60_AKT_SAT_LOT" },
            new[] { "ial", "VA_60_IPT_AL_LOT" }, new[] { "isl", "VA_60_IPT_SAT_LOT" },
            new[] { "tv", "TotalVol" }, new[] { "wa", "WAvr" } };
        System.Collections.Generic.List<object[]> fEk = new System.Collections.Generic.List<object[]>();

        public override void OnInit()
        {
            AddSymbol(Symbol, SymbolPeriod.Min);
            AdresOku();
            var ilk = ListeAl(8000);
            if (ilk == null)
            {
                ilk = new System.Collections.Generic.List<string>();
                foreach (var x in Semboller.Split(new[] { ',', ';', ' ' }, System.StringSplitOptions.RemoveEmptyEntries))
                {
                    var s = x.Trim().ToUpperInvariant();
                    if (s.Length > 0 && !ilk.Contains(s) && ilk.Count < Adet) ilk.Add(s);
                }
                Debug("Sunucu listesi alınamadı, parametredeki hisseler kullanılıyor.");
            }
            Uygula(ilk);
            sonListe = System.DateTime.UtcNow;
            SetTimerInterval(1);
            GmdHazirla();
            Debug("Pusula Derinlik v4: " + abone.Count + " hisse. Sunucuya dakikada bir " + Kademe + " kademe, mikro motora saniyede bir " + YerelKademe + " kademe. Sunucu: " + (url == null ? "BULUNAMADI" : "hazır"));
        }

        public override void OnDataUpdate(BarDataEventArgs barData) { }

        // Yeni hisselere abonelik açar; gönderim listesini sunucunun listesine eşitler (aboneliği olanlar).
        void Uygula(System.Collections.Generic.List<string> liste)
        {
            int yeni = 0;
            foreach (var s in liste)
            {
                if (abone.Contains(s)) continue;
                if (abone.Count >= EnCok) break;
                try
                {
                    if (s != Symbol) AddSymbol(s, SymbolPeriod.Min);
                    AddSymbolMarketDepth(s);
                    abone.Add(s); yeni++;
                }
                catch (System.Exception e) { Debug("Abonelik açılamadı: " + s + " (" + e.Message + ")"); }
            }
            // gönderim sırası: sunucu listesindekiler önce, sonra abone olunan diğerleri (hiçbiri düşmez)
            var g = new System.Collections.Generic.List<string>();
            foreach (var s in liste) if (abone.Contains(s) && !g.Contains(s)) g.Add(s);
            foreach (var s in abone) if (!g.Contains(s)) g.Add(s);
            if (g.Count > 0) syms = g;
            if (yeni > 0) Debug("Yeni derinlik aboneliği: " + yeni + " (toplam " + abone.Count + ")");
        }

        // BistMotor\ayar.json → "tvproxy": "wss://alan/ANAHTAR", "ownTok": "KOD"
        void AdresOku()
        {
            try
            {
                var yol = System.IO.Path.Combine(System.Environment.GetFolderPath(System.Environment.SpecialFolder.LocalApplicationData), "BistMotor", "ayar.json");
                var t = System.IO.File.ReadAllText(yol).Replace("\\\"", "\"");
                var p = System.Text.RegularExpressions.Regex.Match(t, "\"tvproxy\"\\s*:\\s*\"+(wss?://[^\"]+)\"");
                var o = System.Text.RegularExpressions.Regex.Match(t, "\"ownTok\"\\s*:\\s*\"+([A-Za-z0-9_\\-]+)\"");
                if (!p.Success || !o.Success) { Debug("ayar.json okunamadı (tvproxy/ownTok yok)"); return; }
                var b = p.Groups[1].Value.Replace("wss://", "https://").Replace("ws://", "http://").TrimEnd('/');
                var own = System.Uri.EscapeDataString(o.Groups[1].Value);
                url = b + "/derin?own=" + own;
                listUrl = b + "/derin-list?own=" + own;
            }
            catch (System.Exception e) { Debug("ayar.json hatası: " + e.Message); }
        }

        // Sunucudan izlenecek hisseler (düz metin: "SASA,JANTS,..."). Hata → null.
        System.Collections.Generic.List<string> ListeAl(int ms)
        {
            if (listUrl == null) return null;
            try
            {
                var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create(listUrl);
                req.Timeout = ms; req.ReadWriteTimeout = ms;
                using (var res = req.GetResponse())
                using (var rd = new System.IO.StreamReader(res.GetResponseStream(), System.Text.Encoding.UTF8))
                {
                    var t = rd.ReadToEnd().Trim();
                    var l = new System.Collections.Generic.List<string>();
                    foreach (var x in t.Split(','))
                    {
                        var s = x.Trim().ToUpperInvariant();
                        if (System.Text.RegularExpressions.Regex.IsMatch(s, "^[A-Z0-9]{2,12}$") && !l.Contains(s)) l.Add(s);
                    }
                    return l.Count > 0 ? l : null;
                }
            }
            catch (System.Exception e) { listeHata++; if (listeHata <= 3 || listeHata % 20 == 0) Debug("Liste alınamadı: " + e.Message); return null; }
        }

        static string N(object v)
        {
            var ci = System.Globalization.CultureInfo.InvariantCulture;
            return System.Convert.ToDouble(v, ci).ToString("0.####", ci);
        }

        // Son fiyat ve günlük lot: GetMarketData(sembol, alan) yansımayla bulunur (derleme hatası riski olmasın diye)
        void GmdHazirla()
        {
            gmdDenendi = true;
            try
            {
                foreach (var mi in this.GetType().GetMethods())
                {
                    if (mi.Name != "GetMarketData") continue;
                    var ps = mi.GetParameters();
                    if (ps.Length != 2 || ps[0].ParameterType != typeof(string) || !ps[1].ParameterType.IsEnum) continue;
                    var et = ps[1].ParameterType;
                    var adlar = System.Enum.GetNames(et);
                    fSon = EnumBul(et, adlar, new[] { "Last", "LastPrice", "Close", "Price" });
                    fLot = EnumBul(et, adlar, new[] { "TotalSize", "Volume", "TotalVolume", "DailyVolume", "Lot", "TotalLot", "Quantity" });
                    foreach (var ek in EKLER) { var f = EnumBul(et, adlar, new[] { ek[1] }); if (f != null) fEk.Add(new object[] { ek[0], f }); }
                    gmd = mi;
                    Debug("GetMarketData alanları: son fiyat=" + (fSon ?? "YOK") + ", lot=" + (fLot ?? "YOK") + ", ek alan: " + fEk.Count);
                    return;
                }
                Debug("GetMarketData bulunamadı — mikro motora yalnız derinlik gidecek.");
            }
            catch (System.Exception e) { Debug("GetMarketData hazırlanamadı: " + e.Message); }
        }
        static object EnumBul(System.Type et, string[] adlar, string[] aday)
        {
            foreach (var a in aday) foreach (var n in adlar) if (string.Equals(n, a, System.StringComparison.OrdinalIgnoreCase)) return System.Enum.Parse(et, n);
            return null;
        }
        string Deger(string s, object alan)
        {
            if (gmd == null || alan == null) return "null";
            try
            {
                var v = gmd.Invoke(this, new object[] { s, alan });
                if (v == null) return "null";
                var d = System.Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture);
                if (double.IsNaN(d) || double.IsInfinity(d) || d <= 0) return "null";
                return d.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture);
            }
            catch { return "null"; }
        }

        // Saniyede bir: yerel mikro motora 25 kademe (arka planda, öncekisi bitmeden yenisi gitmez)
        void YerelGonder()
        {
            if (yerelMesgul) return;
            var sb = new System.Text.StringBuilder(16384);
            sb.Append("{\"t\":").Append(System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()).Append(",\"s\":{");
            int n = 0;
            foreach (var s in syms)
            {
                var d = GetMarketDepth(s);
                if (d == null || d.BidRows == null || d.AskRows == null) continue;
                if (n > 0) sb.Append(',');
                sb.Append('"').Append(s).Append("\":{\"b\":[");
                int k = 0;
                foreach (var r in d.BidRows) { if (k >= YerelKademe) break; if (k > 0) sb.Append(','); sb.Append('[').Append(N(r.Price)).Append(',').Append(N(r.Size)).Append(']'); k++; }
                sb.Append("],\"a\":[");
                k = 0;
                foreach (var r in d.AskRows) { if (k >= YerelKademe) break; if (k > 0) sb.Append(','); sb.Append('[').Append(N(r.Price)).Append(',').Append(N(r.Size)).Append(']'); k++; }
                sb.Append("],\"l\":").Append(Deger(s, fSon)).Append(",\"v\":").Append(Deger(s, fLot));
                foreach (var e in fEk) sb.Append(",\"").Append((string)e[0]).Append("\":").Append(Deger(s, e[1]));
                sb.Append('}');
                n++;
            }
            sb.Append("}}");
            if (n == 0) return;
            var govde = sb.ToString();
            yerelMesgul = true;
            System.Threading.Tasks.Task.Run(() =>
            {
                try
                {
                    var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:47130/tick");
                    req.Method = "POST"; req.ContentType = "application/json"; req.Timeout = 2000; req.ReadWriteTimeout = 2000; req.Proxy = null;
                    var by = System.Text.Encoding.UTF8.GetBytes(govde);
                    req.ContentLength = by.Length;
                    using (var st = req.GetRequestStream()) st.Write(by, 0, by.Length);
                    using (var res = req.GetResponse()) { }
                    yerelGiden++;
                    if (yerelGiden == 1 || yerelGiden % 1800 == 0) Debug("Mikro motora gönderildi (" + yerelGiden + ". kez)");
                }
                catch (System.Exception e) { yerelHata++; if (yerelHata == 1 || yerelHata % 300 == 0) Debug("Mikro motor yanıt vermiyor (" + yerelHata + "): " + e.Message); }
                finally { yerelMesgul = false; }
            });
        }

        public override void OnTimer()
        {
            try
            {
                if (url == null) AdresOku();
                var b = bekleyen;
                if (b != null)
                {
                    bekleyen = null;
                    var l = new System.Collections.Generic.List<string>(b.Split(','));
                    Uygula(l);
                }

                var tr = System.DateTime.UtcNow.AddHours(3);
                int m = tr.Hour * 60 + tr.Minute;
                bool hafta = tr.DayOfWeek != System.DayOfWeek.Saturday && tr.DayOfWeek != System.DayOfWeek.Sunday;

                // 5 dakikada bir listeyi arka planda yenile (09:45–18:05)
                if (hafta && m >= 585 && m <= 1085 && (System.DateTime.UtcNow - sonListe).TotalMinutes >= 5)
                {
                    sonListe = System.DateTime.UtcNow;
                    System.Threading.Tasks.Task.Run(() => { var l = ListeAl(10000); if (l != null) bekleyen = string.Join(",", l); });
                }

                if (hafta && m >= 580 && m <= 1092) { try { YerelGonder(); } catch (System.Exception e) { yerelHata++; if (yerelHata == 1) Debug("Yerel gönderim hatası: " + e.Message); } }

                if (m == sonDakika) return;   // sunucuya dakikada bir
                sonDakika = m;
                if (!hafta || m < 600 || m > 1090 || url == null) return;

                var sb = new System.Text.StringBuilder();
                sb.Append("{\"v\":4,\"src\":\"matriks\",\"t\":").Append(System.DateTimeOffset.UtcNow.ToUnixTimeSeconds()).Append(",\"s\":{");
                int n = 0;
                foreach (var s in syms)
                {
                    var d = GetMarketDepth(s);
                    if (d == null || d.BidRows == null || d.AskRows == null) continue;
                    if (n > 0) sb.Append(',');
                    sb.Append('"').Append(s).Append("\":{\"b\":[");
                    int k = 0;
                    foreach (var r in d.BidRows) { if (k >= Kademe) break; if (k > 0) sb.Append(','); sb.Append('[').Append(N(r.Price)).Append(',').Append(N(r.Size)).Append(']'); k++; }
                    sb.Append("],\"a\":[");
                    k = 0;
                    foreach (var r in d.AskRows) { if (k >= Kademe) break; if (k > 0) sb.Append(','); sb.Append('[').Append(N(r.Price)).Append(',').Append(N(r.Size)).Append(']'); k++; }
                    sb.Append("]}");
                    n++;
                }
                sb.Append("}}");
                if (n == 0) { Debug("Derinlik verisi gelmedi (paket derinlik içeriyor mu?)"); return; }

                var hedef = url + "&d=" + tr.ToString("yyyy-MM-dd") + "&m=" + m + "&n=" + n;
                var govde = sb.ToString();
                System.Threading.Tasks.Task.Run(() =>
                {
                    try
                    {
                        using (var wc = new System.Net.WebClient())
                        {
                            wc.Encoding = System.Text.Encoding.UTF8;
                            wc.Headers[System.Net.HttpRequestHeader.ContentType] = "application/json";
                            wc.UploadString(hedef, "POST", govde);
                        }
                        gonderilen++;
                        if (gonderilen == 1 || gonderilen % 30 == 0) Debug("Gönderildi: " + n + " hisse (" + gonderilen + ". kez)");
                    }
                    catch (System.Exception e) { hata++; if (hata <= 3 || hata % 20 == 0) Debug("Gönderim hatası: " + e.Message); }
                });
            }
            catch (System.Exception e) { Debug("Derinlik okuma hatası: " + e.Message); }
        }

        public override void OnStopped() { Debug("Pusula Derinlik durdu. Sunucuya: " + gonderilen + ", mikro motora: " + yerelGiden + ", hata: " + hata + "/" + yerelHata + ", abonelik: " + abone.Count); }
    }
}
