package main

import (
	"errors"
	"log"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/bluenviron/gortsplib/v5"
	"github.com/bluenviron/gortsplib/v5/pkg/base"
	"github.com/bluenviron/gortsplib/v5/pkg/description"
	"github.com/bluenviron/gortsplib/v5/pkg/format"
	"github.com/bluenviron/gortsplib/v5/pkg/format/rtph264"
	"github.com/bluenviron/gortsplib/v5/pkg/format/rtph265"
	"github.com/bluenviron/gortsplib/v5/pkg/liberrors"
	"github.com/bluenviron/mediacommon/v2/pkg/codecs/h264"
	"github.com/bluenviron/mediacommon/v2/pkg/codecs/h265"
	"github.com/pion/rtp"
	"github.com/pion/webrtc/v4"
)

const qaytaUlanish = 4 * time.Second

const paketHajmi = 1180 // bo'laklangan UDP paketlarni mobil tarmoqlar tashlab yuboradi

var errKodek = errors.New("kamera H.264 yoki H.265 tasvir bermayapti")

// Manba — kameradan ochilgan RTSP oqimi. Hech narsa diskka yozilmaydi.
type Manba struct {
	c     *gortsplib.Client
	d     *description.Session
	media *description.Media
	f264  *format.H264
	f265  *format.H265
}

func manbaOch(k Kamera, manzil string) (*Manba, error) {
	u, err := base.ParseURL(manzil)
	if err != nil {
		return nil, err
	}
	if k.Login != "" {
		u.User = url.UserPassword(k.Login, k.Parol)
	}
	tcp := gortsplib.ProtocolTCP
	m := &Manba{c: &gortsplib.Client{Scheme: u.Scheme, Host: u.Host, Protocol: &tcp, ReadTimeout: 8 * time.Second, WriteTimeout: 8 * time.Second}}
	if err := m.c.Start(); err != nil {
		return nil, err
	}
	m.d, _, err = m.c.Describe(u)
	if err != nil {
		m.c.Close()
		var kod liberrors.ErrClientBadStatusCode
		if errors.As(err, &kod) && kod.Code == base.StatusUnauthorized {
			return nil, errParol
		}
		return nil, err
	}
	if m.media = m.d.FindFormat(&m.f264); m.media == nil {
		if m.media = m.d.FindFormat(&m.f265); m.media == nil {
			m.c.Close()
			return nil, errKodek
		}
	}
	return m, nil
}

func (m *Manba) Kodek() string {
	if m.f264 != nil {
		return webrtc.MimeTypeH264
	}
	return webrtc.MimeTypeH265
}

func (m *Manba) Yop() { m.c.Close() }

// Yur paketlarni brauzer qabul qiladigan hajmda qayta bo'lib, yoz ga beradi.
func (m *Manba) Yur(yoz func(*rtp.Packet)) error {
	if _, err := m.c.Setup(m.d.BaseURL, m.media, 0, 0); err != nil {
		return err
	}
	var och func(*rtp.Packet) ([][]byte, uint32, error)
	var bol func([][]byte) ([]*rtp.Packet, error)
	var forma format.Format
	var kalit func([][]byte) bool
	var bosh func() [][]byte
	if m.f264 != nil {
		d, err := m.f264.CreateDecoder()
		if err != nil {
			return err
		}
		e := &rtph264.Encoder{PayloadMaxSize: paketHajmi, PacketizationMode: 1}
		if err := e.Init(); err != nil {
			return err
		}
		och, bol, forma, kalit = d.Decode2, e.Encode, m.f264, h264.IsRandomAccess
		bosh = func() [][]byte { s, p := m.f264.SafeParams(); return [][]byte{s, p} }
	} else {
		d, err := m.f265.CreateDecoder()
		if err != nil {
			return err
		}
		e := &rtph265.Encoder{PayloadMaxSize: paketHajmi}
		if err := e.Init(); err != nil {
			return err
		}
		och, bol, forma, kalit = d.Decode2, e.Encode, m.f265, h265.IsRandomAccess
		bosh = func() [][]byte { v, s, p := m.f265.SafeParams(); return [][]byte{v, s, p} }
	}
	boshlandi := false
	m.c.OnPacketRTP(m.media, forma, func(p *rtp.Packet) {
		au, vaqt, err := och(p)
		if err != nil {
			return
		}
		if kalit(au) {
			boshlandi = true
			au = parametrli(bosh(), au)
		}
		if !boshlandi {
			return
		}
		l, err := bol(au)
		if err != nil {
			return
		}
		for _, x := range l {
			x.Timestamp = vaqt
			yoz(x)
		}
	})
	_, err := m.c.Play(nil)
	return err
}

