#!/usr/bin/env bash
set -euo pipefail
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
echo "==> Modelos listos"
ollama list
