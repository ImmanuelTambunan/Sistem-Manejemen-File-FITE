package handler

import "testing"

func TestDispositionFor(t *testing.T) {
	cases := []struct{ mode, ext, want string }{
		{"preview", "pdf", "inline"},
		{"preview", "png", "inline"},
		{"preview", "jpg", "inline"},
		{"preview", "docx", "attachment"},
		{"", "pdf", "attachment"},
		{"download", "pdf", "attachment"},
	}
	for _, tc := range cases {
		if got := dispositionFor(tc.mode, tc.ext); got != tc.want {
			t.Errorf("dispositionFor(%q,%q)=%q, want %q", tc.mode, tc.ext, got, tc.want)
		}
	}
}