// parametrli: ko'p kameralar tasvir parametrlarini faqat boshida beradi, brauzerga esa har kalit kadrda kerak.
func parametrli(bosh, au [][]byte) [][]byte {
	natija := make([][]byte, 0, len(bosh)+len(au))
	for _, n := range bosh {
		if len(n) == 0 {
			continue
		}
		bor := false
		for _, x := range au {
			if string(x) == string(n) {
				bor = true
			}
		}
		if !bor {
			natija = append(natija, n)
		}
	}
	return append(natija, au...)
}

// Korsatish — bitta kuzatuvchiga bitta kameraning jonli tasviri.
type Korsatish struct {
	k       Kamera
	yubor   func(map[string]any)
	pc      *webrtc.PeerConnection
	trek    *webrtc.TrackLocalStaticRTP
	burish  *Burish
	mu      sync.Mutex
	manba   *Manba
	nomzod  []webrtc.ICECandidateInit
	yopildi bool
	// Oqim almashganda (Tez / Aniq) brauzer uchun raqam va vaqt uzluksiz davom etadi
	ketma  uint16
	asos   uint32
	oxirgi uint32
	kelgan time.Time
}

func xatoKodi(err error) string {
	switch {
	case errors.Is(err, errParol):
		return "parol"
	case errors.Is(err, errKodek), errors.Is(err, webrtc.ErrUnsupportedCodec):
		return "kodek"
	}
	return "ulanmadi"
}

// korsat ulanish taklifini tayyorlaydi; uni chaqirgan joy yuboradi.
func korsat(k Kamera, ice []webrtc.ICEServer, yubor func(map[string]any)) (*Korsatish, error) {
	m, err := manbaOch(k, k.Tez)
	if err != nil {
		return nil, err
	}
	s := &Korsatish{k: k, yubor: yubor, manba: m}
	if s.pc, err = webrtc.NewPeerConnection(webrtc.Configuration{ICEServers: ice}); err != nil {
		m.Yop()
		return nil, err
	}
	if s.trek, err = webrtc.NewTrackLocalStaticRTP(webrtc.RTPCodecCapability{MimeType: m.Kodek(), ClockRate: 90000}, "video", "kamera"); err == nil {
		_, err = s.pc.AddTransceiverFromTrack(s.trek, webrtc.RTPTransceiverInit{Direction: webrtc.RTPTransceiverDirectionSendonly})
	}
	if err != nil {
		s.Yop()
		return nil, err
	}
	s.pc.OnICECandidate(func(c *webrtc.ICECandidate) {
		if c != nil {
			yubor(map[string]any{"ice": c.ToJSON()})
		}
	})
	var bir sync.Once
	s.pc.OnConnectionStateChange(func(h webrtc.PeerConnectionState) {
		if h == webrtc.PeerConnectionStateConnected {
			bir.Do(func() { go s.yurit(m) }) // tasvir ulangandan keyin so'raladi: birinchi kadr to'liq bo'ladi
		}
	})
	if k.PTZ {
		bur := onvifBuruvchi(k)
		if k.Tur == "hik" {
			bur = func(x, y, z float64) error { return hikBur(k, x, y, z) }
		}
		s.burish = burishBoshla(bur)
	}
	taklif, err := s.pc.CreateOffer(nil)
	if err == nil {
		err = s.pc.SetLocalDescription(taklif)
	}
	if err != nil {
		s.Yop()
		return nil, err
	}
	return s, nil
}

