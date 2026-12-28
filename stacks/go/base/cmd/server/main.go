package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
)

func healthHandler(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{
		"status":  "ok",
		"service": "app-template-api",
	})
}

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	port := os.Getenv("PORT")
	if port == "" {
		port = "3333"
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", healthHandler)
	logger.Info("starting server", "port", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		logger.Error("server exited", "error", err)
		os.Exit(1)
	}
}
