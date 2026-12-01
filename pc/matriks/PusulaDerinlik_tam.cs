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

        System.Collections.Generic.List<string> syms = new System.Collections.Generic.List<string>();     // gönderilecekler (sunucunun son listesi)
        System.Collections.Generic.HashSet<string> abone = new System.Collections.Generic.HashSet<string>(); // derinlik aboneliği açılmış olanlar
        string url = null, listUrl = null;
        volatile string bekleyen = null;   // arka planda gelen liste, bir sonraki OnTimer'da uygulanır
        System.DateTime sonListe = System.DateTime.MinValue;
        int hata = 0, gonderilen = 0, listeHata = 0;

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
            SetTimerInterval(Saniye);
            Debug("Pusula Derinlik v3: " + abone.Count + " hisse, " + Kademe + " kademe, " + Saniye + " sn. Sunucu: " + (url == null ? "BULUNAMADI" : "hazır"));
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

                if (!hafta || m < 600 || m > 1090 || url == null) return;

                var sb = new System.Text.StringBuilder();
                sb.Append("{\"v\":3,\"src\":\"matriks\",\"t\":").Append(System.DateTimeOffset.UtcNow.ToUnixTimeSeconds()).Append(",\"s\":{");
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

        public override void OnStopped() { Debug("Pusula Derinlik durdu. Gönderilen: " + gonderilen + ", hata: " + hata + ", abonelik: " + abone.Count); }
    }
}
