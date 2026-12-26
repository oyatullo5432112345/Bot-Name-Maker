package main

import (
	"context"
	"encoding/json"
	"log"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/pion/webrtc/v4"
)

const versiya = "1.1"

// Aloqa — sayt bilan bitta chiquvchi ulanish: maktab routerida port ochilmaydi, tashqaridan bu kompyuterga kirib bo'lmaydi.
// Shu yo'ldan faqat ulanish xabarlari yuradi, tasvir kuzatuvchining brauzeriga to'g'ridan-to'g'ri ketadi.
type Aloqa struct {
	ombor  *Ombor
	server string

	mu      sync.Mutex
	holat   string // "" — ulangan
	maktab  string
	uz      context.CancelFunc
	ws      *websocket.Conn
	ochiq   map[string]*Korsatish
	navbat  map[string]int // kamera ochilguncha yopilgan bo'lsa, eski ochish bekor bo'ladi
	yozish  sync.Mutex
	uygotar chan struct{}
}

type xabar struct {
	T      string      `json:"t"`
	Kam    string      `json:"kam"`
	Kor    string      `json:"kor"` // kuzatuvchi: bitta kamerani bir necha kishi ko'rishi mumkin
	Maktab string      `json:"maktab"`
	Matn   string      `json:"matn"`
	Ekran  bool        `json:"ekran"`
	X      float64     `json:"x"`
	Y      float64     `json:"y"`
	Z      float64     `json:"z"`
	Ice    []iceServer `json:"ice"`
	Data   struct {
		Sdp *webrtc.SessionDescription `json:"sdp"`
		Ice *webrtc.ICECandidateInit   `json:"ice"`
	} `json:"data"`
}

// iceServer: brauzer sozlamasida urls bitta matn ham bo'lishi mumkin
type iceServer struct {
	Urls       json.RawMessage `json:"urls"`
	Username   string          `json:"username"`
	Credential string          `json:"credential"`
}

func iceOch(l []iceServer) []webrtc.ICEServer {
	var n []webrtc.ICEServer
	for _, s := range l {
		var bitta string
		var kop []string
		if json.Unmarshal(s.Urls, &bitta) == nil {
			kop = []string{bitta}
		} else if json.Unmarshal(s.Urls, &kop) != nil {
			continue
		}
		x := webrtc.ICEServer{URLs: kop}
		if s.Username != "" {
			x.Username, x.Credential = s.Username, s.Credential
		}
		n = append(n, x)
	}
	return n
}

func aloqaYangi(o *Ombor, server string) *Aloqa {
	return &Aloqa{ombor: o, server: server, holat: "Ulanmoqda", ochiq: map[string]*Korsatish{}, navbat: map[string]int{}, uygotar: make(chan struct{}, 1)}
}

func (a *Aloqa) Holat() (holat, maktab string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.holat, a.maktab
}

// Yangila: kalit yoki kameralar o'zgardi, qaytadan ulanadi.
func (a *Aloqa) Yangila() {
	a.mu.Lock()
	if a.uz != nil {
		a.uz()
	}
	a.mu.Unlock()
	select {
	case a.uygotar <- struct{}{}:
	default:
	}
}

func (a *Aloqa) qoy(h string) { a.mu.Lock(); a.holat = h; a.mu.Unlock() }

func (a *Aloqa) Yur() {
	for {
		kut := 5 * time.Second
		if a.ombor.Ol().Kalit == "" {
			a.qoy("Kalit kiritilmagan")
			kut = time.Hour
		} else if rad := a.ulan(); rad {
			kut = 10 * time.Minute // kalit noto'g'ri: serverni bezovta qilmaymiz
		}
		select {
		case <-a.uygotar:
		case <-time.After(kut):
		}
	}
}

func (a *Aloqa) yoz(v any) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	a.mu.Lock()
	ws := a.ws
	a.mu.Unlock()
	if ws == nil {
		return
	}
	a.yozish.Lock()
	defer a.yozish.Unlock()
	ctx, uz := context.WithTimeout(context.Background(), 10*time.Second)
	defer uz()
	_ = ws.Write(ctx, websocket.MessageText, b)
}

