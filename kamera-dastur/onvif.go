package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha1"
	"encoding/base64"
	"encoding/xml"
	"errors"
	"fmt"
	"net"
	"net/url"
	"sort"
	"strings"
	"time"
)

// ONVIF: deyarli hamma kamerada bor umumiy til. Faqat o'qish va burish buyruqlari ishlatiladi,
// kamera sozlamasini o'zgartiradigan yoki qayta ishga tushiradigan buyruqlar yozilmagan.
type onvif struct {
	hop, login, parol string
	farq              time.Duration // kamera soati bilan farq: noto'g'ri soatda parol o'tmaydi
}

func esc(s string) string {
	var b bytes.Buffer
	_ = xml.EscapeText(&b, []byte(s))
	return b.String()
}

func (o *onvif) xavfsizlik() string {
	n := make([]byte, 16)
	_, _ = rand.Read(n)
	vaqt := time.Now().Add(o.farq).UTC().Format("2006-01-02T15:04:05.000Z")
	h := sha1.Sum(append(append(append([]byte{}, n...), vaqt...), o.parol...))
	b := base64.StdEncoding.EncodeToString
	return `<Security s:mustUnderstand="1" xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><UsernameToken><Username>` + esc(o.login) +
		`</Username><Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">` + b(h[:]) +
		`</Password><Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">` + b(n) +
		`</Nonce><Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">` + vaqt + `</Created></UsernameToken></Security>`
}

func (o *onvif) chaqir(manzil, tana string, ochiq bool, javob any) error {
	sar := ""
	if !ochiq && o.login != "" {
		sar = o.xavfsizlik()
	}
	x := `<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tt="http://www.onvif.org/ver10/schema"><s:Header>` + sar + `</s:Header><s:Body>` + tana + `</s:Body></s:Envelope>`
	kod, b, err := sorov("POST", manzil, o.login, o.parol, "application/soap+xml; charset=utf-8", []byte(x))
	if err != nil {
		return err
	}
	if s := string(b); strings.Contains(s, "NotAuthorized") || strings.Contains(s, "FailedAuthentication") {
		return errParol
	}
	if kod != 200 {
		return fmt.Errorf("ONVIF javobi: %d", kod)
	}
	if javob == nil {
		return nil
	}
	return xml.Unmarshal(b, javob)
}

const (
	nsDev   = `xmlns="http://www.onvif.org/ver10/device/wsdl"`
	nsMedia = `xmlns="http://www.onvif.org/ver10/media/wsdl"`
	nsPTZ   = `xmlns="http://www.onvif.org/ver20/ptz/wsdl"`
)

// joyida: kamera qaytargan manzilning yo'lini oladi, lekin o'zi ulangan IP va portda qoladi.
func (o *onvif) joyida(xaddr string) string {
	u, err := url.Parse(strings.TrimSpace(xaddr))
	if err != nil || u.Path == "" {
		return ""
	}
	return "http://" + o.hop + u.RequestURI()
}

func (o *onvif) soat() error {
	var j struct {
		U struct {
			Hour   int `xml:"Time>Hour"`
			Minute int `xml:"Time>Minute"`
			Second int `xml:"Time>Second"`
			Year   int `xml:"Date>Year"`
			Month  int `xml:"Date>Month"`
			Day    int `xml:"Date>Day"`
		} `xml:"Body>GetSystemDateAndTimeResponse>SystemDateAndTime>UTCDateTime"`
	}
	if err := o.chaqir("http://"+o.hop+"/onvif/device_service", `<GetSystemDateAndTime `+nsDev+`/>`, true, &j); err != nil {
		return err
	}
	if j.U.Year > 0 {
		o.farq = time.Until(time.Date(j.U.Year, time.Month(j.U.Month), j.U.Day, j.U.Hour, j.U.Minute, j.U.Second, 0, time.UTC))
	}
	return nil
}

type oqim struct {
	profil, manba, uri string
	h264               bool
	eni                int
	ptz                bool
}

