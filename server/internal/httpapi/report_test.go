package httpapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReportRoute(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reports.jsonl")
	f := newFixture(t, func(o *Options) { o.ReportsPath = path })
	post := func(body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, "/api/report", strings.NewReader(body))
		r.RemoteAddr, r.Host = "127.0.0.1:51234", "127.0.0.1:8765"
		w := httptest.NewRecorder()
		f.s.ServeHTTP(w, r)
		return w
	}
	wantStatus(t, post(`{"message":"đọc chương 3 bị lỗi","contact":"a@b.c","errors":["TypeError: x"]}`), 200)
	wantStatus(t, post(`{"message":"  "}`), 400)
	wantStatus(t, post(`{bad`), 400)
	wantStatus(t, post(`{"message":"`+strings.Repeat("x", 40<<10)+`"}`), 413)
	wantStatus(t, f.do("/api/report"), 405)
	b, err := os.ReadFile(path)
	if err != nil || strings.Count(string(b), "\n") != 1 || !strings.Contains(string(b), "đọc chương 3 bị lỗi") {
		t.Fatalf("report file: %q %v", b, err)
	}
	for i := 0; i < 6; i++ {
		post(`{"message":"spam"}`)
	}
	wantStatus(t, post(`{"message":"spam"}`), 429)
}