func (a *Aloqa) ulan() (rad bool) {
	ctx, uz := context.WithCancel(context.Background())
	defer uz()
	a.mu.Lock()
	a.uz, a.holat = uz, "Ulanmoqda"
	a.mu.Unlock()
	dctx, dbekor := context.WithTimeout(ctx, 60*time.Second) // Render uxlab qolgan bo'lsa, uyg'onishiga vaqt
	ws, _, err := websocket.Dial(dctx, strings.Replace(a.server, "http", "ws", 1)+"/api/kuzatuv/ws", nil)
	dbekor()
	if err != nil {
		log.Printf("sayt bilan aloqa yo'q: %v", err)
		a.qoy("Sayt bilan aloqa yo'q. Internetni tekshiring")
		return false
	}
	ws.SetReadLimit(256 << 10)
	defer ws.CloseNow()
	s := a.ombor.Ol()
	a.mu.Lock()
	a.ws = ws
	a.mu.Unlock()
	defer func() {
		a.mu.Lock()
		a.ws = nil
		l := a.ochiq
		a.ochiq = map[string]*Korsatish{}
		for id := range a.navbat {
			a.navbat[id]++
		}
		a.mu.Unlock()
		for _, k := range l {
			k.Yop()
		}
	}()
	royxat := []map[string]any{}
	for _, k := range s.Kameralar {
		royxat = append(royxat, map[string]any{"id": k.ID, "nom": k.Nom, "ptz": k.PTZ, "aniq": k.Aniq != ""})
	}
	a.yoz(map[string]any{"t": "kameralar", "token": s.Kalit, "versiya": versiya, "royxat": royxat})
	go func() { // o'lik ulanishni payqash uchun
		for {
			select {
			case <-ctx.Done():
				return
			case <-time.After(30 * time.Second):
				p, bekor := context.WithTimeout(ctx, 15*time.Second)
				err := ws.Ping(p)
				bekor()
				if err != nil {
					uz()
					return
				}
			}
		}
	}()
	for {
		_, b, err := ws.Read(ctx)
		if err != nil {
			if !rad {
				a.qoy("Aloqa uzildi, qayta ulanmoqda")
			}
			return rad
		}
		var x xabar
		if json.Unmarshal(b, &x) != nil {
			continue
		}
		switch x.T {
		case "tayyor":
			a.mu.Lock()
			a.holat, a.maktab = "", x.Maktab
			a.mu.Unlock()
		case "xato":
			rad = true
			a.qoy(x.Matn)
		default:
			a.kamera(x)
		}
	}
}

func (a *Aloqa) kamera(x xabar) {
	a.mu.Lock()
	k := a.ochiq[x.Kor]
	if x.T == "boshla" || x.T == "tugat" {
		a.navbat[x.Kor]++
		delete(a.ochiq, x.Kor)
	}
	n := a.navbat[x.Kor]
	a.mu.Unlock()
	switch x.T {
	case "boshla":
		if k != nil {
			k.Yop()
		}
		go a.och(x.Kam, x.Kor, n, iceOch(x.Ice))
	case "tugat":
		if k != nil {
			k.Yop()
		}
	case "signal":
		if k != nil {
			if err := k.Signal(x.Data.Sdp, x.Data.Ice); err != nil && x.Data.Sdp != nil {
				log.Printf("ulanish: %v", err)
				a.yoz(map[string]any{"t": "holat", "kam": x.Kam, "kor": x.Kor, "kamera": false, "sabab": xatoKodi(err)})
			}
		}
	case "korinish":
		if k != nil {
			go k.Aniqlik(x.Ekran)
		}
	case "bur":
		if k != nil && k.burish != nil {
			k.burish.Yon(x.X, x.Y, x.Z)
		}
	}
}

func (a *Aloqa) och(id, kor string, n int, ice []webrtc.ICEServer) {
	holat := func(sabab string) {
		a.yoz(map[string]any{"t": "holat", "kam": id, "kor": kor, "kamera": sabab == "", "sabab": sabab})
	}
	k, bor := a.ombor.Kamera(id)
	if !bor {
		holat("ulanmadi")
		return
	}
	// Yo'l nomzodlari taklifdan keyin ketadi
	kutgan := make(chan struct{})
	s, err := korsat(k, ice, func(m map[string]any) {
		<-kutgan
		if h, bor := m["holat"]; bor {
			holat(h.(string))
			return
		}
		a.yoz(map[string]any{"t": "signal", "kam": id, "kor": kor, "data": m})
	})
	if err != nil {
		log.Printf("%s ochilmadi: %v", k.Nom, err)
		close(kutgan)
		holat(xatoKodi(err))
		return
	}
	a.mu.Lock()
	kerak := a.navbat[kor] == n && a.ws != nil
	if kerak {
		a.ochiq[kor] = s
	}
	a.mu.Unlock()
	if !kerak {
		close(kutgan)
		s.Yop()
		return
	}
	a.yoz(map[string]any{"t": "signal", "kam": id, "kor": kor, "data": map[string]any{"sdp": s.pc.LocalDescription()}})
	close(kutgan)
}