func (o *onvif) kameralar() ([]Kamera, error) {
	if err := o.soat(); err != nil && !errors.Is(err, errParol) {
		return nil, err
	}
	var c struct {
		Media string `xml:"Body>GetCapabilitiesResponse>Capabilities>Media>XAddr"`
		PTZ   string `xml:"Body>GetCapabilitiesResponse>Capabilities>PTZ>XAddr"`
	}
	if err := o.chaqir("http://"+o.hop+"/onvif/device_service", `<GetCapabilities `+nsDev+`><Category>All</Category></GetCapabilities>`, false, &c); err != nil {
		return nil, err
	}
	media := o.joyida(c.Media)
	if media == "" {
		return nil, errors.New("bu qurilma video bermaydi")
	}
	var p struct {
		P []struct {
			Token string `xml:"token,attr"`
			Manba string `xml:"VideoSourceConfiguration>SourceToken"`
			Kodek string `xml:"VideoEncoderConfiguration>Encoding"`
			Eni   int    `xml:"VideoEncoderConfiguration>Resolution>Width"`
			PTZ   *struct {
				Node string `xml:"NodeToken"`
			} `xml:"PTZConfiguration"`
		} `xml:"Body>GetProfilesResponse>Profiles"`
	}
	if err := o.chaqir(media, `<GetProfiles `+nsMedia+`/>`, false, &p); err != nil {
		return nil, err
	}
	guruh, tartib := map[string][]oqim{}, []string{}
	for _, x := range p.P {
		if x.Manba == "" || strings.EqualFold(x.Kodek, "JPEG") {
			continue
		}
		var u struct {
			URI string `xml:"Body>GetStreamUriResponse>MediaUri>Uri"`
		}
		if err := o.chaqir(media, `<GetStreamUri `+nsMedia+`><StreamSetup><tt:Stream>RTP-Unicast</tt:Stream><tt:Transport><tt:Protocol>RTSP</tt:Protocol></tt:Transport></StreamSetup><ProfileToken>`+esc(x.Token)+`</ProfileToken></GetStreamUri>`, false, &u); err != nil {
			if errors.Is(err, errParol) {
				return nil, err
			}
			continue
		}
		uri := tozaRTSP(u.URI, o.hop)
		if uri == "" {
			continue
		}
		if guruh[x.Manba] == nil {
			tartib = append(tartib, x.Manba)
		}
		guruh[x.Manba] = append(guruh[x.Manba], oqim{x.Token, x.Manba, uri, strings.EqualFold(x.Kodek, "H264"), x.Eni, x.PTZ != nil && c.PTZ != ""})
	}
	var natija []Kamera
	for _, m := range tartib {
		k := tanla(guruh[m])
		k.Tur, k.Manzil, k.Login, k.Parol = "onvif", o.hop, o.login, o.parol
		if k.PTZ {
			k.PTZURL = o.joyida(c.PTZ)
		}
		natija = append(natija, k)
	}
	return natija, nil
}

const engKeng = 1280 // bundan katta tasvir faqat "Aniq" bosilganda yuboriladi: maktab interneti band bo'lmasin

// tanla: odatdagi oqim — 1280 dan oshmaydiganlarining eng kattasi, H.264 bo'lsa afzal (hamma brauzer ochadi).
func tanla(l []oqim) Kamera {
	sort.SliceStable(l, func(a, b int) bool {
		if l[a].h264 != l[b].h264 {
			return l[a].h264
		}
		return l[a].eni > l[b].eni
	})
	tez, aniq := l[0], l[0]
	for _, x := range l {
		if x.h264 != l[0].h264 {
			break
		}
		tez = x
		if x.eni <= engKeng {
			break
		}
	}
	k := Kamera{Tez: tez.uri, Profil: tez.profil}
	if aniq.uri != tez.uri {
		k.Aniq = aniq.uri
	}
	for _, x := range l {
		if x.ptz {
			k.PTZ, k.Profil = true, x.profil
			break
		}
	}
	return k
}

// tozaRTSP manzildan login-parolni olib tashlaydi va IP ni biz ulangan qurilmanikiga qo'yadi.
func tozaRTSP(s, hop string) string {
	u, err := url.Parse(strings.TrimSpace(s))
	if err != nil || (u.Scheme != "rtsp" && u.Scheme != "rtsps") {
		return ""
	}
	u.User = nil
	if hop != "" {
		h, _, err := net.SplitHostPort(hop)
		if err != nil {
			h = hop
		}
		if port := u.Port(); port != "" {
			h = net.JoinHostPort(h, port)
		}
		u.Host = h
	}
	return u.String()
}

