package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestDigest(t *testing.T) { // RFC 2617, 3.5-bo'limdagi namuna
	s, err := digestJavob(`Digest realm="testrealm@host.com", qop="auth,auth-int", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41"`,
		"GET", "/dir/index.html", "Mufasa", "Circle Of Life", "0a4f113b")
	if err != nil || !strings.Contains(s, `response="6629fae49393a05397450978507c4ef1"`) {
		t.Fatal(s, err)
	}
}

func TestTozaRTSP(t *testing.T) {
	for _, x := range [][3]string{
		{"rtsp://a:b@10.0.0.5:554/s?x=1", "192.168.1.9:80", "rtsp://192.168.1.9:554/s?x=1"},
		{"rtsp://a:b@10.0.0.5/s", "", "rtsp://10.0.0.5/s"},
		{"http://10.0.0.5/s", "", ""},
	} {
		if v := tozaRTSP(x[0], x[1]); v != x[2] {
			t.Errorf("%s: %s", x[0], v)
		}
	}
}

func TestTanla(t *testing.T) {
	k := tanla([]oqim{{uri: "4k", eni: 3840}, {uri: "hd", eni: 1920, h264: true}, {uri: "sub", eni: 640, h264: true, ptz: true, profil: "p"}, {uri: "o'rta", eni: 1280, h264: true}})
	if k.Tez != "o'rta" || k.Aniq != "hd" || !k.PTZ || k.Profil != "p" {
		t.Fatalf("%+v", k)
	}
	if k := tanla([]oqim{{uri: "h265", eni: 2560}}); k.Tez != "h265" || k.Aniq != "" {
		t.Fatalf("%+v", k)
	}
}

func TestBurishOziToxtaydi(t *testing.T) {
	var mu sync.Mutex
	var l []yonalish
	b := burishBoshla(func(x, y, z float64) error { mu.Lock(); l = append(l, yonalish{x, y, z}); mu.Unlock(); return nil })
	defer b.Yop()
	b.Yon(5, 0, 0) // chegaradan katta qiymat ham kesiladi, keyin xabar kelmaydi
	time.Sleep(burishMuddat + 500*time.Millisecond)
	mu.Lock()
	defer mu.Unlock()
	if len(l) != 2 || l[0] != (yonalish{1, 0, 0}) || l[1] != (yonalish{}) {
		t.Fatal(l)
	}
}

func soxtaOnvif(t *testing.T) (string, func() string) {
	var mu sync.Mutex
	var oxirgi string
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		q := string(b)
		j := ""
		switch {
		case strings.Contains(q, "GetSystemDateAndTime"):
			v := time.Now().UTC().Add(-3 * time.Hour)
			j = fmt.Sprintf(`<GetSystemDateAndTimeResponse><SystemDateAndTime><UTCDateTime><Time><Hour>%d</Hour><Minute>%d</Minute><Second>%d</Second></Time><Date><Year>%d</Year><Month>%d</Month><Day>%d</Day></Date></UTCDateTime></SystemDateAndTime></GetSystemDateAndTimeResponse>`, v.Hour(), v.Minute(), v.Second(), v.Year(), v.Month(), v.Day())
		case !strings.Contains(q, "<Username>kuzat</Username>"):
			w.WriteHeader(400)
			j = "<Fault>NotAuthorized</Fault>"
		case strings.Contains(q, "GetCapabilities"):
			j = `<GetCapabilitiesResponse><Capabilities><Media><XAddr>http://10.9.9.9/onvif/media</XAddr></Media><PTZ><XAddr>http://10.9.9.9/onvif/ptz</XAddr></PTZ></Capabilities></GetCapabilitiesResponse>`
		case strings.Contains(q, "GetProfiles"):
			p := func(tok, manba string, eni int, ptz string) string {
				return fmt.Sprintf(`<Profiles token="%s"><VideoSourceConfiguration><SourceToken>%s</SourceToken></VideoSourceConfiguration><VideoEncoderConfiguration><Encoding>H264</Encoding><Resolution><Width>%d</Width></Resolution></VideoEncoderConfiguration>%s</Profiles>`, tok, manba, eni, ptz)
			}
			j = `<GetProfilesResponse>` + p("m1", "v1", 1920, `<PTZConfiguration token="z"><NodeToken>n</NodeToken></PTZConfiguration>`) + p("s1", "v1", 640, "") + p("m2", "v2", 1280, "") + `</GetProfilesResponse>`
		case strings.Contains(q, "GetStreamUri"):
			tok := q[strings.Index(q, "<ProfileToken>")+14 : strings.Index(q, "</ProfileToken>")]
			j = `<GetStreamUriResponse><MediaUri><Uri>rtsp://10.9.9.9:554/` + tok + `</Uri></MediaUri></GetStreamUriResponse>`
		default:
			mu.Lock()
			oxirgi = r.URL.Path + " " + q[strings.Index(q, "<s:Body>")+8:strings.Index(q, "</s:Body>")]
			mu.Unlock()
		}
		fmt.Fprintf(w, `<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"><s:Body>%s</s:Body></s:Envelope>`, j)
	}))
	t.Cleanup(s.Close)
	return strings.TrimPrefix(s.URL, "http://"), func() string { mu.Lock(); defer mu.Unlock(); return oxirgi }
}

