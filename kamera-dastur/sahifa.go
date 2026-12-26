package main

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

//go:embed sahifa.html
var html []byte

type rad string

func (r rad) Error() string { return string(r) }

// Kompyuterda ochilgan begona sayt bu sahifaga so'rov yubora olmasin: manzil ham, maxsus sarlavha ham tekshiriladi.
func ozimizdan(r *http.Request, hop string) bool {
	_, port, _ := net.SplitHostPort(hop)
	if r.Host != hop && r.Host != "localhost:"+port {
		return false
	}
	return r.Method == http.MethodGet && r.URL.Path == "/" || r.Header.Get("X-Talim") == "1"
}

func sahifalar(o *Ombor, a *Aloqa, hop string) http.Handler {
	mux := http.NewServeMux()
	amal := func(yol string, f func(r *http.Request) (any, error)) {
		mux.HandleFunc(yol, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			j, err := f(r)
			if err != nil {
				w.WriteHeader(http.StatusBadRequest)
				j = map[string]string{"xato": sababi(err)}
			}
			_ = json.NewEncoder(w).Encode(j)
		})
	}
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("X-Frame-Options", "DENY")
		_, _ = w.Write(html)
	})
	amal("GET /holat", func(*http.Request) (any, error) {
		s := o.Ol()
		h, m := a.Holat()
		l := []map[string]any{}
		for _, k := range s.Kameralar {
			l = append(l, map[string]any{"id": k.ID, "nom": k.Nom, "manzil": k.Manzil, "ptz": k.PTZ})
		}
		return map[string]any{"kalit": s.Kalit != "", "holat": h, "maktab": m, "kameralar": l, "oziyonar": oziyonar(), "windows": oziYonadi}, nil
	})
	amal("POST /kalit", func(r *http.Request) (any, error) {
		var b struct{ Kalit string }
		if err := oqi(r, &b); err != nil {
			return nil, err
		}
		b.Kalit = strings.TrimSpace(b.Kalit)
		if len(b.Kalit) < 20 || len(b.Kalit) > 200 {
			return nil, rad("Kalitni saytdan to'liq ko'chiring")
		}
		return struct{}{}, o.Ozgartir(func(s *Sozlama) { s.Kalit = b.Kalit })
	})
	amal("POST /qidir", func(*http.Request) (any, error) { return qidir() })
	amal("POST /qurilma", func(r *http.Request) (any, error) {
		var b struct{ Manzil, Login, Parol string }
		if err := oqi(r, &b); err != nil {
			return nil, err
		}
		l, err := qurilma(strings.TrimSpace(b.Manzil), strings.TrimSpace(b.Login), b.Parol)
		if err != nil {
			return nil, err
		}
		bor := map[string]bool{}
		for _, k := range o.Ol().Kameralar {
			bor[k.Tez] = true
		}
		var yangi []Kamera
		for _, k := range l {
			if !bor[k.Tez] {
				k.ID = tasodif(8)
				yangi = append(yangi, k)
			}
		}
		if len(yangi) == 0 {
			return nil, rad("Bu kamera allaqachon qo'shilgan")
		}
		return len(yangi), o.Ozgartir(func(s *Sozlama) {
			for _, k := range yangi {
				if k.Nom = strings.TrimSpace(k.Nom); k.Nom == "" || len([]rune(k.Nom)) > 40 {
					k.Nom = fmt.Sprintf("Kamera %d", len(s.Kameralar)+1)
				}
				s.Kameralar = append(s.Kameralar, k)
			}
		})
	})
	amal("POST /nom", func(r *http.Request) (any, error) {
		var b struct{ ID, Nom string }
		if err := oqi(r, &b); err != nil {
			return nil, err
		}
		nom := []rune(strings.TrimSpace(b.Nom))
		if len(nom) == 0 || len(nom) > 40 {
			return nil, rad("Nom 1 dan 40 belgigacha bo'lsin")
		}
		return struct{}{}, o.Ozgartir(func(s *Sozlama) {
			for i := range s.Kameralar {
				if s.Kameralar[i].ID == b.ID {
					s.Kameralar[i].Nom = string(nom)
				}
			}
		})
	})
	amal("POST /olib", func(r *http.Request) (any, error) {
		var b struct{ ID string }
		if err := oqi(r, &b); err != nil {
			return nil, err
		}
		return struct{}{}, o.Ozgartir(func(s *Sozlama) {
			var l []Kamera
			for _, k := range s.Kameralar {
				if k.ID != b.ID {
					l = append(l, k)
				}
			}
			s.Kameralar = l
		})
	})
	amal("POST /oziyonar", func(r *http.Request) (any, error) {
		var b struct{ Yoq bool }
		if err := oqi(r, &b); err != nil {
			return nil, err
		}
		return struct{}{}, oziyonarQoy(b.Yoq)
	})
	amal("POST /toxta", func(*http.Request) (any, error) {
		time.AfterFunc(300*time.Millisecond, func() { os.Exit(0) })
		return struct{}{}, nil
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !ozimizdan(r, hop) {
			http.Error(w, "ruxsat yo'q", http.StatusForbidden)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func oqi(r *http.Request, v any) error {
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 8<<10)).Decode(v)
}

func sababi(err error) string {
	var r rad
	switch {
	case errors.As(err, &r):
		return string(r)
	case errors.Is(err, errParol):
		return "Kamera login yoki parolni qabul qilmadi"
	case errors.Is(err, errKodek):
		return "Kamera sozlamasida video turini H.264 qiling"
	}
	var tarmoq net.Error
	if errors.As(err, &tarmoq) {
		return "Kamera javob bermadi. Manzilini va shu tarmoqda ekanini tekshiring"
	}
	return "Bo'lmadi: " + err.Error()
}

// qurilma manzil bo'yicha kameralarni topadi: rtsp havola, ONVIF yoki Hikvision'ning o'z yo'li.
// Har bir usul parolni bir martadan sinaydi, kamera bloklanib qolmaydi.
func qurilma(manzil, login, parol string) ([]Kamera, error) {
	if manzil == "" {
		return nil, rad("Kamera manzilini yozing")
	}
	if strings.HasPrefix(manzil, "rtsp://") || strings.HasPrefix(manzil, "rtsps://") {
		u, err := url.Parse(manzil)
		if err != nil {
			return nil, rad("Havola noto'g'ri")
		}
		if u.User != nil {
			login = u.User.Username()
			parol, _ = u.User.Password()
		}
		k := Kamera{Tur: "rtsp", Manzil: u.Host, Login: login, Parol: parol, Tez: tozaRTSP(manzil, "")}
		return []Kamera{k}, sina(k)
	}
	if strings.ContainsAny(manzil, "/?#@ ") {
		return nil, rad("Manzil 192.168.1.64 kabi bo'lsin")
	}
	hop := manzil
	if _, _, err := net.SplitHostPort(manzil); err != nil {
		hop = net.JoinHostPort(manzil, "80")
	}
	l, onvifXato := (&onvif{hop: hop, login: login, parol: parol}).kameralar()
	if onvifXato != nil {
		var err error
		if l, err = hikKameralar(hop, login, parol); err != nil {
			if errors.Is(err, errParol) {
				return nil, err
			}
			return nil, onvifXato
		}
	}
	if len(l) == 0 {
		return nil, rad("Bu manzilda kamera topilmadi")
	}
	return l, sina(l[0])
}

func sina(k Kamera) error {
	m, err := manbaOch(k, k.Tez)
	if err == nil {
		m.Yop()
	}
	return err
}