// onvifBuruvchi: kamera soati bir marta so'raladi, har bosishda kechikish bo'lmaydi.
func onvifBuruvchi(k Kamera) func(x, y, z float64) error {
	o := &onvif{hop: k.Manzil, login: k.Login, parol: k.Parol}
	soatli := false
	return func(x, y, z float64) error {
		if !soatli {
			if err := o.soat(); err != nil && !errors.Is(err, errParol) {
				return err
			}
			soatli = true
		}
		return o.bur(k, x, y, z)
	}
}

func (o *onvif) bur(k Kamera, x, y, z float64) error {
	t := `<ProfileToken>` + esc(k.Profil) + `</ProfileToken>`
	if x == 0 && y == 0 && z == 0 {
		return o.chaqir(k.PTZURL, `<Stop `+nsPTZ+`>`+t+`<PanTilt>true</PanTilt><Zoom>true</Zoom></Stop>`, false, nil)
	}
	v := ""
	if x != 0 || y != 0 {
		v += fmt.Sprintf(`<tt:PanTilt x="%.2f" y="%.2f"/>`, x, y)
	}
	if z != 0 {
		v += fmt.Sprintf(`<tt:Zoom x="%.2f"/>`, z)
	}
	return o.chaqir(k.PTZURL, `<ContinuousMove `+nsPTZ+`>`+t+`<Velocity>`+v+`</Velocity></ContinuousMove>`, false, nil)
}

// qidir lokal tarmoqdagi kameralarni topadi (WS-Discovery): ular o'zi javob beradi, parol so'ralmaydi.
func qidir() ([]string, error) {
	xabar := `<?xml version="1.0" encoding="UTF-8"?><e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope" xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing" xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery" xmlns:dn="http://www.onvif.org/ver10/network/wsdl"><e:Header><w:MessageID>uuid:%s</w:MessageID><w:To e:mustUnderstand="true">urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To><w:Action e:mustUnderstand="true">http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action></e:Header><e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body></e:Envelope>`
	manzillar, err := net.InterfaceAddrs()
	if err != nil {
		return nil, err
	}
	ch, soni := make(chan string, 64), 0
	tugadi := make(chan struct{})
	for _, a := range manzillar {
		ip, ok := a.(*net.IPNet)
		if !ok || ip.IP.To4() == nil || ip.IP.IsLoopback() {
			continue
		}
		c, err := net.ListenUDP("udp4", &net.UDPAddr{IP: ip.IP})
		if err != nil {
			continue
		}
		soni++
		go func() {
			defer func() { c.Close(); tugadi <- struct{}{} }()
			for range 2 {
				_, _ = c.WriteToUDP(fmt.Appendf(nil, xabar, tasodif(16)), &net.UDPAddr{IP: net.IPv4(239, 255, 255, 250), Port: 3702})
				time.Sleep(100 * time.Millisecond)
			}
			_ = c.SetReadDeadline(time.Now().Add(3 * time.Second))
			b := make([]byte, 64<<10)
			for {
				n, kimdan, err := c.ReadFromUDP(b)
				if err != nil {
					return
				}
				if hop := probeHop(b[:n], kimdan.IP.String()); hop != "" {
					select {
					case ch <- hop:
					default:
					}
				}
			}
		}()
	}
	for range soni {
		<-tugadi
	}
	close(ch)
	bor, natija := map[string]bool{}, []string{}
	for h := range ch {
		if !bor[h] {
			bor[h] = true
			natija = append(natija, h)
		}
	}
	sort.Strings(natija)
	return natija, nil
}

func probeHop(b []byte, kimdan string) string {
	var j struct {
		X []string `xml:"Body>ProbeMatches>ProbeMatch>XAddrs"`
	}
	if xml.Unmarshal(b, &j) != nil {
		return ""
	}
	for _, s := range j.X {
		for _, a := range strings.Fields(s) {
			if u, err := url.Parse(a); err == nil && u.Hostname() == kimdan {
				if u.Port() == "" {
					return kimdan + ":80"
				}
				return u.Host
			}
		}
	}
	return ""
}