func TestOnvif(t *testing.T) {
	hop, oxirgi := soxtaOnvif(t)
	o := &onvif{hop: hop, login: "kuzat", parol: "x"}
	l, err := o.kameralar()
	if err != nil || len(l) != 2 {
		t.Fatal(l, err)
	}
	if o.farq > -2*time.Hour {
		t.Error("kamera soati hisobga olinmadi", o.farq)
	}
	k := l[0]
	if k.Tez != "rtsp://127.0.0.1:554/s1" || k.Aniq != "rtsp://127.0.0.1:554/m1" || !k.PTZ || k.Profil != "m1" || k.PTZURL != "http://"+hop+"/onvif/ptz" || l[1].PTZ {
		t.Errorf("%+v", l)
	}
	bur := onvifBuruvchi(k)
	if err := bur(0.5, 0, 0); err != nil || !strings.Contains(oxirgi(), `ContinuousMove`) || !strings.Contains(oxirgi(), `x="0.50" y="0.00"`) {
		t.Error(err, oxirgi())
	}
	if err := bur(0, 0, 0); err != nil || !strings.Contains(oxirgi(), "/onvif/ptz <Stop ") {
		t.Error(err, oxirgi())
	}
	if _, err := (&onvif{hop: hop, login: "boshqa"}).kameralar(); err != errParol {
		t.Error("parol xatosi kutilgan edi", err)
	}
}

func TestSahifaBegonaSaytgaYopiq(t *testing.T) {
	t.Setenv("TALIM_KAMERA_PAPKA", t.TempDir())
	o, err := omborOch()
	if err != nil {
		t.Fatal(err)
	}
	_ = o.Ozgartir(func(s *Sozlama) { s.Kameralar = []Kamera{{ID: "a", Nom: "Eshik", Login: "u", Parol: "juda-maxfiy"}} })
	h := sahifalar(o, aloqaYangi(o, ""), "127.0.0.1:8790")
	sora := func(host, sar string) (int, string) {
		r := httptest.NewRequest("GET", "/holat", nil)
		r.Host = host
		if sar != "" {
			r.Header.Set("X-Talim", sar)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}
	if c, _ := sora("yomon.example:8790", "1"); c != 403 {
		t.Error("boshqa manzil", c)
	}
	if c, _ := sora("127.0.0.1:8790", ""); c != 403 {
		t.Error("sarlavhasiz", c)
	}
	if c, b := sora("127.0.0.1:8790", "1"); c != 200 || strings.Contains(b, "maxfiy") || !strings.Contains(b, "Eshik") {
		t.Error(c, b)
	}
	if _, _, err := net.SplitHostPort(sahifa); err != nil || !strings.HasPrefix(sahifa, "127.0.0.1:") {
		t.Error("sahifa faqat shu kompyuterda ochilishi kerak")
	}
}
