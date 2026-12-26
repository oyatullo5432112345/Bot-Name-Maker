package main

import (
	"bytes"
	"crypto/md5"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"hash"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

var (
	errParol = errors.New("login yoki parol noto'g'ri")
	mijoz    = &http.Client{
		Timeout: 6 * time.Second,
		// Kamera boshqa manzilga yo'naltirsa, parol u yerga ketmasin
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		Transport:     &http.Transport{Proxy: nil, MaxIdleConnsPerHost: 2, IdleConnTimeout: 20 * time.Second},
	}
)

func tasodif(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

var digestQism = regexp.MustCompile(`(\w+)=(?:"([^"]*)"|([^\s,]+))`)

// digestJavob — RFC 7616 bo'yicha Authorization sarlavhasi.
func digestJavob(chaqiriq, usul, uri, login, parol, cnonce string) (string, error) {
	q := map[string]string{}
	for _, m := range digestQism.FindAllStringSubmatch(chaqiriq, -1) {
		q[strings.ToLower(m[1])] = m[2] + m[3]
	}
	alg := q["algorithm"]
	yangi := md5.New
	switch strings.ToUpper(alg) {
	case "", "MD5":
	case "SHA-256":
		yangi = sha256.New
	default:
		return "", fmt.Errorf("digest %s qo'llanmaydi", alg)
	}
	h := func(s string) string {
		var x hash.Hash = yangi()
		x.Write([]byte(s))
		return hex.EncodeToString(x.Sum(nil))
	}
	ha1, ha2 := h(login+":"+q["realm"]+":"+parol), h(usul+":"+uri)
	s := fmt.Sprintf(`Digest username="%s", realm="%s", nonce="%s", uri="%s"`, login, q["realm"], q["nonce"], uri)
	if strings.Contains(q["qop"], "auth") {
		s += fmt.Sprintf(`, qop=auth, nc=00000001, cnonce="%s", response="%s"`, cnonce, h(ha1+":"+q["nonce"]+":00000001:"+cnonce+":auth:"+ha2))
	} else {
		s += fmt.Sprintf(`, response="%s"`, h(ha1+":"+q["nonce"]+":"+ha2))
	}
	if alg != "" {
		s += ", algorithm=" + alg
	}
	if q["opaque"] != "" {
		s += fmt.Sprintf(`, opaque="%s"`, q["opaque"])
	}
	return s, nil
}

// sorov kameraga HTTP so'rov yuboradi; 401 bo'lsa, bir marta Digest yoki Basic bilan takrorlaydi.
func sorov(usul, manzil, login, parol, tur string, tana []byte) (int, []byte, error) {
	auth := ""
	for urinish := 0; ; urinish++ {
		r, err := http.NewRequest(usul, manzil, bytes.NewReader(tana))
		if err != nil {
			return 0, nil, err
		}
		if tur != "" {
			r.Header.Set("Content-Type", tur)
		}
		if auth != "" {
			r.Header.Set("Authorization", auth)
		}
		j, err := mijoz.Do(r)
		if err != nil {
			return 0, nil, err
		}
		b, err := io.ReadAll(io.LimitReader(j.Body, 2<<20))
		j.Body.Close()
		if err != nil {
			return 0, nil, err
		}
		if j.StatusCode != http.StatusUnauthorized {
			return j.StatusCode, b, nil
		}
		if urinish > 0 {
			return j.StatusCode, b, errParol
		}
		for _, c := range j.Header.Values("WWW-Authenticate") {
			if strings.HasPrefix(strings.ToLower(c), "digest") {
				if a, err := digestJavob(c, usul, r.URL.RequestURI(), login, parol, tasodif(8)); err == nil {
					auth = a
					break
				}
			}
			if strings.HasPrefix(strings.ToLower(c), "basic") {
				r.SetBasicAuth(login, parol)
				auth = r.Header.Get("Authorization")
			}
		}
		if auth == "" {
			return j.StatusCode, b, errParol
		}
	}
}
