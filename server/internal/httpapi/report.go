package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"mythlab/internal/library"
)

const (
	reportPath       = "/api/report"
	maxReportBody    = 32 << 10
	maxReportFile    = 5 << 20
	reportsPerMinute = 5
)

// reportIn is what the app sends when a reader reports a problem.
type reportIn struct {
	Message string   `json:"message"`
	Contact string   `json:"contact"`
	Kind    string   `json:"kind"`
	URL     string   `json:"url"`
	Version string   `json:"version"`
	Agent   string   `json:"agent"`
	Errors  []string `json:"errors"`
	Info    string   `json:"info"`
}

type reportOut struct {
	Time string `json:"time"`
	IP   string `json:"ip"`
	reportIn
}

func clip(s string, n int) string {
	s = strings.TrimSpace(strings.ToValidUTF8(s, ""))
	if utf8.RuneCountInString(s) > n {
		s = string([]rune(s)[:n])
	}
	return s
}

// apiReport serves POST /api/report: appends a user's problem report to the reports file.
func (s *Server) apiReport(w http.ResponseWriter, r *http.Request) {
	if s.o.ReportsPath == "" {
		s.writeErr(w, r, http.StatusNotFound, "no_route", "không có API này")
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST, OPTIONS")
		s.writeErr(w, r, http.StatusMethodNotAllowed, "method_not_allowed", "chỉ hỗ trợ POST")
		return
	}
	ip := clientIP(r)
	if !s.reports.allowN(ip, time.Now(), reportsPerMinute) {
		s.writeErr(w, r, http.StatusTooManyRequests, "rate_limited", "gửi báo lỗi quá nhanh, thử lại sau ít phút")
		return
	}
	var in reportIn
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxReportBody)).Decode(&in); err != nil {
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			s.writeErr(w, r, http.StatusRequestEntityTooLarge, "too_large", "báo lỗi quá dài")
		} else {
			s.fail(w, r, &library.Error{Status: http.StatusBadRequest, Code: "bad_body", Msg: "nội dung không hợp lệ"})
		}
		return
	}
	out := reportOut{Time: time.Now().UTC().Format(time.RFC3339), IP: ip, reportIn: reportIn{
		Message: clip(in.Message, 2000), Contact: clip(in.Contact, 200), Kind: clip(in.Kind, 40), URL: clip(in.URL, 500),
		Version: clip(in.Version, 80), Agent: clip(in.Agent, 300), Info: clip(in.Info, 2000)}}
	for i, e := range in.Errors {
		if i >= 10 {
			break
		}
		if e = clip(e, 600); e != "" {
			out.Errors = append(out.Errors, e)
		}
	}
	if out.Message == "" && len(out.Errors) == 0 {
		s.fail(w, r, &library.Error{Status: http.StatusBadRequest, Code: "empty", Msg: "hãy mô tả lỗi bạn gặp"})
		return
	}
	line, _ := json.Marshal(out)
	s.reportMu.Lock()
	defer s.reportMu.Unlock()
	if fi, err := os.Stat(s.o.ReportsPath); err == nil && fi.Size() > maxReportFile {
		_ = os.Rename(s.o.ReportsPath, s.o.ReportsPath+".1")
	}
	f, err := os.OpenFile(s.o.ReportsPath, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err == nil {
		_, err = f.Write(append(line, '\n'))
		if cerr := f.Close(); err == nil {
			err = cerr
		}
	}
	if err != nil {
		if s.o.Logf != nil {
			s.o.Logf("[report] không ghi được báo lỗi: %v", err)
		}
		s.writeErr(w, r, http.StatusInternalServerError, "store", "chưa lưu được báo lỗi, thử lại sau")
		return
	}
	if s.o.Logf != nil {
		s.o.Logf("[report] báo lỗi mới từ %s: %s", ip, clip(out.Message, 80))
	}
	s.writeJSON(w, r, http.StatusOK, map[string]bool{"ok": true}, "")
}
