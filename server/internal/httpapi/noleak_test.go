package httpapi

import (
	"compress/gzip"
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"mythlab/internal/covers"
	"mythlab/internal/library"
)

func blobSha(c string) string {
	h := sha1.New()
	fmt.Fprintf(h, "blob %d\x00", len(c))
	h.Write([]byte(c))
	return hex.EncodeToString(h.Sum(nil))
}

// fakeUpstream is a minimal GitHub-like API: one owner, one repo, one story.
func fakeUpstream(t *testing.T, down *bool) *httptest.Server {
	files := map[string]string{
		"Truyen Mot/info.json":    `{"name":"Truyen Mot","author":"Tac Gia","poster":{"600":"https://raw.githubusercontent.com/SecretOwner/x/p.jpg"},"chapter_count":1}`,
		"Truyen Mot/Chuong 1.txt": "noi dung",
	}
	tree := strings.Repeat("a", 40)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Link", `<https://api.github.com/x>; rel="last"`)
		w.Header().Set("X-GitHub-Request-Id", "abc")
		if *down {
			http.Error(w, "github exploded at api.github.com", 500)
			return
		}
		parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
		switch {
		case r.URL.Path == "/user/repos":
			fmt.Fprint(w, `[{"name":"Done_A","owner":{"login":"SecretOwner"},"default_branch":"trunk","pushed_at":"2026-01-01T00:00:00Z","private":true}]`)
		case len(parts) == 5 && parts[3] == "commits":
			fmt.Fprintf(w, `{"commit":{"tree":{"sha":%q}}}`, tree)
		case len(parts) == 6 && parts[4] == "trees":
			fmt.Fprint(w, `{"truncated":false,"tree":[`)
			first := true
			for p, c := range files {
				if !first {
					fmt.Fprint(w, ",")
				}
				first = false
				fmt.Fprintf(w, `{"path":%q,"type":"blob","sha":%q}`, p, blobSha(c))
			}
			fmt.Fprint(w, `]}`)
		case len(parts) == 6 && parts[4] == "blobs":
			for _, c := range files {
				if blobSha(c) == parts[5] {
					w.Write([]byte(c))
					return
				}
			}
			http.NotFound(w, r)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)
	return srv
}

func TestNoUpstreamLeak(t *testing.T) {
	down := false
	up := fakeUpstream(t, &down)
	cache := t.TempDir()
	p := library.NewGitHubProvider(library.GitHubOptions{ID: "s0", Owner: "SecretOwner", Prefix: "Done_", CacheDir: cache, APIBase: up.URL,
		Token: func() string { return "tok" }, Logf: t.Logf})
	t.Cleanup(p.Close)
	lib := library.NewLibrary(p)
	search := library.NewSearchIndex(lib)
	o := Options{Library: lib, Search: search,
		Covers: covers.New(covers.Options{Dir: filepath.Join(cache, "covers")}),
		Static: fstest.MapFS{"index.html": {Data: []byte("x")}},
		Logf:   t.Logf, AccessKey: func() string { return testKey }}
	t.Cleanup(o.Covers.Close)
	f := &fixture{s: New(o)}

	check := func(label string, w *httptest.ResponseRecorder) string {
		t.Helper()
		var rd io.Reader = w.Body
		if w.Header().Get("Content-Encoding") == "gzip" {
			gz, err := gzip.NewReader(w.Body)
			if err != nil {
				t.Fatal(err)
			}
			rd = gz
		}
		b, _ := io.ReadAll(rd)
		hdr := fmt.Sprint(w.Header())
		for _, bad := range []string{"github", "githubusercontent", "secretowner", "pushed_at", "branch", "private", "trunk", "api.github"} {
			all := strings.ToLower(string(b) + " " + hdr)
			if bad == "private" || bad == "branch" {
				all = strings.ToLower(string(b)) // Cache-Control legitimately says "private"
			}
			if strings.Contains(all, bad) {
				t.Errorf("%s leaks %q (status %d): %s %s", label, bad, w.Code, b, hdr)
			}
		}
		return string(b)
	}

	body := check("sources", f.do("/api/sources"))
	if !strings.Contains(body, `"kind":"remote"`) || !strings.Contains(body, `"repo":"Done_A"`) {
		t.Fatalf("sources: %s", body)
	}
	body = check("stories", f.do("/api/stories?source=s0&repo=Done_A"))
	if !strings.Contains(body, "Truyen Mot") {
		t.Fatalf("stories: %s", body)
	}
	key := "Done_A/Truyen Mot"
	check("story", f.do("/api/story?source=s0&key="+url.QueryEscape(key)))
	search.Refresh()
	check("search", f.do("/api/search?q=truyen"))
	check("cover", f.do("/api/cover?source=s0&key="+url.QueryEscape(key)))
	check("missing-story", f.do("/api/story?source=s0&key="+url.QueryEscape("Done_A/Nope")))

	down = true
	cache2 := t.TempDir()
	p2 := library.NewGitHubProvider(library.GitHubOptions{ID: "s1", Owner: "SecretOwner", Prefix: "Done_", CacheDir: cache2, APIBase: up.URL,
		Token: func() string { return "tok" }, Logf: t.Logf})
	t.Cleanup(p2.Close)
	f2 := &fixture{s: New(Options{Library: library.NewLibrary(p2), Static: o.Static, Logf: t.Logf, AccessKey: o.AccessKey})}
	body = check("sources-down", f2.do("/api/sources"))
	if !strings.Contains(body, library.MsgUpstream) {
		t.Fatalf("down sources: %s", body)
	}
	w := f2.do("/api/stories?source=s1&repo=Done_A")
	body = check("stories-down", w)
	if w.Code != http.StatusBadGateway || !strings.Contains(body, "upstream_unavailable") {
		t.Fatalf("down stories: %d %s", w.Code, body)
	}
}