// yurit oqimni uzatadi. Kamera uzilib qolsa, kuzatuv ochiq turguncha qayta ulanib ko'radi.
func (s *Korsatish) yurit(m *Manba) {
	for {
		err := m.Yur(func(p *rtp.Packet) { s.yoz(m, p) })
		if err == nil {
			err = m.c.Wait()
		}
		if !s.oziniki(m) {
			return
		}
		log.Printf("%s: oqim uzildi: %v", s.k.Nom, err)
		s.yubor(map[string]any{"holat": "ulanmadi"})
		m.Yop()
		var yangi *Manba
		for yangi == nil {
			time.Sleep(qaytaUlanish)
			if !s.oziniki(m) {
				return
			}
			yangi, err = manbaOch(s.k, s.k.Tez)
			if errors.Is(err, errParol) { // noto'g'ri parolni takrorlash kamerani bloklab qo'yadi
				s.yubor(map[string]any{"holat": "parol"})
				return
			}
		}
		if !s.almashtir(m, yangi) {
			return
		}
		s.yubor(map[string]any{"holat": ""})
		m = yangi
	}
}

func (s *Korsatish) oziniki(m *Manba) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.manba == m && !s.yopildi
}

// almashtir: eski o'rniga yangi oqimni qo'yadi. Kodeki boshqa bo'lsa yoki kuzatuv yopilgan bo'lsa, yangisi yopiladi.
func (s *Korsatish) almashtir(eski, yangi *Manba) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.yopildi || s.manba != eski || yangi.Kodek() != s.trek.Codec().MimeType {
		yangi.Yop()
		return false
	}
	s.manba = yangi
	return true
}

func (s *Korsatish) yoz(m *Manba, p *rtp.Packet) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.manba != m || s.yopildi {
		return
	}
	if s.kelgan.IsZero() {
		s.asos = -p.Timestamp
	}
	vaqt := p.Timestamp + s.asos
	if d := int32(vaqt - s.oxirgi); !s.kelgan.IsZero() && (d < 0 || d > 90000*10) {
		s.asos += s.oxirgi + uint32(time.Since(s.kelgan).Seconds()*90000) + 1 - vaqt
		vaqt = p.Timestamp + s.asos
	}
	s.ketma++
	s.oxirgi, s.kelgan = vaqt, time.Now()
	p.Timestamp, p.SequenceNumber = vaqt, s.ketma
	_ = s.trek.WriteRTP(p)
}

// Aniqlik: tiniq yoki tez oqimga o'tadi. Kodeki boshqa bo'lsa, hozirgisi qoladi.
func (s *Korsatish) Aniqlik(aniq bool) {
	manzil := s.k.Tez
	if aniq && s.k.Aniq != "" {
		manzil = s.k.Aniq
	}
	s.mu.Lock()
	eski := s.manba
	s.mu.Unlock()
	m, err := manbaOch(s.k, manzil)
	if err != nil {
		log.Printf("%s: oqim almashmadi: %v", s.k.Nom, err)
		return
	}
	if s.almashtir(eski, m) {
		eski.Yop()
		go s.yurit(m)
	}
}

func (s *Korsatish) Signal(sdp *webrtc.SessionDescription, ice *webrtc.ICECandidateInit) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if ice != nil {
		if s.pc.RemoteDescription() == nil {
			s.nomzod = append(s.nomzod, *ice)
			return nil
		}
		return s.pc.AddICECandidate(*ice)
	}
	if sdp == nil {
		return nil
	}
	if !strings.Contains(strings.ToUpper(sdp.SDP), strings.ToUpper(strings.TrimPrefix(s.trek.Codec().MimeType, "video/"))) {
		return errKodek
	}
	if err := s.pc.SetRemoteDescription(*sdp); err != nil {
		return err
	}
	for _, c := range s.nomzod {
		_ = s.pc.AddICECandidate(c)
	}
	s.nomzod = nil
	return nil
}

func (s *Korsatish) Yop() {
	s.mu.Lock()
	if s.yopildi {
		s.mu.Unlock()
		return
	}
	s.yopildi = true
	m := s.manba
	s.mu.Unlock()
	if s.burish != nil {
		s.burish.Yop()
	}
	m.Yop()
	_ = s.pc.Close()
}
